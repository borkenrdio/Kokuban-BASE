import assert from 'node:assert/strict';

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const icon=path=>`<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const icons=[
  'M9 5h12M9 12h12M9 19h12M2 4l2 2 3-4M2 11l2 2 3-4M2 18l2 2 3-4',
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
<div class="heading">${e.emblem?`<span class="crest emblem ${e.emblem}" aria-hidden="true"></span>`:''}<div>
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
  let analysis='',subjectLinks='';
  if(guide){
    const topics=[...guide.matchAll(/<section id="(study-[\w-]+)">\s*<h2>(国語|算数|理科|社会)<span>(.*?)<\/span>/g)];
    assert(topics.length>=3,e.key);
    const summary=topics.map(([,id,sub,text])=>`<a class="${subjects[sub]}" href="#${id}"><b>${sub}</b>${text}</a>`).join('');
    subjectLinks=topics.map(([,id,sub])=>`<a class="${subjects[sub]}" href="#${id}">${sub}の解説</a>`).join('');
    analysis=guide.replace(/(<h2 id="study-title">.*?<\/h2>)/,'$1<div class="topics">'+summary+'</div>')
      .replace('の目次と解答へ戻る','のページ上部へ戻る');
  }
  const campus=`<section id="exam-info"><h2>入試日程・合格発表</h2><div class="school-info">
<div><h3>${e.school}　${mode}</h3><dl class="dates"><div><dt>試験日</dt><dd>${examDays}</dd></div>${announced?'<div><dt>合格発表</dt><dd>'+announced+'</dd></div>':''}</dl>
<p class="exam-note">正式な合否は各校の発表でご確認ください。</p></div>${image}</div>
${credit?'<div class="credit" data-nosnippet>'+credit+'</div>':''}</section>`;
  const nav=[
    ['#check',published?'解答一覧':'公開予定'],
    ['#study',published?'入試分析':'出題傾向'],
    ['/kaito-sokuho/','他の学校'],
    ['#exam-info','合格発表']
  ];
  const links=mobile=>nav.map(([href,label],i)=>{
    if((href==='/kaito-sokuho/'&&!mobile)||(href==='#study'&&!guide))return '';
    return '<a href="'+href+'">'+icons[i]+label+'</a>'+(href==='#study'&&!mobile?'<div>'+subjectLinks+'</div>':'');
  }).join('');
  const side=`<div class="school-side"><nav class="side-jumps" aria-label="ページ内メニュー"><h2>${e.school} <span>${mode}</span></h2>${links(false)}</nav>`;
  const content=`
${hero}
${check}
${analysis}
${campus}
<a class="exam-home" href="/kaito-sokuho/">← 入試トップへ戻る</a>
<nav class="mobile-jumps" aria-label="解答速報のショートカット">${links(true)}</nav>
`;
  return {content,side};
}
