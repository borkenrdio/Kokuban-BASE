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
      available.push({sub,link,file:{'@type':'ListItem',name:label,url:url+path}});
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
function plannedRow({day,name,entry},pref){
  const dates=entry?entry.sessions.map(s=>Number(s.date.slice(-2))).join('・'):day.replace('-','・');
  const label=entry?'<a href="'+schoolURL(entry)+'" aria-label="'+entry.short+' 解答速報・入試日程">'+name+'</a>':name;
  const meta=entry?' data-alias="'+entry.school+' '+entry.short+'" data-subjects="'+Object.keys(entry.sessions[0].subjects).join(' ')+'"':'';
  return '<li data-region="'+pref+'"'+meta+'><span>'+label+'</span><time datetime="2027-01-'+day.slice(0,2)+'">1月'+dates+'日</time></li>';
}
const schedule=[...regions].map(([pref,rows])=>{
  if(!rows.length)return '';
  return '<details><summary>'+pref+'<small>'+rows.length+'校</small></summary><ul>'+
    rows.map(row=>plannedRow(row,pref)).join('\n')+'</ul></details>';
}).join('\n');
const featured=waiting.length?'<div class="upcoming"><h3>学校別の解答速報・入試日程</h3><div>'+
  waiting.map(e=>'<a href="'+schoolURL(e)+'">'+e.short+'</a>').join('\n')+'</div></div>':'';
