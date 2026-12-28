// From the repository root: node scripts/build-kaito.mjs
import {createHash} from 'node:crypto';
import {renderSchool} from './kaito-school.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read = path => fs.readFileSync(path,'utf8').replace(/^\uFEFF/,'');
let {updated,exams} = JSON.parse(read('scripts/kaito-exams.json'));
const root = 'kaito-sokuho';
const url = 'https://kokuban-base.com/'+root+'/';
const boardBanner=`<a class="exam-board" href="/" data-nosnippet>
  <span>電子黒板なら<strong>Kokuban BASE</strong></span>
  <img src="/assets/hero-board.png" alt="" width="820" height="660" decoding="async">
  <svg viewBox="0 0 24 24" aria-hidden="true" width="24" height="24"><path d="M4 12h16m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
</a>`;
function shareCard(exam){
  // New school pages can use the exam-wide card until their PNG is ready.
  const specific=exam && fs.existsSync(root+'/ogp/'+exam.key+'.png');
  const label=specific?exam.school+(exam.round?' '+exam.round:''):'中学入試';
  return {
    shareImage:url+'ogp/'+(specific?exam.key:'index')+'.png',
    shareAlt:'2027年度 '+label+' 解答速報｜Kokuban BASE'
  };
}
const timing='試験終了後6時間以内を目安に、解答を速報します。';
const subjects = {国語:'kokugo',算数:'sansu',理科:'rika',社会:'shakai'};
const weekdays = '日月火水木金土';
const date = iso => {
  const d = new Date(iso+'T00:00:00Z');
  return d.getUTCFullYear()+'年'+(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日（'+weekdays[d.getUTCDay()]+'）';
};
const answers=JSON.parse(read('scripts/kaito-answers.json'));
const planned=exams.filter(e=>e.sessions);
const schoolURL=e=>'/kaito-sokuho/2027/'+e.key+'/';
const allRounds=[];
const keys=new Set();
const nowJST=new Date(Date.now()+9*3600000).toISOString().slice(0,16);
const today=nowJST.slice(0,10);
const subjectOrder=['算数','国語','理科','社会'];
let changed=false;
for(const e of exams){
  assert(/^[a-z0-9-]+$/.test(e.key) && !keys.has(e.key),e.key);
  keys.add(e.key);
  const rounds=e.sessions || [e];
  const published=[];
  for(const session of rounds){
    const key=e.sessions?e.key+'-'+session.date.slice(5).replace('-',''):e.key;
    const available=[];
    const target=e.sessions?Object.keys(session.subjects):session.subjects;
    for(const sub of target)assert(subjectOrder.includes(sub),sub);
    for(const sub of subjectOrder.filter(s=>target.includes(s))){
      const path='2027/'+key+'-'+subjects[sub]+'.pdf';
      if(e.sessions && !fs.existsSync(root+'/'+path))continue;
      const bytes=fs.readFileSync(root+'/'+path);
      assert(bytes.subarray(0,5).toString()==='%PDF-',path);
      const label=e.school+' '+session.round+' '+sub+'解答例';
      const link='<a href="/kaito-sokuho/'+path+'" aria-label="'+label+' PDFを開く" target="_blank" rel="noopener"><svg width="14" height="14" aria-hidden="true"><use href="#doc"/></svg>'+sub+'解答</a>';
      available.push({sub,link,path,label,file:{'@type':'ListItem',name:label,url:url+path}});
      const hash=createHash('sha256').update(bytes).digest('hex');
      session.pdfUpdates??={};
      if(session.pdfUpdates[sub]?.hash!==hash){
        session.pdfUpdates[sub]={at:nowJST,hash};
        e.updated=updated=today;
        changed=true;
      }
      if(e.sessions)published.push([path,hash,answers[key]?.[sub]]);
    }
    for(const sub of Object.keys(session.pdfUpdates||{})){
      if(!available.some(item=>item.sub===sub)){
        delete session.pdfUpdates[sub];
        changed=true;
      }
    }
    allRounds.push({school:e,key,session,available,target});
  }
  if(!e.sessions)continue;
  const signature=published.length?createHash('sha256').update(JSON.stringify(published)).digest('hex'):undefined;
  if(signature!==e.signature){
    e.signature=signature;
    e.updated=updated=today;
    changed=true;
  }
}
const latestPDF=round=>Object.values(round.session.pdfUpdates).map(item=>item.at).sort().at(-1);
const publishedRounds=allRounds.filter(r=>r.available.length).sort((a,b)=>
  latestPDF(b).localeCompare(latestPDF(a))||b.session.date.localeCompare(a.session.date));
const waiting=planned.filter(e=>!publishedRounds.some(r=>r.school===e));
const regions = new Map();
let region;
for (const line of read('scripts/kaito-schedule.txt').trim().split(/\r?\n/)){
  const [day,...names]=line.trim().split(/\s+/);
  if (!names.length) { region=day; regions.set(region,[]); continue; }
  assert(/^\d\d(-\d\d)?$/.test(day));
  for(const name of names){
    const entry=exams.find(e=>e.region===region && (e.name||e.school)===name);
    if(entry&&!waiting.includes(entry))continue;
    regions.get(region).push({day,name,entry});
  }
}
const formalNames={
  '神戸女学院':'神戸女学院中学部','関西学院千里国際':'関西学院千里国際中等部',
  '東海大学付属大阪仰星':'東海大学付属大阪仰星高等学校中等部',
  '智辯学園奈良カレッジ':'智辯学園奈良カレッジ中学部',
  'ＰＬ学園':'ピーエル学園中学校','帝塚山学院泉ヶ丘':'帝塚山学院泉ケ丘中学校'
};
function plannedRow({day,name,entry},pref){
  const dates=entry?entry.sessions.map(s=>Number(s.date.slice(-2))).join('・'):day.replace('-','・');
  const full=entry?.school||formalNames[name]||(/(中学校|中等部|中学部|中等教育学校)$/.test(name)?name:name+'中学校');
  const label=entry?'<a href="'+schoolURL(entry)+'" aria-label="'+full+' 解答速報・入試日程">'+full+'</a>':full;
  const meta=' data-alias="'+name+'中 '+(entry?.short||'')+'"'+(entry?' data-subjects="'+Object.keys(entry.sessions[0].subjects).join(' ')+'"':'');
  return '<li data-region="'+pref+'"'+meta+'><span>'+label+'</span><time datetime="2027-01-'+day.slice(0,2)+'">1月'+dates+'日</time></li>';
}
const schedule=[...regions].map(([pref,rows])=>{
  if(!rows.length)return '';
  return '<details><summary>'+pref+'<small>'+rows.length+'校</small></summary><ul>'+
    rows.map(row=>plannedRow(row,pref)).join('\n')+'</ul></details>';
}).join('\n');
const updatedLabel=iso=>date(iso).split('年')[1].split('（')[0];
// Share the homepage navigation. Relative links must work at both exam URL depths.
const homepage=read('index.html');
function siteSection(tag){
  const section=homepage.match(new RegExp('<'+tag+' class="site-'+tag+'"[\\s\\S]*?</'+tag+'>'));
  assert(section,'Missing site '+tag+' in index.html');
  return section[0].replace(/href="([^"]+)"/g,(_,href)=>{
    const target=new URL(href,'https://kokuban-base.com/');
    return 'href="'+(target.origin==='https://kokuban-base.com'?target.pathname+target.search+target.hash:href)+'"';
  });
}
const examMenu=`<nav class="global-nav" aria-label="入試速報メニュー">
<a href="@@home@@">解答速報</a><a href="@@base@@#dates">入試日程</a><a href="@@base@@#schedule">掲載予定校</a><a href="@@analysisLink@@">入試分析</a><a href="#teachers">教育関係者の方へ</a>
</nav>`;
const header=siteSection('header').replace(/<nav class="global-nav"[\s\S]*?<\/nav>/,examMenu);
const template=read('scripts/kaito-template.html')
  .replace('@@siteHeader@@',header)
  .replace('@@siteFooter@@',siteSection('footer'));
