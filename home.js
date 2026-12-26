/* The landing page: which exercises to do on each training day, in order. Needs THREE, solver.js and library.js.
   The plan is kept in this browser as {tue:[exercise ids], thu:[exercise ids]}. */
{
const $=i=>document.getElementById(i),{esc,load,byName,finds,summary,thumb}=Library;
const KEY='floorball-plan',DAYS=[['tue','Tuesday'],['thu','Thursday']];
let items=new Map(),plan={},editing=false,day=null;
const read=()=>{let p={};try{p=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
  plan=Object.fromEntries(DAYS.map(([d])=>[d,(Array.isArray(p[d])?p[d]:[]).filter((x,i,a)=>typeof x==='string'&&a.indexOf(x)===i)]))};
const say=s=>$('msg').textContent=s;
function change(f){read();f();try{localStorage.setItem(KEY,JSON.stringify(plan));say(editing?'The days are saved in this browser only.':'')}catch(e){say('This browser doesn’t allow saving, so the change is lost when you close the page.')}render()}

function row(d,id,i,all){const o=items.get(id),name=o?esc(o.ex.name):'Deleted exercise',k=`data-d="${d}" data-id="${esc(id)}"`;
  const body=`<span class="num">${i+1}</span>${o?thumb(o.ex):''}<span class="what"><b>${name}</b><em>${o?summary(o.ex):'It is no longer saved here.'}</em></span>`;
  return`<li>${o?`<a class="ex" href="exercises.html#${encodeURIComponent(id)}">${body}</a>`:`<div class="ex">${body}</div>`}`+
    (editing?`<div class="edit"><button data-do="up" ${k} aria-label="Move ${name} up"${i?'':' disabled'}>↑</button><button data-do="down" ${k} aria-label="Move ${name} down"${i<all.length-1?'':' disabled'}>↓</button><button data-do="remove" ${k} aria-label="Remove ${name}">Remove</button></div>`:'')+'</li>'}
function render(){
  $('edit').textContent=editing?'Done':'Edit days';$('edit').setAttribute('aria-pressed',editing);
  $('days').innerHTML=DAYS.map(([d,name])=>`<section aria-labelledby="${d}"><h2 id="${d}">${name}</h2>${plan[d].length?`<ol>${plan[d].map((id,i,a)=>row(d,id,i,a)).join('')}</ol>`:'<p class="none">No exercises yet.</p>'}${editing||!plan[d].length?`<button data-do="add" data-d="${d}" aria-label="Add exercises to ${name}">Add exercises</button>`:''}</section>`).join('');
  if(day)cards()}
function cards(){const hit=byName(items).filter(([,o])=>finds(o.ex,$('find').value));
  $('cards').innerHTML=hit.map(([id,o])=>{const at=plan[day].indexOf(id);return`<button data-id="${esc(id)}" aria-pressed="${at>=0}">${thumb(o.ex)}<b>${esc(o.ex.name)}</b><em>${at>=0?`Added as number ${at+1}`:summary(o.ex)}</em></button>`}).join('')||`<p>${items.size?'No exercise matches that search.':'There are no saved exercises to add yet.'}</p>`}

$('edit').onclick=()=>{editing=!editing;say(editing?'The days are saved in this browser only.':'');render()};
$('days').onclick=e=>{const b=e.target.closest('[data-do]');if(!b)return;const{do:what,d,id}=b.dataset;
  if(what==='add'){day=d;$('find').value='';$('pickTitle').textContent='Add to '+DAYS.find(x=>x[0]===d)[1];cards();$('pick').showModal();return}
  change(()=>{const l=plan[d],i=l.indexOf(id);if(i<0)return;l.splice(i,1);if(what!=='remove')l.splice(Math.max(0,i+(what==='up'?-1:1)),0,id)});
  const same=[...$('days').querySelectorAll(`[data-d=${d}]`)].filter(x=>x.dataset.id===id);(same.find(x=>x.dataset.do===what&&!x.disabled)||same.find(x=>!x.disabled)||$('days').querySelector(`[data-do=add][data-d=${d}]`))?.focus()};
$('cards').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;const id=b.dataset.id;
  change(()=>{const l=plan[day],i=l.indexOf(id);i<0?l.push(id):l.splice(i,1)});[...$('cards').children].find(x=>x.dataset.id===id)?.focus()};
$('find').oninput=cards;$('done').onclick=()=>$('pick').close();
$('pick').onclick=e=>{if(e.target===$('pick'))$('pick').close()};$('pick').onclose=()=>{day=null;render()};

const start=async()=>{items=await load();read();if(!editing)say('');render()};
/* Coming back with the browser's back button, or a change in another tab. */
addEventListener('pageshow',e=>{if(e.persisted)start()});addEventListener('storage',e=>{if(!e.key||e.key===KEY||e.key===Library.KEY)start()});
start();
}