const updatedLabel=iso=>date(iso).split('年')[1].split('（')[0];
const template=read('scripts/kaito-template.html');
const [head,tail]=template.split(/<!-- SCHOOL-BODY -->[\s\S]*?<!-- END-SCHOOL-BODY -->/);
assert(tail);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function panelsFor(e,{key,available,session}){
  const short=e.short||e.school;
  const files=available.map(a=>a.file);
  return available.map(({sub},i)=>{
    const groups=answers[key]?.[sub];
    if(!groups)return '';
    const body=groups.map((group,j)=>{
      const cells=group.map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('\n');
      return '<h3>大問'+(j+1)+'</h3><dl>'+cells+'</dl>';
    }).join('\n');
    return '<details id="'+(e.sessions?key+'-':'')+subjects[sub]+'"><summary>'+(e.sessions?session.round+'　':'')+sub+'の解答</summary>'+body+
      '<a class="print" href="'+files[i].url+'" target="_blank" rel="noopener">'+short+' '+sub+'解答PDFを開く ↗</a></details>';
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
<h2>${e.short}の入試日程と科目別解答</h2>
<p>${e.guide}</p>
${blocks}
<p class="note">出典　<a href="${e.source}">${e.school}の入試情報（学校公式）↗</a></p>
</section>
<section class="release">
<h2>解答の公開について</h2>
<p>${ready?'公開済みの科目は上のリンクから解答PDFを開けます。':''}${timing}</p>
<p class="note">Kokuban BASE独自の解答例です。学校の公式解答と異なる場合があります。</p>
</section>`;
}

function buildSchool(e){
  const rounds=allRounds.filter(r=>r.school===e);
  const files=rounds.flatMap(r=>r.available.map(a=>a.file));
  const links=rounds.flatMap(r=>r.available.map(a=>a.link)).join('\n');
  const panels=rounds.map(r=>panelsFor(e,r)).filter(Boolean).join('\n');
  const short=e.short||e.school;
  const dest=root+'/2027/'+e.key;
  const address=url+'2027/'+e.key+'/';
  const title=short+' 解答速報 2027年度｜'+(e.sessions?(short===e.school?'':e.school+' ')+(files.length?'科目別解答':'入試日程・解答公開予定'):e.school+' '+e.round)+'｜Kokuban BASE';
  const list=[...new Set(rounds.flatMap(r=>r.target))].join('・');
  const desc=e.sessions?e.school+'の2027年度入試解答速報。'+rounds.map(r=>updatedLabel(r.session.date)+'の'+r.session.round).join('、')+'が対象です。'+list+'の試験日程と'+(files.length?'公開済みの解答例を掲載しています。':'解答の公開予定をご案内します。現在、解答は未掲載です。'):
    date(e.date)+'実施、'+e.school+'（'+short+'）'+e.round+'の解答速報。'+list+'の答え合わせに、科目別の解答例と印刷用PDFを掲載しています。';
  const schema={'@context':'https://schema.org','@type':'CollectionPage',name:title,url:address,description:desc,
    inLanguage:'ja',dateModified:e.updated||updated,isPartOf:{'@type':'CollectionPage',url},
    about:{'@type':'School',name:e.school,alternateName:short}};
  if(files.length)schema.mainEntity={'@type':'ItemList',itemListElement:files.map((item,i)=>({...item,position:i+1}))};
  const meta=e.sessions?e.school+'　'+e.region+'　<b class="state">'+(files.length?'解答公開中':'解答未掲載')+'</b>':
    e.school+'　'+e.round+'　<wbr><time datetime="'+e.date+'">'+date(e.date)+'実施</time>';
  const content=`
<div class="hero school">
<h1>2027年度 ${short} <span>解答速報</span></h1>
<div class="meta"><p>${meta}</p><small>${updatedLabel(e.updated||updated)} 更新</small></div>
</div>
${e.sessions?timetable(e,rounds):`<section class="keys">
<h2>${short}の科目別解答（PDF）</h2>
<div class="pdfs">${links}</div>
<p class="note">各科目の解答PDFが別のタブで開きます。Kokuban BASE独自の解答例で、学校の公式解答と異なる場合があります。</p>
</section>`}
${panels?'<section class="check"><h2>画面で答え合わせ</h2><p>'+[e.school,e.round].filter(Boolean).join(' ')+'の解答例を、大問ごとに確認できます。</p>'+panels+'</section>':''}
<a class="exam-home" href="/kaito-sokuho/">← 入試トップへ戻る</a>
`;
  const tokens={home:'/kaito-sokuho/',homeLabel:'← 入試トップへ戻る',plan:'/kaito-sokuho/#schedule',title,desc,url:address,schema:JSON.stringify(schema)};
  fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(dest+'/index.html',(head+content+tail).replace(/@@(\w+)@@/g,(_,k)=>tokens[k]));
}

for(const e of exams)buildSchool(e);
const pdfs=publishedRounds.flatMap(r=>r.available.map(a=>a.file)).map((file,i)=>({...file,position:i+1}));
const cards=publishedRounds.map(({school:e,key,session,available})=>{
  const links=available.map(a=>a.link).join('\n');
  const href=schoolURL(e)+(e.sessions?'#'+key:'');
  return `<tr>
<td><time datetime="${session.date}" aria-label="${date(session.date)}">${session.date.slice(5).replace('-','.')}</time></td>
<th scope="row"><a class="key-link" href="${href}" aria-label="${e.school}（${e.short||e.school}）の解答速報">${e.school}</a></th>
<td>${session.round}</td><td><div class="pdfs">${links}</div></td>
</tr>`;
}).join('\n');
const title='2027年度 中学入試 解答速報｜関西の入試日程・学校別解答PDF｜Kokuban BASE';
const desc='2027年度の中学受験に向けた入試日程と解答速報。'+publishedRounds.slice(0,3).map(({school,session})=>school.school+'（'+session.round+'）').join('、')+'などの解答例を科目別PDFで掲載。関西2府4県の掲載予定校も検索できます。';
const schema={'@context':'https://schema.org','@type':'CollectionPage',inLanguage:'ja',name:title,description:desc,url,dateModified:updated,mainEntity:{'@type':'ItemList',itemListElement:pdfs}};
let html=template;
const tokens={home:'#top',homeLabel:'解答速報',timing,plan:'#schedule',title,desc,url,schema:JSON.stringify(schema),cards,schedule,featured,updated:updatedLabel(updated)};
html=html.replace(/@@(\w+)@@/g,(_,key)=>{assert(key in tokens);return tokens[key]});
fs.writeFileSync(root+'/index.html',html);
if(changed)fs.writeFileSync('scripts/kaito-exams.json',JSON.stringify({updated,exams},null,2).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g,'[$1, $2]')+'\n');
console.log('PDFs',pdfs.length,'Planned',Array.from(regions.values()).flat().length);