const [head,tail]=template.split(/<!-- SCHOOL-BODY -->[\s\S]*?<!-- END-SCHOOL-BODY -->/);
assert(tail);
const photos=JSON.parse(read('scripts/kaito-photos.json'));
function campus(e){
  const photo=photos[e.key];
  if(!photo)return {image:'',credit:''};
  const base='/kaito-sokuho/campus/';
  if(photo.tiles){
    const tiles=photo.tiles.map(id=>'<img src="'+base+id+'.jpg" alt="" width="256" height="256">').join('');
    return {image:'<div class="aerial" role="img" aria-label="'+e.school+'周辺の航空写真">'+tiles+'</div>',
      credit:'学校周辺の航空写真　<a href="https://maps.gsi.go.jp/development/ichiran.html#seamlessphoto">国土地理院・地理院タイル</a>'};
  }
  const license=photo.license==='CC0'?'CC0 1.0':'CC BY-SA '+photo.license;
  const terms=photo.license==='CC0'?'publicdomain/zero/1.0':'licenses/by-sa/'+photo.license;
  return {image:'<img class="facade" src="'+base+e.key+'.jpg" alt="'+e.school+'（'+photo.year+'年撮影）" width="180" height="115">',
    credit:'写真　<a href="https://commons.wikimedia.org/wiki/File:'+photo.file+'">'+photo.by+'（'+photo.year+'年撮影）</a> · <a href="https://creativecommons.org/'+terms+'/">'+license+'</a>'};
}

