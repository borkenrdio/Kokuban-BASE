function initSearch(){
const q = document.querySelector('input[type=search]');
if(!q)return;
const clear = document.querySelector('.search button');
const answers = document.querySelector('#answers');
const groups = [...document.querySelectorAll('.pref details')];
const schools = [...document.querySelectorAll('#answers .answer-row')];
const historyPanel=document.querySelector('.history');
if(historyPanel){
  const desktop=window.matchMedia('(min-width: 961px)');
  historyPanel.open=desktop.matches;
  desktop.addEventListener('change',event=>{historyPanel.open=event.matches});
}
q.closest('.search').hidden=false;
const normalize = s=>s.normalize('NFKC').replace(/\s+/g,'').replace(/中学校$/,'').toLowerCase();
function filter(){
  const raw=normalize(q.value).replace(/2027年度?|解答速報|回答速報|回答|解答|答え|こたえ|pdf|速報/g,'').replace(/^海陽学園/,'海陽').replace(/^かいよう/,'海陽').replace(/^おかやま/,'岡山');
  const sub=raw.match(/算数|国語|理科|社会/)?.[0];
  const term=normalize(sub?raw.replace(sub,''):raw);
  const matches=name=>normalize(name).includes(term)||normalize(name).replace(/学[園院]中/g,'中').includes(term);
  const searching=!!(term||sub);
  document.getElementById('kaito-sokuho').classList.toggle('searching',searching);
  const guides=document.querySelectorAll('.guide-list>div');
  for(const guide of guides)guide.hidden=!matches(guide.querySelector('a').textContent);
  document.getElementById('analysis').hidden=![...guides].some(item=>!item.hidden);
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
document.querySelectorAll('.global-nav a, .history a, .calendar + a').forEach(link=>{
  link.addEventListener('click',()=>{
    if(q.value){q.value='';filter()}
  });
});
filter();
}
initSearch();
const expire=()=>{document.getElementById('offer').hidden=Date.now()>=Date.parse('2027-02-01T00:00:00+09:00')};
expire();
window.addEventListener('pageshow',expire);
document.addEventListener('visibilitychange',expire);

// Only the schedule selector and links to individual solutions need scripting.
function initSchoolPage(){
  const dates = document.querySelector('#check .modes');
  const rounds = document.querySelectorAll('#check [data-round]');
  function showRound(day){
    for(const radio of dates.querySelectorAll('input'))radio.checked=radio.value===day;
    for(const panel of rounds)panel.hidden=panel.dataset.round!==day;
  }
  function jump(){
    const target=document.getElementById(location.hash.slice(1));
    if(!target)return;
    const round=target.closest('[data-round]');
    if(round && dates)showRound(round.dataset.round);
    const answer=target.matches('.answer-subject details');
    if(answer)target.open=true;
    if(round||answer)target.scrollIntoView();
  }
  if(dates){
    dates.hidden=false;
    showRound(dates.querySelector('input:checked').value);
    dates.addEventListener('change',event=>showRound(event.target.value));
  }
  window.addEventListener('hashchange',jump);
  jump();
}
if(document.getElementById('check'))initSchoolPage();
