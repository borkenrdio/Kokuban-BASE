import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(path, 'utf8');
const code = read('kaito-sokuho/study-score.js');
const {exams} = JSON.parse(read('scripts/kaito-exams.json'));
const page = key => read('kaito-sokuho/2027/' + key + '/index.html');

test('each school has a guide after answers and working section links', () => {
  for (const {key, school} of exams) {
    const html = page(key);
    const guide = read('scripts/kaito-analysis/' + key + '.html').split('<!-- article -->')[1].trim();
    assert.ok(html.includes(guide),key);
    assert.ok(guide.includes(school),key);
    assert.ok(html.indexOf('class="pdfs"') >= 0 && html.indexOf('class="pdfs"') < html.indexOf(guide),key);
    for (const [,id] of html.matchAll(/href="#(study[\w-]*)"/g)) {
      assert.equal(html.split('id="' + id + '"').length,2,key + ' ' + id);
    }
    assert.equal(guide.includes('id="study-social"'),!['nada','koyo'].includes(key),key);
  }
});

function score(school, values, day = 'A') {
  const html = page(school);
  assert.ok(html.includes('data-score-school="'+school+'"'));
  const fields = [...html.matchAll(/<input type="number"[^>]* max="(\d+)"/g)].map(([,max],index) =>
    ({max, valueAsNumber:values[index] ?? NaN, validity:{valid:true}, parentElement:{}}));
  const result = {};
  const select = {value:day, addEventListener(){}};
  const box = {dataset:{scoreSchool:school}, querySelectorAll:()=>fields, addEventListener(){},
    querySelector:selector=>selector==='output' ? result : school==='takatsuki' ? select : null};
  vm.runInNewContext(code,{document:{querySelector:()=>box}});
  return result.textContent;
}

test('school-specific scoring, optional subjects and different exam days', () => {
  assert.match(score('nada',[80,100,100,100,120]),/500 \/ 500/);
  assert.match(score('koyo',[50,60,55,70,65]),/300 \/ 500/);
  assert.match(score('kobe-jogakuin',[80,80,60,60,15]),/295 \/ 460/);
  assert.doesNotMatch(score('kobe-jogakuin',[80,80,60,60]),/460/);
  for(const key of ['takatsuki','osaka-seiko']) {
    assert.match(score(key,[80,80,40,64]),/採用点　280点/);
    assert.match(score(key,[80,80,64,40]),/採用点　280点/);
    assert.match(score(key,[80,80,64,64]),/採用点　288点/);
  }
  assert.match(score('takatsuki',[80,80,40,64],'B'),/200 \/ 320/);
  assert.match(score('nishiyamato',[100,100,80,71]),/採用点　351点/);
  assert.match(score('nishiyamato',[100,100,80]),/採用点　350点/);
  assert.match(score('todaiji',[72,63,69,65]),/採用点　272点/);
  assert.match(score('todaiji',[72,63,70]),/採用点　273.33点/);
  assert.match(score('okayama-b',[72,68,32,41]),/181 \/ 250/);
  assert.match(score('okayama-b',[72,68,32]),/172 \/ 250/);
  assert.match(score('kaiyo-1',[80,80,30,38]),/採用点　228点/);
  assert.match(score('kaiyo-1',[80,80,30,39]),/採用点　229点/);
});