const averagesPublished=new Set();
function buildSchool(e){
  const rounds=allRounds.filter(r=>r.school===e);
  const files=rounds.flatMap(r=>r.available.map(a=>a.file));
  const short=e.short||e.school;
  const dest=root+'/2027/'+e.key;
  const address=url+'2027/'+e.key+'/';
  const title=e.key==='okayama-b'?'2027年度 岡山中学校 B方式の平均点・解答速報｜科目別・大問別｜Kokuban BASE':'2027年度 '+e.school+' 解答速報'+(e.round?' '+e.round:'')+'｜Kokuban BASE';
  const desc=e.key==='okayama-b'?'2027年度 岡山中学校B方式の科目別平均点は国語74.9点、算数65.9点、理科30.9点、社会38.1点（大問平均の合計・参考値）。全16大問の平均得点・配点と出題分野、解答PDF、前年との比較を掲載しています。':'2027年度 '+e.school+'の入試解答を速報します。';
  const {image,credit}=campus(e);
  const guidePath='scripts/kaito-analysis/'+e.key+'.html';
  const guide=fs.existsSync(guidePath)?read(guidePath).trim():'';
  const schoolHead=head.replace('</head>','<link rel="stylesheet" href="/kaito-sokuho/analysis.css?v=avg20261228">\n</head>');
  const schema={'@context':'https://schema.org','@type':'CollectionPage',name:title,url:address,description:desc,
    inLanguage:'ja',dateModified:e.updated||updated,isPartOf:{'@type':'CollectionPage',url},
    about:{'@type':'School',name:e.school,alternateName:short}};
  if(files.length)schema.mainEntity={'@type':'ItemList',itemListElement:files.map((item,i)=>({...item,position:i+1}))};
  const {content,side,hasAverages}=renderSchool({e,rounds,guide,date,answers,subjects,subjectOrder,timing,image,credit,updated});
  if(hasAverages)averagesPublished.add(e.key);
  const schoolTail=tail.replace('<aside id="teachers"',side+'<aside id="teachers"').replace('</aside>','</aside></div>');
  const tokens={...shareCard(e),boardBanner,home:'/kaito-sokuho/',base:'/kaito-sokuho/',analysisLink:guide?'#study':'/kaito-sokuho/#analysis',title,desc,url:address,schema:JSON.stringify(schema),listStyles:''};
  fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(dest+'/index.html',(schoolHead+content+schoolTail).replace(/@@(\w+)@@/g,(_,k)=>tokens[k]));
}

