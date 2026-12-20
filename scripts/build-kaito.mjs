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
const pdfs=[];
const cards=exams.map(e=>{
  assert(/^[a-z0-9-]+$/.test(e.key));
  const links=e.subjects.map(subject=>{
    assert(subjects[subject]);
    const path='2027/'+e.key+'-'+subjects[subject]+'.pdf';
    assert(fs.readFileSync(root+'/'+path).subarray(0,5).toString()==='%PDF-');
    const label=e.school+' '+e.round+' '+subject+'解答例';
    pdfs.push({'@type':'ListItem',position:pdfs.length+1,name:label,url:url+path});
    return '<a href="./'+path+'" aria-label="'+label+' PDFを開く" target="_blank" rel="noopener">'+subject+'解答<svg width="16" height="16" aria-hidden="true"><use href="#doc"/></svg></a>';
  }).join('\n');
  return '<article><div><time datetime="'+e.date+'">'+date(e.date)+'</time><h3>'+e.school+'<em>'+e.round+'</em></h3></div><div class="pdfs">'+links+'</div></article>';
}).join('\n');
const title='2027年度 中学入試 解答速報｜関西の入試日程・学校別解答PDF｜Kokuban BASE';
const desc='2027年度の中学受験に向けた入試日程と解答速報。'+exams.slice(0,3).map(e=>e.school+'（'+e.round+'）').join('、')+'などの解答例を科目別PDFで掲載。関西2府4県の掲載予定校も検索できます。';
const schema={'@context':'https://schema.org','@type':'CollectionPage',inLanguage:'ja',name:title,description:desc,url,dateModified:updated,mainEntity:{'@type':'ItemList',itemListElement:pdfs}};
let html=read('scripts/kaito-template.html');
const tokens={title,desc,url,schema:JSON.stringify(schema),cards,schedule,updated:updated.replaceAll('-','.'),schools:new Set(exams.map(e=>e.school)).size,count:pdfs.length};
html=html.replace(/@@(\w+)@@/g,(_,key)=>{assert(key in tokens);return tokens[key]});
fs.writeFileSync(root+'/index.html',html);
console.log('PDFs',pdfs.length,'Planned',Array.from(regions.values()).flat().length);
