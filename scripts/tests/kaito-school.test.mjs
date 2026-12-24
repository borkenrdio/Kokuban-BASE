import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(path, 'utf8');
const {exams} = JSON.parse(read('scripts/kaito-exams.json'));
const page = key => read('kaito-sokuho/2027/' + key + '/index.html');
const index = read('kaito-sokuho/index.html');

test('the bulletin and each school share the corresponding 1200 × 630 PNG',()=>{
  for(const {key,school} of [{key:'index',school:'中学入試'},...exams]){
    const html=key==='index'?index:page(key);
    const file='kaito-sokuho/ogp/'+key+'.png';
    const url='https://kokuban-base.com/'+file;
    assert.deepEqual([...html.matchAll(/property="og:image" content="([^"]+)"/g)].map(m=>m[1]),[url]);
    assert.ok(html.includes('name="twitter:image" content="'+url+'"'));
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
    assert.ok(html.includes('property="og:image:alt" content="2027年度 '+school));
    const png=fs.readFileSync(file);
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16),1200);
    assert.equal(png.readUInt32BE(20),630);
  }
});

test('all schools have crests, usable navigation and no score entry or calculator scripts',()=>{
  const css=read('kaito-sokuho/emblems.css');
  for(const [,file] of css.matchAll(/url\(([^)]+)\)/g))assert.ok(fs.existsSync('kaito-sokuho/'+file),file);
  const removed=/study-score|rakusei-score|自己採点|得点計算|type="number"|data-score-school/;
  assert.doesNotMatch(index,removed);
  for(const {key,school,emblem,announcement} of exams){
    const html=page(key);
    assert.ok(emblem && css.includes('.emblem.'+emblem+'{'),key);
    assert.ok(index.includes('class="emblem '+emblem+'"'),key);
    assert.ok(html.includes('class="crest emblem '+emblem+'"'),key);
    assert.ok(html.includes(school) && html.includes('合格発表'));
    if(announcement)assert.ok(html.includes(announcement));
    assert.doesNotMatch(html,removed);
    for(const [,id] of html.matchAll(/href="#([\w-]+)"/g)){
      assert.equal(html.split('id="'+id+'"').length,2,key+' '+id);
    }
    const guide=read('scripts/kaito-analysis/'+key+'.html');
    for(const [,text] of guide.matchAll(/<p>(.*?)<\/p>/g))assert.ok(html.includes(text),key);
    assert.equal(guide.includes('id="study-social"'),!['nada','koyo'].includes(key));
    assert.ok(html.indexOf('id="check"')<html.indexOf('id="study"'));
    const subjectIds=['study-math','study-jp','study-science'];
    if(!['nada','koyo'].includes(key))subjectIds.push('study-social');
    const positions=['study-title',...subjectIds].map(id=>html.indexOf('id="'+id+'"'));
    assert.ok(positions[0]>0);
    assert.deepEqual(positions,[...positions].sort((a,b)=>a-b),key);
    assert.doesNotMatch(html,/class="topics"/);
    for(const id of subjectIds)assert.ok(html.includes('href="#'+id+'"'));
  }
});
test('published answers and prior-year comparisons are kept distinct',()=>{
  const okayama=page('okayama-b');
  assert.match(okayama,/2027年度 岡山中学校 B方式の特徴/);
  assert.match(okayama,/24 → 26/);
  assert.match(okayama,/33 → 30/);
  assert.equal(okayama.match(/class="key-problem"/g).length,16);
  assert.equal(okayama.match(/class="teacher-tip"/g).length,5);
  assert.match(page('nada'),/例年の出題傾向/);
  for(const html of [okayama,page('kaiyo-1')]){
    assert.equal(html.match(/class="answer-subject /g).length,4);
    assert.equal(html.match(/\.pdf" download/g).length,4);
    assert.equal(html.match(/class="subject-jump"/g).length,4);
    assert.ok(html.indexOf('id="on-screen"')>html.indexOf('id="study-social"'));
    assert.ok(html.includes('全4科目公開済み'));
    assert.ok(html.includes('class="fraction"'));
    assert.ok(html.includes('class="explanation"'));
  }
});
