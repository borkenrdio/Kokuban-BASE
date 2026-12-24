// From the repository root: node scripts/build-kaito.mjs
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read = path => fs.readFileSync(path,'utf8').replace(/^\uFEFF/,'');
let {updated,exams} = JSON.parse(read('scripts/kaito-exams.json'));
const root = 'kaito-sokuho';
const url = 'https://kokuban-base.com/'+root+'/';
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
const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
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
    for(const sub of target){
      assert(subjects[sub],sub);
      const path='2027/'+key+'-'+subjects[sub]+'.pdf';
      if(e.sessions && !fs.existsSync(root+'/'+path))continue;
      const bytes=fs.readFileSync(root+'/'+path);
      assert(bytes.subarray(0,5).toString()==='%PDF-',path);
      const label=e.school+' '+session.round+' '+sub+'解答例';
      const link='<a href="/kaito-sokuho/'+path+'" aria-label="'+label+' PDFを開く" target="_blank" rel="noopener"><svg width="14" height="14" aria-hidden="true"><use href="#doc"/></svg>'+sub+'解答</a>';
      available.push({sub,link,path,label,file:{'@type':'ListItem',name:label,url:url+path}});
      if(e.sessions)published.push([path,createHash('sha256').update(bytes).digest('hex'),answers[key]?.[sub]]);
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
const publishedRounds=allRounds.filter(r=>r.available.length).sort((a,b)=>b.session.date.localeCompare(a.session.date));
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
const featured=waiting.length?'<div class="upcoming"><h3>学校別の解答速報・入試日程</h3><div>'+
  waiting.map(e=>'<a href="'+schoolURL(e)+'">'+e.school+'</a>').join('\n')+'</div></div>':'';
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
const template=read('scripts/kaito-template.html')
  .replace('@@siteHeader@@',siteSection('header'))
  .replace('@@siteFooter@@',siteSection('footer'));
const [head,tail]=template.split(/<!-- SCHOOL-BODY -->[\s\S]*?<!-- END-SCHOOL-BODY -->/);
assert(tail);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function panelsFor(e,{key,available,session}){
  const files=available.map(a=>a.file);
  return available.map(({sub},i)=>{
    const groups=answers[key]?.[sub];
    if(!groups)return '';
    const body=groups.map((group,j)=>{
      const cells=group.map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('\n');
      return '<h3>大問'+(j+1)+'</h3><dl>'+cells+'</dl>';
    }).join('\n');
    return '<details id="'+(e.sessions?key+'-':'')+subjects[sub]+'"><summary>'+(e.sessions?session.round+'　':'')+sub+'の解答</summary>'+body+
      '<a class="print" href="'+files[i].url+'" target="_blank" rel="noopener">'+e.school+' '+sub+'解答PDFを開く ↗</a></details>';
  }).join('\n');
}

function timetable(e,rounds){
  const ready=rounds.some(r=>r.available.length);
  const blocks=rounds.map(({session,key,available,target})=>{
    const items=target.map(sub=>{
      const stats=session.subjects[sub];
      const link=available.find(a=>a.sub===sub)?.link;
      return `<div><dt>${sub}</dt><dd>${stats?stats[0]+'分　'+stats[1]+'点':''}</dd><dd class="pdfs">${link||'<span>未掲載</span>'}</dd></div>`;
    }).join('\n');
    return `<div class="session" id="${key}">
<h3>${session.round}<time datetime="${session.date}">${date(session.date)}</time></h3>
<dl>${items}</dl></div>`;
  }).join('\n');
  return `<section class="plan">
<h2>入試日程と科目別解答</h2>
<p>${e.guide}</p>
${blocks}
</section>
<section class="release">
<h2>解答の公開について</h2>
<p>${ready?'公開済みの科目は上のリンクから解答PDFを開けます。':''}${timing}</p>
</section>`;
}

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

function buildSchool(e){
  const rounds=allRounds.filter(r=>r.school===e);
  const files=rounds.flatMap(r=>r.available.map(a=>a.file));
  const links=rounds.flatMap(r=>r.available.map(a=>a.link)).join('\n');
  const panels=rounds.map(r=>panelsFor(e,r)).filter(Boolean).join('\n');
  const short=e.short||e.school;
  const dest=root+'/2027/'+e.key;
  const address=url+'2027/'+e.key+'/';
  const title='2027年度 '+e.school+' 解答速報'+(e.round?' '+e.round:'')+'｜Kokuban BASE';
  const desc='2027年度 '+e.school+'の入試解答を速報します。';
  const {image,credit}=campus(e);
  const guidePath='scripts/kaito-analysis/'+e.key+'.html';
  const guide=fs.existsSync(guidePath)?read(guidePath).trim():'';
  const [contents,article]=guide.split('<!-- article -->');
  if(guide)assert(article,'Missing article in '+guidePath);
  const schoolHead=guide?head.replace('</head>','<link rel="stylesheet" href="/kaito-sokuho/analysis.css?v=2">\n</head>'):head;
  const schema={'@context':'https://schema.org','@type':'CollectionPage',name:title,url:address,description:desc,
    inLanguage:'ja',dateModified:e.updated||updated,isPartOf:{'@type':'CollectionPage',url},
    about:{'@type':'School',name:e.school,alternateName:short}};
  if(files.length)schema.mainEntity={'@type':'ItemList',itemListElement:files.map((item,i)=>({...item,position:i+1}))};
  const meta=e.sessions?'<b class="state">'+(files.length?'解答公開中':'解答未掲載')+'</b>':
    '<time datetime="'+e.date+'">'+date(e.date)+'実施</time>';
  const content=`
<div class="school">
<div class="identity">
<p class="location">2027年度　${e.region}${e.round?'　'+e.round:''}</p>
<h1>${e.school} <span>解答速報</span></h1>
<div class="meta"><p>${meta}</p><small>${updatedLabel(e.updated||updated)} 更新</small></div>
</div>
${image}
</div>${guide?'\n'+contents.trim():''}
${e.sessions?timetable(e,rounds):`<section class="keys">
<h2>科目別解答（PDF）</h2>
<div class="pdfs">${links}</div>
</section>`}
${panels?'<section class="check"><h2>画面で答え合わせ</h2>'+panels+'</section>':''}${guide?'\n'+article.trim():''}
<a class="exam-home" href="/kaito-sokuho/">← 入試トップへ戻る</a>
${credit?'<div class="credit" data-nosnippet>'+credit+'</div>':''}
`;
  const tokens={home:'/kaito-sokuho/',homeLabel:'← 入試トップへ戻る',plan:'/kaito-sokuho/#schedule',title,desc,url:address,schema:JSON.stringify(schema),listStyles:'',sidebarPromo:''};
  fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(dest+'/index.html',(schoolHead+content+tail).replace(/@@(\w+)@@/g,(_,k)=>tokens[k]));
}

for(const e of exams)buildSchool(e);
const pdfs=publishedRounds.flatMap(r=>r.available.map(a=>a.file)).map((file,i)=>({...file,position:i+1}));
const promo=`<a class="board-promo" href="/denshikokuban/" data-nosnippet>
<span class="brand">Kokuban BASE</span>
<strong>教育機関の電子黒板なら</strong>
<span>詳しく見る 〉</span>
</a>`;

function examInfo(e,session){
  const announcement=session.announcement;
  const release=announcement?date(announcement.slice(0,10)).slice(5)+' '+announcement.slice(11).replace(/^0/,''):'';
  const expires=new Date(Date.parse((e.updated||session.date)+'T00:00:00+09:00')+7*86400000);
  const badge=e.updated===updated?`<span class="fresh" data-new-until="${expires.toISOString()}" hidden>NEW</span>`:'';
  return `<span class="round">${session.round}</span>${badge}
<span class="dates"><span>試験日</span><time datetime="${session.date}">${date(session.date).slice(5)}</time>
${release?`<span>合格発表</span><time datetime="${announcement}+09:00">${release}</time>`:''}</span>`;
}
const subjectOrder=['算数','国語','理科','社会'];
const cards=publishedRounds.map(({school:e,key,session,available},index)=>{
  const sorted=[...available].sort((a,b)=>subjectOrder.indexOf(a.sub)-subjectOrder.indexOf(b.sub));
  const links=sorted.map(({path,label,sub})=>
    `<a class="${subjects[sub]}" href="/kaito-sokuho/${path}" target="_blank" rel="noopener" aria-label="${label} PDFを開く">${sub}の解答</a>`).join('\n');
  const href=schoolURL(e)+(e.sessions?'#'+key:'');
  const mark=e.emblem?`<span class="emblem ${e.emblem}" aria-hidden="true"></span>`:`<span class="region">${e.region}</span>`;
  const analysis=fs.existsSync('scripts/kaito-analysis/'+e.key+'.html')?
    `<a class="analysis" href="${schoolURL(e)}#study" aria-label="${e.school}の入試分析を見る">
<span><strong>入試分析</strong>教科別の解説・得点計算</span><b>分析を見る</b></a>`:'';
  return `<article class="answer-row">
<div class="crest">${mark}</div>
<div class="exam-info"><h3><a class="key-link" href="${href}" aria-label="${e.school}の解答速報">${e.school}</a></h3>${examInfo(e,session)}</div>
${analysis}
<div class="pdfs">${links}</div>
</article>${index===0?promo:''}`;
}).join('\n');
const title='2027年度 中学入試 解答速報｜関西の入試日程・学校別解答PDF｜Kokuban BASE';
const desc='2027年度の中学入試の解答を学校別・科目別に速報します。';
const schema={'@context':'https://schema.org','@type':'CollectionPage',inLanguage:'ja',name:title,description:desc,url,dateModified:updated,mainEntity:{'@type':'ItemList',itemListElement:pdfs}};
let html=template;
const tokens={home:'#top',homeLabel:'解答速報',timing,plan:'#schedule',title,desc,url,schema:JSON.stringify(schema),cards,schedule,featured};
tokens.listStyles='\n<link rel="stylesheet" href="/kaito-sokuho/bulletin.css?v=2">';
tokens.sidebarPromo=promo;
tokens.isoDate=updated;
tokens.fullDate=date(updated).split('（')[0];
html=html.replace(/@@(\w+)@@/g,(_,key)=>{assert(key in tokens);return tokens[key]});
fs.writeFileSync(root+'/index.html',html);
if(changed)fs.writeFileSync('scripts/kaito-exams.json',JSON.stringify({updated,exams},null,2).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g,'[$1, $2]')+'\n');
console.log('PDFs',pdfs.length,'Planned',Array.from(regions.values()).flat().length);
