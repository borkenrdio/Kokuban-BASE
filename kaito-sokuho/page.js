const q = document.querySelector('input[type=search]');
const clear = document.querySelector('.search button');
const results = document.querySelector('#matches');
const groups = [...document.querySelectorAll('details')];
const schools = [...document.querySelectorAll('#answers article')];
const normalize = s=>s.normalize('NFKC').replace(/\s+/g,'').replace(/中学校$/,'').toLowerCase();
function filter(){
  const term=normalize(q.value);
  clear.hidden=!q.value;
  let count=0;
  results.replaceChildren();
  if(term)for(const school of schools){
    if(normalize(school.querySelector('h3').textContent).includes(term))results.append(school.cloneNode(true));
  }
  results.hidden=!results.children.length;
  for(const group of groups){
    let n=0;
    for(const li of group.querySelectorAll('li')){
      li.hidden=!normalize(li.dataset.region+li.querySelector('span').textContent).includes(term);
      if(!li.hidden)n++;
    }
    count+=n;
    group.hidden=!n;
    group.open=!!term && !!n;
    group.querySelector('small').textContent=n+'校';
  }
  document.querySelector('[role=status]').textContent=!term?'': count+results.children.length?
    '公開済み '+results.children.length+'件　掲載予定 '+count+'校':'該当する学校がありません。学校名の一部で検索してください。';
}
q.closest('.search').hidden=false;
q.addEventListener('input',filter);
clear.onclick=()=>{q.value='';filter();q.focus()};
filter();
const expire=()=>{document.getElementById('offer').hidden=Date.now()>=Date.parse('2027-02-01T00:00:00+09:00')};
expire();
window.addEventListener('pageshow',expire);
document.addEventListener('visibilitychange',expire);
