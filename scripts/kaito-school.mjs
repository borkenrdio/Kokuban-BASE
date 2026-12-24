import assert from 'node:assert/strict';

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const icon=path=>`<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const icons=[
  'M9 5h12M9 12h12M9 19h12M2 4l2 2 3-4M2 11l2 2 3-4M2 18l2 2 3-4',
  'M5 2h14v20H5zM8 6h8v3H8zM9 13h.2m5.6 0h.2M9 17h.2m5.6 0h.2',
  'M3 3v18h18M8 16v-4m5 4V7m5 9V4',
  'M2 21h20M5 21V8l7-5 7 5v13M10 21v-6h4v6M12 9v1',
  'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18'
].map(icon);
const down=icon('M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5');
function mathText(value){
  return escape(value).replace(/(\d+)\/(\d+)/g,'<span class="fraction" role="math" aria-label="$2分の$1"><span>$1</span><span class="slash">/</span><span>$2</span></span>');
}
function solutionTable(sub,group,index){
  const rows=group.map(([label,value,comment])=>{
    const note=text=>`<tr><td colspan="2"><div class="explanation"><b>${escape(label.includes('考え方')?label:'解説')}</b>${mathText(text)}</div></td></tr>`;
    if(/考え方|解説|補足/.test(label))return note(value);
    return `<tr><th scope="row">${escape(label)}</th><td>${sub==='算数'?mathText(value):escape(value)}</td></tr>`+(comment?note(comment):'');
  }).join('\n');
  return `<table class="solutions"><caption>大問${index+1}</caption><thead><tr><th scope="col">問題番号</th><th scope="col">解答</th></tr></thead><tbody>${rows}</tbody></table>`;
}
const daySwitch=(name,keys)=>`<fieldset class="modes" hidden><legend>${name}</legend>${keys.map(([val,label],i)=>`<label><input type="radio" name="${name}" value="${val}"${i?'':' checked'}><span>${label}</span></label>`).join('')}</fieldset>`;
const days=name=>daySwitch(name,[['A','A日程'],['B','B日程']]);
const historic=[{国語:80,理科:100,算数:100},{算数:100,国語:120}];
function calculator(e,rounds,rule,published){
  const double=['nada','koyo'].includes(e.key);
  const pe=e.key==='kobe-jogakuin';
  const bonus=e.key==='rakusei';
  const seiko=e.key==='osaka-seiko';
  const choice=seiko?[['4','Ⅰ型（4科）'],['3','Ⅱ型（3科）']]:[['4','4科受験'],['3','3科受験']];
  const groups=(double?rounds:rounds.slice(0,1)).map(({session,target},i)=>({
    title:double?session.round:pe?'筆記試験':'',
    values:target.map(sub=>[sub,session.subjects[sub]?.[1]??(double?historic[i][sub]:['国語','算数'].includes(sub)?100:50)])
  }));
  if(pe)groups.push({title:'実技試験（任意入力）',values:[['体育実技',20]]});
  const fields=groups.map(({title,values})=>`<div class="score-group">${title?'<h3>'+title+'</h3>':''}<div class="fields">${values.map(([sub,max])=>`<label>${sub}<small> / ${max}点</small><input type="number" inputmode="numeric" data-label="${title}${sub}" min="0" max="${max}"${sub==='体育実技'?'':' required'}></label>`).join('')}</div></div>`).join('');
  const extra=e.key==='todaiji'?`<dl class="comparison"><div><dt>3科受験</dt><dd>国算理の合計 × 4/3</dd></div><div><dt>4科受験</dt><dd>3科換算と4科合計の高い方</dd></div></dl>`:'';
  return `<section id="study-score" class="score">
<h2>${published?'自己採点・得点計算':'得点計算シミュレーション'}</h2>
${e.key==='nada'?'<p class="caution">2026年度の配点を使った参考値です。</p>':''}${extra}
<div class="calculator" data-score-school="${e.key}" hidden>
${e.key==='takatsuki'?days('採点日程'):bonus?daySwitch('採点日程',[['A','A日程'],['B','B日程'],['both','B日程（両日受験 ＋10点）']]):''}
${double||pe?'':daySwitch('受験方式',choice)}
${fields}
<output aria-live="polite" aria-atomic="true"></output>
<small>${e.key==='todaiji'?'小数第3位を四捨五入した参考値です。':''}合否を判定するものではありません。</small>
</div>
<details class="rules" open><summary>配点・計算方法</summary>${rule.replace(/<h2>.*?<\/h2>/,'')}</details>
</section>`;
}

export function renderSchool({e,rounds,guide,date,answers,subjects,subjectOrder,timing,image,credit,updated}){
  const published=rounds.some(r=>r.available.length);
  const takatsuki=e.key==='takatsuki';
  const mode=e.key==='nishiyamato'?'本校会場':e.round||rounds.map(r=>r.session.round).join('・');
  const stamp=rounds.flatMap(r=>Object.values(r.session.pdfUpdates||{}).map(item=>item.at)).sort().at(-1);
  const day=d=>date(d.slice(0,10)).slice(5);
  const when=info=>info.announcement?`<time datetime="${info.announcement}+09:00">${day(info.announcement)} ${info.announcement.slice(11)}</time>${!info.announcementNote?'':info.announcementNote==='ごろ'?'ごろ':'<small>'+info.announcementNote+'</small>'}`:'';
  const announced=when(e)||rounds.filter(r=>r.session.announcement).map(({session})=>`<span>${session.round}　${when(session)}</span>`).join('');
  const status=({session,target,available})=>available.length===target.length?'全'+target.length+'科目公開済み':
    available.length?available.length+' / '+target.length+'科目公開':session.preparing?'解答作成中':day(session.date).split('（')[0]+'より順次公開予定';
  const badge=rounds.map(r=>`<span class="state-label${r.available.length?' live':''}">${rounds.length>1?r.session.round+'　':''}${status(r)}</span>`).join('');
  const examDays=rounds.map(r=>day(r.session.date)).join('・');
  const hero=`<div class="exam-hero" id="study-index">
