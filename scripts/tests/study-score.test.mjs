import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(path, 'utf8');
const code = read('kaito-sokuho/study-score.js');
const {exams} = JSON.parse(read('scripts/kaito-exams.json'));
const page = key => read('kaito-sokuho/2027/' + key + '/index.html');

test('every guide keeps its analysis, unique jump targets, blank fields and schedule order', () => {
  for (const {key,school,sessions,announcement} of exams) {
    const html=page(key);
    const guide=read('scripts/kaito-analysis/'+key+'.html');
    assert.ok(guide.includes(school),key);
    for(const [,text] of guide.matchAll(/<p>(.*?)<\/p>/g))assert.ok(html.includes(text),key);
    for (const [,id] of html.matchAll(/href="#([\w-]+)"/g)) {
      assert.equal(html.split('id="'+id+'"').length,2,key+' '+id);
    }
    assert.ok(html.includes('data-score-school="'+key+'"'));
    assert.ok(html.includes('合格発表'));
    if(announcement)assert.ok(html.includes(announcement));
    const fields=[...html.matchAll(/<input type="number"[^>]*data-label="([^"]+)"[^>]*>/g)];
    assert.ok(fields.length>=4 && fields.every(([input])=>!input.includes('value=')),key);
    const labels=fields.map(([,label])=>label.slice(-2));
    if(sessions){
      const days=['nada','koyo'].includes(key)?sessions:sessions.slice(0,1);
      const expected=days.flatMap(s=>Object.keys(s.subjects));
      assert.deepEqual(labels.slice(0,expected.length),expected,key);
    }else{
      assert.equal(html.match(/class="answer-subject /g).length,4);
      assert.equal(html.match(/\.pdf" target="_blank"/g).length,4);
      assert.ok(html.includes('全4科目公開済み'));
      assert.ok(html.includes('class="fraction"'));
      assert.ok(html.includes('class="explanation"'));
      const offsets=['check','study-score','exam-info','study'].map(id=>html.indexOf('id="'+id+'"'));
      assert.deepEqual(offsets,[...offsets].sort((a,b)=>a-b));
    }
    assert.equal(guide.includes('id="study-social"'),!['nada','koyo'].includes(key),key);
  }
});

function score(school,values,day='A') {
  const html=page(school);
  const fields=[...html.matchAll(/<input type="number"[^>]* max="(\d+)"/g)].map(([,max],i)=>
    ({max,valueAsNumber:values[i]??NaN,validity:{valid:true},parentElement:{}}));
  const result={};
  const type={closest:()=>({})};
  const box={dataset:{scoreSchool:school},querySelectorAll:()=>fields,addEventListener(){},
    querySelector:selector=>selector==='output'?result:html.includes('name="受験方式"')?type:null};
  const document={querySelectorAll:()=>[],getElementById:()=>null,querySelector:selector=>
    selector==='[data-score-school]'?box:{value:selector.includes('採点日程')?day:values.length===3?'3':'4'}};
  vm.runInNewContext(code,{document,location:{hash:''},window:{addEventListener(){}}});
  return result.innerHTML.replace(/<[^>]+>/g,'');
}

test('school rules, two dates, alternative conversions and optional subjects',()=>{
  assert.match(score('nada',[80,100,100,100,120]),/500 \/ 500 点.*1日目280点2日目220点/);
  assert.match(score('koyo',[50,60,55,70,65]),/300 \/ 500 点.*1日目165点2日目135点/);
  assert.match(score('kobe-jogakuin',[80,80,60,60,15]),/295 \/ 460/);
  assert.match(score('kobe-jogakuin',[80,80,60,60]),/280 \/ 440/);
  for(const key of ['takatsuki','osaka-seiko']){
    assert.match(score(key,[80,80,40,64]),/280 \/ 400/);
    assert.match(score(key,[80,80,64,40]),/280 \/ 400/);
    assert.match(score(key,[80,80,64,64]),/288 \/ 400/);
  }
  assert.match(score('takatsuki',[80,80,40,64],'B'),/200 \/ 320/);
  assert.match(score('nishiyamato',[100,100,80,71]),/351 \/ 500/);
  assert.match(score('nishiyamato',[100,100,80]),/350 \/ 500/);
  assert.match(score('todaiji',[72,63,69,65]),/272 \/ 400/);
  assert.match(score('todaiji',[72,63,70]),/273.33 \/ 400/);
  assert.match(score('okayama-b',[72,68,32,41]),/181 \/ 250.*社会 41点/);
  assert.match(score('okayama-b',[72,68,32]),/172 \/ 250.*理科 32点/);
  assert.match(score('kaiyo-1',[90,80,20,38]),/228 \/ 300.*同点　228点.*同点　228点/);
  assert.match(score('kaiyo-1',[80,80,30,39]),/229 \/ 300/);
  assert.match(score('rakusei',[80,76,52,60],'B'),/268 \/ 400/);
  assert.match(score('rakusei',[80,76,52,60],'both'),/278 \/ 400/);
  assert.match(score('rakusei',[80,76,52],'both'),/270 \/ 400/);
});
