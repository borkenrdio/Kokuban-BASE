(() => {
  // Values follow the order of the exams, which varies by school.
  function calculate(school, values, day) {
    const [jp, math, science, social, last] = values;
    const three = jp + math + science;
    const four = three + social;
    if (school === 'nada' || school === 'koyo') {
      const second = social + last;
      return {total: three + second, max:500, rows:[['1日目',three],['2日目',second]]};
    }
    if (school === 'kobe-jogakuin') {
      return Number.isFinite(last)
        ? {total:four + last, max:460, rows:[['筆記4科',four],['体育実技',last]]}
        : {total:four, max:440, note:'筆記4科のみ'};
    }
    if (school === 'okayama-b') {
      const adopted = Math.max(science, social || 0);
      const chosen = science === social ? '理科・社会同点' : adopted === science ? '理科' : '社会';
      return {total:jp+math+adopted, max:250, note:'採用科目　'+chosen+' '+adopted+'点', label:'加点前の合計'};
    }
    if (school === 'takatsuki' && day === 'B') return {total:three, max:320, label:'B日程の3科合計'};
    const max = {'kaiyo-1':300, nishiyamato:500}[school] || 400;
    const rawMax = {'kaiyo-1':250, nishiyamato:400, todaiji:300}[school] || 320;
    const rows = [['3科換算（国算理）',three * max / rawMax]];
    if (Number.isFinite(social)) {
      if (school === 'osaka-seiko' || school === 'takatsuki') {
        rows.push(['3科換算（国算社）',(jp+math+social)*max/rawMax]);
      }
      rows.push(['4科合計',four]);
    }
    const best = Math.max(...rows.map(row=>row[1]));
    const bonus = school === 'rakusei' && day === 'both';
    return {total:best+(bonus?10:0), max, rows, best, note:bonus?'両日受験で＋10点（400点満点に加点）':''};
  }
  const box = document.querySelector('[data-score-school]');
  if (!box) return;
  const school = box.dataset.scoreSchool;
  const fields = [...box.querySelectorAll('input[type="number"]')];
  const result = box.querySelector('output');
  const modes = [...document.querySelectorAll('.modes')];
  const selected = name => document.querySelector('input[name="'+name+'"]:checked')?.value;
  const format = x => Number(x.toFixed(2));
  const values = () => fields.map(field => field.disabled ? NaN : field.valueAsNumber);

  function update() {
    const bad = fields.find(f => !f.disabled && !f.validity.valid && (!f.validity.valueMissing || f.validity.badInput));
    if (bad) {
      result.textContent = bad.dataset.label + 'は0〜' + bad.max + '点の整数で入力してください。';
      return;
    }
    if (fields.some(f => !f.disabled && f.validity.valueMissing)) {
      const points=values();
      const subtotal=['nada','koyo'].includes(school)
        ? [points.slice(0,3),points.slice(3)].map((part,i)=>part.every(Number.isFinite)?(i+1)+'日目の小計　'+part.reduce((a,b)=>a+b,0)+'点':'').join('').trim()
        : '';
      result.textContent = subtotal || '各科目の点数を入力すると、合計を表示します。';
      return;
    }
    const {total,max,note,rows=[],best,label} = calculate(school,values(),selected('採点日程'));
    const tied = rows.filter(([,value])=>value===best).length>1;
    const comparison = rows.map(([name,value])=>`<span class="subtotal${value===best?' best':''}">${name}<b>${value===best?(tied?'同点　':'採用　'):''}${format(value)}点</b></span>`).join('');
    result.innerHTML = `<span>${label||'あなたの自己採点結果'}</span><span class="total"><strong>${format(total)}</strong> / ${max} 点</span>${note?'<b class="adopted">'+note+'</b>':''}${comparison}`;
  }

  // Keep separate drafts for each date in memory only.
  const drafts = new Map();
  let current;
  function switchDay(day) {
    const key = day === 'both' ? 'B' : day;
    if (current && current !== key) {
      drafts.set(current, fields.map(f=>f.value));
      fields.forEach((f,i)=>{ f.value = drafts.get(key)?.[i] ?? ''; });
    }
    current = key;
    if (school === 'takatsuki') {
      for (const radio of document.querySelectorAll('.modes input[value="'+day+'"]')) radio.checked=true;
      for (const panel of document.querySelectorAll('[data-round]')) panel.hidden=panel.dataset.round!==day;
    }
    const forced = school === 'takatsuki' && day === 'B';
    const type = box.querySelector('[name="受験方式"]');
    if (type) {
      type.closest('fieldset').hidden=forced;
      const social=fields[3];
      social.disabled=forced || selected('受験方式')==='3';
      social.parentElement.hidden=social.disabled;
    }
    update();
  }
  function jump() {
    const target=document.getElementById(location.hash.slice(1));
    if (!target) return;
    const round=target.closest('[data-round]');
    if (round) switchDay(round.dataset.round);
    if (target.matches('.answer-subject details')) target.open=true;
    if (round || target.matches('.answer-subject details')) target.scrollIntoView();
  }
  for (const mode of modes) {
    mode.hidden=false;
    mode.addEventListener('change',event=>switchDay(event.target.name==='表示日程'?event.target.value:selected('採点日程')));
  }
  box.addEventListener('input',event=>{if(event.target.type==='number')update()});
  switchDay(selected('採点日程'));
  box.hidden=false;
  window.addEventListener('hashchange',jump);
  jump();
})();