<div class="heading">${e.emblem?`<span class="crest ${e.emblem}" aria-hidden="true"></span>`:''}<div>
<p>2027年度　${e.region}　<span>${mode}</span></p>
<h1>${e.school} <span>解答速報</span></h1></div></div>
<div class="release-line">${badge}<small>${stamp?'解答の最終更新 '+day(stamp)+' '+stamp.slice(11):'更新 '+day(e.updated||updated)}</small></div>
<dl class="dates"><div><dt>試験日</dt><dd>${examDays}</dd></div>${announced?'<div><dt>合格発表</dt><dd>'+announced+'</dd></div>':''}</dl>
</div>`;
  function answerRow(round,sub){
    const {key,session,available}=round;
    const pdf=available.find(a=>a.sub===sub);
    const id=(e.sessions?key+'-':'')+subjects[sub];
    const groups=pdf&&answers[key]?.[sub];
    const caption=`<b>${sub}</b>`;
    const action=groups?`<details id="${id}"><summary>${caption}<span class="reveal">解答を見る</span><span class="close-answer">閉じる</span></summary>${groups.map((g,j)=>solutionTable(sub,g,j)).join('')}</details>`:
      `<div class="pending">${caption}${pdf?'PDFで確認':session.preparing?'解答作成中':'公開予定'}</div>`;
    const download=pdf?`<a aria-label="${pdf.label} PDFを開く" href="/kaito-sokuho/${pdf.path}" target="_blank" rel="noopener">PDF ${down}</a>`:'';
    return `<div class="answer-subject ${subjects[sub]}">${action}${download}</div>`;
  }
  function dateBlock(r){
    const {key,session,target}=r;
    const stats=target.map(sub=>{
      const pair=session.subjects[sub];
      return `<div class="${subjects[sub]}"><dt>${sub}</dt><dd>${pair?pair[0]+'分　'+pair[1]+'点':historic[rounds.indexOf(r)]?.[sub]+'点（前年）'}</dd></div>`;
    }).join('');
    return `<div class="round-block" id="${key}"${takatsuki?' data-round="'+session.round[0]+'"':''}><h3>${session.round}<time datetime="${session.date}">${day(session.date)}</time></h3><dl class="exam-subjects">${stats}</dl>
${published?target.map(sub=>answerRow(r,sub)).join(''):''}</div>`;
  }
  const check=`<section id="check"><h2>${published?'科目別の解答':'入試日程・試験科目'}</h2>
${takatsuki?days('表示日程'):''}
${e.sessions?rounds.map(dateBlock).join(''):subjectOrder.filter(s=>rounds[0].target.includes(s)).map(s=>answerRow(rounds[0],s)).join('')}
${e.guide?'<p class="exam-note">'+e.guide+'</p>':''}
${published?'':'<p class="exam-note">'+timing+'</p>'}</section>`;
  let analysis='',score='',subjectLinks='';
  if(guide){
    const match=guide.match(/<section id="study-score">([\s\S]*?)<\/section>/);
    assert(match,e.key);
    score=calculator(e,rounds,match[1],published);
    const topics=[...guide.matchAll(/<section id="(study-[\w-]+)">\s*<h2>(国語|算数|理科|社会)<span>(.*?)<\/span>/g)];
    assert(topics.length>=3,e.key);
    const summary=topics.map(([,id,sub,text])=>`<a class="${subjects[sub]}" href="#${id}"><b>${sub}</b>${text}</a>`).join('');
    subjectLinks=topics.map(([,id,sub])=>`<a class="${subjects[sub]}" href="#${id}">${sub}の解説</a>`).join('');
    analysis=guide.replace(match[0],'').replace('<section id="study">',`<section id="study"><h2>入試分析のポイント</h2><div class="topics">${summary}</div>`)
      .replace('の目次と解答へ戻る','のページ上部へ戻る');
  }
  const campus=`<section id="exam-info"><h2>入試日程・合格発表</h2><div class="school-info">
<div><h3>${e.school}　${mode}</h3><dl class="dates"><div><dt>試験日</dt><dd>${examDays}</dd></div>${announced?'<div><dt>合格発表</dt><dd>'+announced+'</dd></div>':''}</dl>
<p class="exam-note">正式な合否は各校の発表でご確認ください。</p></div>${image}</div>
${credit?'<div class="credit" data-nosnippet>'+credit+'</div>':''}</section>`;
  const nav=[['#check','解答一覧'],['#study-score','得点計算'],['#study','入試分析'],['/kaito-sokuho/','他の学校'],['#exam-info','入試日程・合格発表']];
  const links=mobile=>nav.map(([href,label],i)=>{
    if((i===3&&!mobile)||(i===4&&mobile)||(!guide&&(i===1||i===2)))return '';
    return `<a href="${href}">${icons[i]}${!mobile&&i===1?'自己採点・':''}${label}</a>`+(!mobile&&i===2?'<div>'+subjectLinks+'</div>':'');
  }).join('');
  const side=`<div class="school-side"><nav class="side-jumps" aria-label="ページ内メニュー"><h2>${e.school} <span>${mode}</span></h2>${links(false)}</nav>`;
  const content=`
${hero}
${check}
${published?score+campus+analysis:analysis+score+campus}
<a class="exam-home" href="/kaito-sokuho/">← 入試トップへ戻る</a>
<nav class="mobile-jumps" aria-label="解答速報のショートカット">${links(true)}</nav>
`;
  return {content,side};
}
