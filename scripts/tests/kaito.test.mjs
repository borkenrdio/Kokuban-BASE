import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';

test('one canonical page per school, with independent exam days and subjects', t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kaito-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const read=p=>fs.readFileSync(path.join(dir,p),'utf8');
  const write=(p,s)=>fs.writeFileSync(path.join(dir,p),s);
  const run=()=>execFileSync(process.execPath,['scripts/build-kaito.mjs'],{cwd:dir});
  fs.mkdirSync(path.join(dir,'scripts'));
  fs.copyFileSync('index.html',path.join(dir,'index.html'));
  fs.cpSync('scripts/kaito-analysis',path.join(dir,'scripts/kaito-analysis'),{recursive:true});
  for(const name of ['build-kaito.mjs','kaito-school.mjs','kaito-template.html','kaito-schedule.txt','kaito-exams.json','kaito-photos.json']){
    fs.copyFileSync('scripts/'+name,path.join(dir,'scripts',name));
  }
  const root='kaito-sokuho/2027/';
  fs.mkdirSync(path.join(dir,root),{recursive:true});
  const data=JSON.parse(read('scripts/kaito-exams.json'));
  data.exams=data.exams.filter(e=>e.sessions);
  assert.ok(data.exams.length>=8);
  for(const e of data.exams)delete e.signature;
  write('scripts/kaito-exams.json',JSON.stringify(data));
  write('scripts/kaito-answers.json','{}');
  run();
  const index=()=>read('kaito-sokuho/index.html');
  const page=key=>read(root+key+'/index.html');
  for(const html of [index(),page('nada')]){
    assert.match(html,/<header class="site-header">/);
    assert.match(html,/class="brand" href="\/"/);
    assert.match(html,/class="btn btn-primary" href="\/contact\/"/);
    assert.match(html,/<footer class="site-footer">/);
  }
  for(const e of data.exams){
    assert.ok(index().includes('href="/'+root+e.key+'/"'));
    const html=page(e.key);
    assert.ok(html.includes(e.school+' 解答速報'));
    assert.ok(html.includes('2027年度 '+e.school+'の入試解答を速報します。'));
    assert.doesNotMatch(html,/独自の解答|学校公式|12時間以内|問題を入手/);
    assert.ok(!e.source||!html.includes(e.source));
    assert.ok(html.includes('rel="canonical" href="https://kokuban-base.com/'+root+e.key+'/"'));
    assert.doesNotMatch(html,/画面で答え合わせ|解答公開中|<a href="\/kaito-sokuho\/2027\/.*\.pdf"|undefined|@@/);
    assert.doesNotMatch(html,/未掲載/);
    assert.ok(html.includes('より順次公開予定'));
    assert.equal((html.match(/class="pdf-download" disabled/g)||[]).length,e.sessions.reduce((n,r)=>n+Object.keys(r.subjects).length,0));
    assert.doesNotMatch(html,/class="pdf-download" href/);
    assert.equal((html.match(/class="round-block"/g)||[]).length,e.sessions.length);
    assert.ok(html.indexOf('id="check"')<html.indexOf('id="study"'));
    assert.doesNotMatch(html,/study-score|得点計算|自己採点/);
  }
  write(root+'nada-0116-sansu.pdf','%PDF-test-only');
  run();
  assert.ok(index().includes('nada-0116-sansu.pdf'));
  assert.match(index(),/1 \/ 3科目公開/);
  assert.match(index(),/href="#exam-nada-0116">灘中学校 1日目<span>算数の解答を掲載/);
  assert.match(index(),/nada\/#study"/);
  const firstUpdate=JSON.parse(read('scripts/kaito-exams.json')).exams.find(e=>e.key==='nada').sessions[0].pdfUpdates.算数;
  assert.match(firstUpdate.at,/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  assert.ok(page('nada').includes('1 / 3科目公開'));
  assert.equal(page('nada').match(/class="pdf-download" href/g).length,1);
  assert.match(page('nada'),/nada-0116-sansu\.pdf" download/);
  assert.doesNotMatch(page('nada'),/nada-0117-sansu.pdf|画面で答え合わせ/);
  assert.equal(page('nada').match(/class="pdf-download" disabled/g).length,4);
  write(root+'nada-0117-sansu.pdf','%PDF-second-day');
  write('scripts/kaito-answers.json',JSON.stringify({'nada-0117':{算数:[[['問1','テスト']]]}}));
  run();
  const html=page('nada');
  assert.match(html,/id="nada-0117-sansu"><summary><b>2日目 算数<\/b><span class="reveal">解答を見る/);
  assert.equal(html.match(/class="pdf-download" disabled/g).length,3);
  assert.ok(index().includes('nada-0116-sansu.pdf') && index().includes('nada-0117-sansu.pdf'));
  assert.ok(!page('koyo').includes('テスト'));
  assert.deepEqual(JSON.parse(read('scripts/kaito-exams.json')).exams.find(e=>e.key==='nada').sessions[0].pdfUpdates.算数,firstUpdate);
  run();
  assert.equal(html,page('nada'));
  const guide=()=>page('rakusei');
  assert.match(guide(),/洛星中学校の例年の出題傾向と入試対策/);
  assert.doesNotMatch(page('nada'),/rakusei-score/);
  for(const [,id] of guide().matchAll(/href="#(study[\w-]*)"/g))assert.ok(guide().includes('id="'+id+'"'));
  write(root+'rakusei-0116-sansu.pdf','%PDF-test-only');
  run();
  assert.ok(guide().includes('rakusei-0116-sansu.pdf'));
  assert.ok(guide().indexOf('rakusei-0116-sansu.pdf')<guide().indexOf('id="study"'));
});
