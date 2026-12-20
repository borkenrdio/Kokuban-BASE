// From the repository root: node scripts/build-kaito.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read = path => fs.readFileSync(path,'utf8').replace(/^\uFEFF/,'');
const {updated,exams} = JSON.parse(read('scripts/kaito-exams.json'));
const root = 'kaito-sokuho';
const url = 'https://kokuban-base.com/'+root+'/';
const subjects = {国語:'kokugo',算数:'sansu',理科:'rika',社会:'shakai'};
const weekdays = '日月火水木金土';
const date = iso => {
  const d = new Date(iso+'T00:00:00Z');
  return d.getUTCFullYear()+'年'+(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日（'+weekdays[d.getUTCDay()]+'）';
};
const regions = new Map();
let region;
for (const line of read('scripts/kaito-schedule.txt').trim().split(/\r?\n/)){
  const [day,...names]=line.trim().split(/\s+/);
  if (!names.length) { region=day; regions.set(region,[]); continue; }
  assert(/^\d\d(-\d\d)?$/.test(day));
  for(const name of names){
    if(exams.some(e=>e.region===region && e.school===name && e.date==='2027-01-'+day))continue;
    regions.get(region).push({day,name});
  }
}
const schedule=[...regions].map(([pref,rows])=>{
  if(!rows.length)return '';
  return '<details><summary>'+pref+'<small>'+rows.length+'校</small></summary><ul>'+
    rows.map(({day,name})=>'<li data-region="'+pref+'"><span>'+name+'</span><time datetime="2027-01-'+day.slice(0,2)+'">1月'+day.replace('-','・')+'日</time></li>').join('\n')+'</ul></details>';
}).join('\n');
const banner=`<aside class="ad" aria-label="Kokuban BASEのご案内">
<a href="/columns/AI-education/">
<img src="/assets/hero-board.png" alt="" width="108" height="108">
<div><small><span>PR</span> Kokuban BASE　塾の先生へ</small>
<strong>電子黒板 × AI<span>授業はどう変わる？</span></strong></div>
<b>授業での活用例を3つ見る →</b>
</a></aside>`;
const template=read('scripts/kaito-template.html');
const [head,tail]=template.split(/<!-- SCHOOL-BODY -->[\s\S]*?<!-- END-SCHOOL-BODY -->/);
assert(tail);
const answers=JSON.parse(read('scripts/kaito-answers.json'));
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function buildSchool(e,links,files){
  const short=e.short || e.school;
  const dest=root+'/2027/'+e.key;
  const address=url+'2027/'+e.key+'/';
  const title=short+' 解答速報 2027年度｜'+e.school+' '+e.round+'｜Kokuban BASE';
  const list=e.subjects.join('・');
  const desc=date(e.date)+'実施、'+e.school+'（'+short+'）'+e.round+'の解答速報。'+list+'の答え合わせに、科目別の解答例と印刷用PDFを掲載しています。';
  const schema={'@context':'https://schema.org','@type':'CollectionPage',name:title,url:address,description:desc,
    inLanguage:'ja',dateModified:e.updated||updated,isPartOf:{'@type':'CollectionPage',url},
    about:{'@type':'School',name:e.school,alternateName:short},
    mainEntity:{'@type':'ItemList',itemListElement:files.map((item,i)=>({...item,position:i+1}))}};
  const panels=e.subjects.map((sub,i)=>{
    const groups=answers[e.key]?.[sub];
    if(!groups)return '';
    const body=groups.map((group,j)=>{
      const cells=group.map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('\n');
      return '<h3>大問'+(j+1)+'</h3><dl>'+cells+'</dl>';
    }).join('\n');
    return '<details id="'+subjects[sub]+'"><summary>'+sub+'の解答</summary>'+body+
      '<a class="print" href="'+files[i].url+'" target="_blank" rel="noopener">'+short+' '+sub+'解答PDFを開く ↗</a></details>';
  }).join('\n');
  const content=`
<div class="hero school"><div class="wrap">
<p class="year">2027年度　${e.round}</p>
<h1>${short} <span>解答速報</span></h1>
<p>${e.school}　<wbr><time datetime="${e.date}">${date(e.date)}実施</time></p>
<img src="/kaito-sokuho/sheet.svg" width="314" height="224" alt="">
</div></div>
<div class="wrap">
<section class="keys">
<div class="bar"><h2>${short}の科目別解答<span>PDF</span></h2><small>${(e.updated||updated).replaceAll('-','.')} 更新</small></div>
<div class="pdfs">${links}</div>
<p class="note">各科目の解答PDFが別のタブで開きます。問題は掲載していません。Kokuban BASE独自の解答例で、学校の公式解答と異なる場合があります。</p>
</section>
${banner}
${panels?'<section class="check"><h2>画面で答え合わせ</h2><p>'+e.school+' '+e.round+'の解答例を、大問ごとに確認できます。</p>'+panels+'</section>':''}
`;
  const tokens={nav:'<a class="jump" href="/kaito-sokuho/">← 解答速報一覧</a>',title,desc,url:address,schema:JSON.stringify(schema)};
  fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(dest+'/index.html',(head+content+tail).replace(/@@(\w+)@@/g,(_,k)=>tokens[k]));
}

const pdfs=[];
const cards=exams.map(e=>{
  assert(/^[a-z0-9-]+$/.test(e.key));
  const links=e.subjects.map(subject=>{
    assert(subjects[subject]);
    const path='2027/'+e.key+'-'+subjects[subject]+'.pdf';
    assert(fs.readFileSync(root+'/'+path).subarray(0,5).toString()==='%PDF-');
    const label=e.school+' '+e.round+' '+subject+'解答例';
    pdfs.push({'@type':'ListItem',position:pdfs.length+1,name:label,url:url+path});
    return '<a href="/kaito-sokuho/'+path+'" aria-label="'+label+' PDFを開く" target="_blank" rel="noopener">'+subject+'解答<svg width="16" height="16" aria-hidden="true"><use href="#doc"/></svg></a>';
  }).join('\n');
  buildSchool(e,links,pdfs.slice(-e.subjects.length));
  return '<article><div><time datetime="'+e.date+'">'+date(e.date)+'</time><h3>'+e.school+'<em>'+e.round+'</em></h3><a class="key-link" href="/kaito-sokuho/2027/'+e.key+'/">'+(e.short||e.school)+'の解答速報を見る →</a></div><div class="pdfs">'+links+'</div></article>';
}).join('\n');
const title='2027年度 中学入試 解答速報｜関西の入試日程・学校別解答PDF｜Kokuban BASE';
const desc='2027年度の中学受験に向けた入試日程と解答速報。'+exams.slice(0,3).map(e=>e.school+'（'+e.round+'）').join('、')+'などの解答例を科目別PDFで掲載。関西2府4県の掲載予定校も検索できます。';
const schema={'@context':'https://schema.org','@type':'CollectionPage',inLanguage:'ja',name:title,description:desc,url,dateModified:updated,mainEntity:{'@type':'ItemList',itemListElement:pdfs}};
let html=template;
const tokens={banner,nav:'<a class="jump" href="#schedule">掲載予定校 ↓</a>',title,desc,url,schema:JSON.stringify(schema),cards,schedule,updated:updated.replaceAll('-','.'),schools:new Set(exams.map(e=>e.school)).size,count:pdfs.length};
html=html.replace(/@@(\w+)@@/g,(_,key)=>{assert(key in tokens);return tokens[key]});
fs.writeFileSync(root+'/index.html',html);
console.log('PDFs',pdfs.length,'Planned',Array.from(regions.values()).flat().length);
