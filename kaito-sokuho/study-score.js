(() => {
  const box = document.querySelector('[data-score-school]');
  const school = box.dataset.scoreSchool;
  const fields = [...box.querySelectorAll('input')];
  const result = box.querySelector('output');
  const day = box.querySelector('select');
  const points = value => Number(value.toFixed(2)) + '点';

  function calculate([jp, math, science, social, last]) {
    if (school === 'nada' || school === 'koyo') {
      const first = jp + math + science;
      const second = social + last;
      return '1日目 ' + first + '点　2日目 ' + second + '点\n2日間の合計　' + (first + second) + ' / 500点';
    }
    const three = jp + math + science;
    const four = three + social;
    if (school === 'kobe-jogakuin') {
      return '筆記4科　' + four + ' / 440点' +
        (Number.isFinite(last) ? '\n体育実技を含む合計　' + (four + last) + ' / 460点' : '');
    }
    if (school === 'okayama-b') {
      const chosen = !Number.isFinite(social) || science > social ? '理科' : social > science ? '社会' : '理科・社会同点';
      return '採用科目　' + chosen + '\n加点前の合計　' + (jp + math + Math.max(science, social || 0)) + ' / 250点';
    }
    if (day?.value === 'B') return 'B日程の3教科合計　' + three + ' / 320点';

    const max = { 'kaiyo-1':300, todaiji:400, 'osaka-seiko':400, takatsuki:400, nishiyamato:500 }[school];
    const rawMax = fields.slice(0,3).reduce((sum, field) => sum + Number(field.max), 0);
    const converted = three * max / rawMax;
    const scores = [converted];
    const rows = ['国算理の換算点　' + points(converted)];
    if (Number.isFinite(social)) {
      if (school === 'osaka-seiko' || school === 'takatsuki') {
        const alt = (jp + math + social) * max / rawMax;
        scores.push(alt);
        rows.push('国算社の換算点　' + points(alt));
      }
      scores.push(four);
      rows.push('4科合計　' + points(four));
    }
    rows.push('採用点　' + points(Math.max(...scores)) + '（' + max + '点満点）');
    return rows.join('\n');
  }

  function update() {
    const bad = fields.find(field => !field.disabled && !field.validity.valid);
    if (bad) {
      result.textContent = bad.validity.valueMissing && !bad.validity.badInput
        ? '各科目の点数を入力すると合計を表示します。'
        : bad.dataset.label + 'は0〜' + bad.max + '点の整数で入力してください。';
      return;
    }
    result.textContent = calculate(fields.map(field => field.disabled ? NaN : field.valueAsNumber));
  }

  function selectDay() {
    if (day) {
      fields[3].disabled = day.value === 'B';
      fields[3].parentElement.hidden = fields[3].disabled;
    }
    update();
  }
  day?.addEventListener('change', selectDay);
  box.addEventListener('input', update);
  selectDay();
  box.hidden = false;
})();
