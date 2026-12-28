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

test('Okayama subject and question averages are searchable without JavaScript',()=>{
  const html=page('okayama-b');
  assert.ok(html.includes('datetime="2026-12-24T09:00+09:00"'));
  const {updated}=exams.find(e=>e.key==='okayama-b');
  assert.ok(html.includes('"dateModified":"'+updated+'"'));
  assert.ok(index.includes('href="/kaito-sokuho/2027/okayama-b/#averages"'));
  assert.match(html,/<title>[^<]*岡山中学校 B方式の平均点/);
  const expected=[
    ['国語',74.9,[32.3,28.2,14.4]],
    ['算数',65.9,[22.7,19.2,6.9,5.5,6.2,5.5]],
    ['理科',30.9,[7.8,8.5,8.4,6.2]],
    ['社会',38.1,[5.4,19.9,12.8]]
  ];
  for(const [subject,total,parts] of expected){
    assert.ok(html.includes(subject+'<strong>'+total+'点</strong>'));
    const table=html.split('<caption>'+subject+'の大問別平均点</caption>')[1].split('</table>')[0];
    assert.deepEqual([...table.matchAll(/<strong>([0-9.]+)点<\/strong>/g)].map(m=>Number(m[1])),parts);
  }
  assert.match(html,/社会の38.1点は、[^<]*参考値/);
});