for(const e of exams)buildSchool(e);
const pdfs=publishedRounds.flatMap(r=>r.available.map(a=>a.file)).map((file,i)=>({...file,position:i+1}));
const toDay=iso=>date(iso.slice(0,10)).slice(5).split('（')[0];
const updatedTime=iso=>toDay(iso)+' '+iso.slice(11,16);
const hasGuide=e=>fs.existsSync('scripts/kaito-analysis/'+e.key+'.html');
const results=publishedRounds.map(({school:e,key,session,available,target})=>{
  const href=schoolURL(e)+(e.sessions?'#'+key:'');
  const links=available.map(({path,label,sub})=>
    `<a class="${subjects[sub]}" href="/kaito-sokuho/${path}" target="_blank" rel="noopener" aria-label="${label} PDFを開く">${sub}</a>`).join('\n');
  const mark=e.emblem?`<span class="emblem ${e.emblem}" aria-hidden="true"></span>`:'';
  const ready=available.length===target.length;
  const state=ready?'全'+target.length+'科目公開済み':available.length+' / '+target.length+'科目公開';
  const announcement=session.announcement||e.announcement;
  const release=announcement?`<span>合格発表 <time datetime="${announcement}+09:00">${date(announcement.slice(0,10)).slice(5)} ${announcement.slice(11).replace(/^0/,'')}</time>${session.announcementNote||e.announcementNote||''}</span>`:'';
  const firstAnswer=available.find(a=>answers[key]?.[a.sub]);
  const checkTarget=e.sessions&&firstAnswer?key+'-'+subjects[firstAnswer.sub]:'on-screen';
  const check=firstAnswer?`<a href="${schoolURL(e)}#${checkTarget}">画面で答え合わせ</a>`:'';
  const averages=averagesPublished.has(e.key)?`<a class="averages" href="${schoolURL(e)}#averages">科目別・大問別の平均点</a>`:'';
  const analysis=hasGuide(e)?`<a class="analysis" href="${schoolURL(e)}#study">入試分析・解説</a>`:'';
  return `<article class="answer-row" id="exam-${key}" aria-labelledby="name-${key}">
  <div class="exam-info">
    ${mark}
    <div class="school-name">
      <h3 id="name-${key}"><a class="key-link" href="${href}">${e.school}</a></h3>
      <span class="round">${session.round}</span>
    </div>
    <span class="publication${ready?'':' partial'}">${state}</span>
  </div>
  <div class="exam-date"><span>試験日 <time datetime="${session.date}">${date(session.date).slice(5)}</time></span>${release}</div>
  <div class="answer-files"><h4>解答PDF</h4><div class="pdfs">${links}</div></div>
  <div class="exam-links">${averages}${check}${analysis}</div>
</article>`;
});
const cards=results.join('\n');
const guides=exams.filter(hasGuide).map(e=>
  `<div><a href="${schoolURL(e)}#study"><span class="emblem ${e.emblem}" aria-hidden="true"></span>${e.school}<small>${e.sessions?"例年の傾向":"2027年度 "+e.round}</small></a></div>`).join('\n');

const byDay=new Map();
for(const {school,session,available,key} of allRounds){
  if(!byDay.has(session.date))byDay.set(session.date,[]);
  const state=available.length?'':session.preparing?'解答作成中':'公開予定';
  byDay.get(session.date).push(`<a href="${schoolURL(school)}${school.sessions?'#'+key:''}">${school.short||school.school} ${session.round}${state?`<small>${state}</small>`:''}</a>`);
}
const calendar=[...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([day,items])=>
  `<div><time datetime="${day}">${date(day).slice(5)}</time>${items.join('')}</div>`).join('\n');

// Group files registered together so one batch produces one line per school.
const updates=[];
for(const {school,session,key,available} of publishedRounds){
  const batches=new Map();
  for(const {sub} of available){
    const at=session.pdfUpdates[sub].at;
    if(!batches.has(at))batches.set(at,[]);
    batches.get(at).push(sub);
  }
  for(const [at,items] of batches){
    const entry=`<li><time datetime="${at}+09:00">${updatedTime(at)}</time><a href="#exam-${key}">${school.school} ${session.round}<span>${items.join('・')}の解答を掲載</span></a></li>`;
    updates.push({at,entry});
  }
}
updates.sort((a,b)=>b.at.localeCompare(a.at));
const lastUpdate=updates.length?`<time datetime="${updates[0].at}+09:00">${updatedTime(updates[0].at)} 更新</time>`:'';
const history=updates.length?`<details class="history" open>
<summary>解答の更新履歴</summary>
<ol>${updates.slice(0,5).map(row=>row.entry).join('')}</ol>
</details>`:'';
const title='2027年度 中学入試 解答速報｜関西の入試日程・学校別解答PDF｜Kokuban BASE';
const desc='2027年度の中学入試の解答を学校別・科目別に速報します。岡山中学校B方式の科目別・大問別平均点も掲載しています。';
const schema={'@context':'https://schema.org','@type':'CollectionPage',inLanguage:'ja',name:title,description:desc,url,dateModified:updated,mainEntity:{'@type':'ItemList',itemListElement:pdfs}};
let html=template;
const tokens={...shareCard(),home:'#top',base:'',analysisLink:'#analysis',title,desc,url,schema:JSON.stringify(schema),
  cards,schedule,guides,calendar,history,lastUpdate,boardBanner,
  listStyles:'\n<link rel="stylesheet" href="/kaito-sokuho/bulletin.css?v=school4">'};
html=html.replace(/@@(\w+)@@/g,(_,key)=>{assert(key in tokens);return tokens[key]});
fs.writeFileSync(root+'/index.html',html);
if(changed)fs.writeFileSync('scripts/kaito-exams.json',JSON.stringify({updated,exams},null,2).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g,'[$1, $2]')+'\n');
console.log('PDFs',pdfs.length,'Planned',Array.from(regions.values()).flat().length);
