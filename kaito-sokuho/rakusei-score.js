(() => {
  const calculator = document.getElementById('rakusei-calc');
  const fields = [...calculator.querySelectorAll('input')];
  const result = calculator.querySelector('output');

  function update() {
    if (fields.some(field => !field.validity.valid)) {
      result.textContent = '国語・算数は0〜120点、理科・社会は0〜80点の整数で入力してください。3科型では社会のみ空欄にできます。';
      return;
    }
    const [japanese, math, science, social] = fields.map(field => field.valueAsNumber);
    const sum = japanese + math + science;
    const converted = sum * 1.25;
    const four = sum + social;
    const hasSocial = Number.isFinite(social);
    const score = hasSocial ? Math.max(converted, four) : converted;
    const comparison = hasSocial ? '　4科合計 '+four+'点' : '（3科型）';
    result.textContent = '3科換算 '+converted+'点'+comparison+
      '\n判定に使う点数　'+score+'点'+
      '\n両日程を受験した場合のB日程　'+(score+10)+'点';
  }

  calculator.addEventListener('input', update);
  update();
  calculator.hidden = false;
})();
