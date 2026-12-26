/* The landing page: which exercises to do on each training day, in order. Needs THREE, solver.js, library.js and team.js.
   The plan is in the shared database (plan/days) if there is one, otherwise in this browser. */
{
const $=i=>document.getElementById(i),{esc,load,byName,finds,summary,thumb,readPlan,cleanPlan,PLAN}=Library;
const DAYS=[['tue','Tuesday'],['thu','Thursday']];
let items=new Map(),plan=cleanPlan(),editing=false,day=null,db=null;
const say=s=>$('msg').textContent=s,note=()=>Team.on?Team.note():editing?'The days are saved in this browser only.':'';
async function change(f){if(!db)plan=readPlan();f();render();
  try{if(db)await db.doc('plan/days').set(plan);else localStorage.setItem(PLAN,JSON.stringify(plan));say(note())}
  catch(e){say(db?'That didn’t save. You may only have access to watch.':'This browser doesn’t allow saving, so the change is lost when you close the page.')}}

function row(d,id,i,all){const o=items.get(id),name=o?esc(o.ex.name):'Deleted exercise',k=`data-d="${d}" data-id="${esc(id)}"`;
  const body=`<span class="num">${i+1}</span>${o?thumb(o.ex):''}<span class="what"><b>${name}</b><em>${o?summary(o.ex):'It is no longer saved here.'}</em></span>`;
  return`<li>${o?`<a class="ex" href="exercises.html#${encodeURIComponent(id)}">${body}</a>`:`<div class="ex">${body}</div>`}`+
    (editing?`<div class="edit"><button data-do="up" ${k} aria-label="Move ${name} up"${i?'':' disabled'}>↑</button><button data-do="down" ${k} aria-label="Move ${name} down"${i<all.length-1?'':' disabled'}>↓</button><button data-do="remove" ${k} aria-label="Remove ${name}">Remove</button></div>`:'')+'</li>'}
const login=()=>{$('login').hidden=!Team.on;$('login').textContent=Team.loginText()};
function render(){
  if(!Team.editor)editing=false;$('edit').hidden=!Team.editor;login();
  $('edit').textContent=editing?'Done':'Edit days';$('edit').setAttribute('aria-pressed',editing);
  $('days').innerHTML=DAYS.map(([d,name])=>`<section aria-labelledby="${d}"><h2 id="${d}">${name}</h2>${plan[d].length?`<ol>${plan[d].map((id,i,a)=>row(d,id,i,a)).join('')}</ol>`:'<p class="none">No exercises yet.</p>'}${Team.editor&&(editing||!plan[d].length)?`<button data-do="add" data-d="${d}" aria-label="Add exercises to ${name}">Add exercises</button>`:''}</section>`).join('');
  if(day)cards()}
function cards(){const hit=byName(items).filter(([,o])=>finds(o.ex,$('find').value));
  $('cards').innerHTML=hit.map(([id,o])=>{const at=plan[day].indexOf(id);return`<button data-id="${esc(id)}" aria-pressed="${at>=0}">${thumb(o.ex)}<b>${esc(o.ex.name)}</b><em>${at>=0?`Added as number ${at+1}`:summary(o.ex)}</em></button>`}).join('')||`<p>${items.size?'No exercise matches that search.':'There are no saved exercises to add yet.'}</p>`}

$('edit').onclick=()=>{editing=!editing;say(note());render()};$('login').onclick=()=>Team.login();
$('days').onclick=e=>{const b=e.target.closest('[data-do]');if(!b)return;const{do:what,d,id}=b.dataset;
  if(what==='add'){day=d;$('find').value='';$('pickTitle').textContent='Add to '+DAYS.find(x=>x[0]===d)[1];cards();$('pick').showModal();return}
  change(()=>{const l=plan[d],i=l.indexOf(id);if(i<0)return;l.splice(i,1);if(what!=='remove')l.splice(Math.max(0,i+(what==='up'?-1:1)),0,id)});
  const same=[...$('days').querySelectorAll(`[data-d=${d}]`)].filter(x=>x.dataset.id===id);(same.find(x=>x.dataset.do===what&&!x.disabled)||same.find(x=>!x.disabled)||$('days').querySelector(`[data-do=add][data-d=${d}]`))?.focus()};
$('cards').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;const id=b.dataset.id;
  change(()=>{const l=plan[day],i=l.indexOf(id);i<0?l.push(id):l.splice(i,1)});[...$('cards').children].find(x=>x.dataset.id===id)?.focus()};
$('find').oninput=cards;$('done').onclick=()=>$('pick').close();
$('pick').onclick=e=>{if(e.target===$('pick'))$('pick').close()};$('pick').onclose=()=>{day=null;render()};

if(Team.on){
  const gone=()=>say('The training days can’t be reached. Reload the page to try again.');let got=0;
  const arrived=n=>{got|=n;if(got<3)return;say(note());render();Team.offer($('offer'),items)};
  Team.watch(msg=>{if(got<3){login();if(msg)say(msg);return}say(msg||note());if(!Team.editor&&$('pick').open)$('pick').close();render();Team.offer($('offer'),items)});
  Team.open().then(x=>{db=x;
    db.collection('exercises').onSnapshot(s=>{if(s.metadata.fromCache&&!s.docs.length)return;items=new Map(s.docs.map(d=>[d.id,Library.parse(d.data())]).filter(([,o])=>o));arrived(1)},gone);
    db.doc('plan/days').onSnapshot(s=>{if(s.metadata.fromCache&&!s.exists)return;plan=cleanPlan(s.data());arrived(2)},gone)}).catch(gone);
}else{
  const start=async()=>{items=await load();plan=readPlan();say(note());render()};
  /* Coming back with the browser's back button, or a change in another tab. */
  addEventListener('pageshow',e=>{if(e.persisted)start()});addEventListener('storage',e=>{if(!e.key||e.key===PLAN||e.key===Library.KEY)start()});
  start()}
}
