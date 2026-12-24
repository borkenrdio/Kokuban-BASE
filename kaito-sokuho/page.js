function initSearch(){
const q = document.querySelector('input[type=search]');
if(!q)return;
const clear = document.querySelector('.search button');
const answers = document.querySelector('#answers');
const groups = [...document.querySelectorAll('.pref details')];
const schools = [...document.querySelectorAll('#answers .answer-row')];
const promo = document.querySelector('#answers .board-promo');
const toggle = document.querySelector('[aria-controls="school-search"]');
if(toggle){
  toggle.hidden=false;
  toggle.addEventListener('click',()=>{
    const open=toggle.getAttribute('aria-expanded')!=='true';
    q.closest('.search').hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'検索を閉じる':'学校名で検索';
    if(open)q.focus();
    else if(q.value){q.value='';filter()}
  });
}
for(const badge of document.querySelectorAll('[data-new-until]')){
  badge.hidden=Date.now()>=Date.parse(badge.dataset.newUntil);
}
const normalize = s=>s.normalize('NFKC').replace(/\s+/g,'').replace(/中学校$/,'').toLowerCase();
function filter(){
  const raw=normalize(q.value).replace(/2027年度?|解答速報|回答速報|回答|解答|答え|こたえ|pdf|速報/g,'').replace(/^海陽学園/,'海陽').replace(/^かいよう/,'海陽').replace(/^おかやま/,'岡山');
  const sub=raw.match(/算数|国語|理科|社会/)?.[0];
  const term=normalize(sub?raw.replace(sub,''):raw);
  const matches=name=>normalize(name).includes(term)||normalize(name).replace(/学[園院]中/g,'中').includes(term);
  const upcoming=document.querySelector('.upcoming');
  if(upcoming)upcoming.hidden=!!(term||sub);
  clear.hidden=!q.value;
  let count=0;
  let published=0;
  for(const school of schools){
    const match=matches(school.querySelector('.key-link').textContent+school.querySelector('.round').textContent);
    for(const a of school.querySelectorAll('.pdfs a'))a.hidden=!!sub&&!a.textContent.includes(sub);
    school.hidden=!match||!school.querySelector('.pdfs a:not([hidden])');
    if(!school.hidden)published++;
  }
  answers.hidden=!published;
  if(promo)promo.hidden=!!(term||sub);
  document.querySelector('#latest').textContent=term||sub?'学校検索の結果':'最新の解答速報';
  for(const group of groups){
    let n=0;
    for(const li of group.querySelectorAll('li')){
      const subjectMatch=!sub||!!li.dataset.subjects?.includes(sub);
      li.hidden=!subjectMatch||!matches(li.dataset.region+li.querySelector('span').textContent+' '+(li.dataset.alias||''));
      if(!li.hidden)n++;
    }
    count+=n;
    group.hidden=!n;
    group.open=!!(term||sub) && !!n;
    group.querySelector('small').textContent=n+'校';
  }
  document.querySelector('#schedule').hidden=!count;
  document.querySelector('[role=status]').textContent=!term&&!sub?'': count+published?
    '公開済み '+published+'件　掲載予定 '+count+'校':'該当する学校がありません。学校名の一部で検索してください。';
}
q.addEventListener('input',filter);
clear.onclick=()=>{q.value='';filter();q.focus()};
document.querySelector('nav a[href="#schedule"]').addEventListener('click',()=>{
  if(q.value){q.value='';filter()}
});
filter();
}
initSearch();
const expire=()=>{document.getElementById('offer').hidden=Date.now()>=Date.parse('2027-02-01T00:00:00+09:00')};
expire();
window.addEventListener('pageshow',expire);
document.addEventListener('visibilitychange',expire);
