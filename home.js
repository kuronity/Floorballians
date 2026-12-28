/* The landing page: which exercises to do on each training day, in order. Needs THREE, solver.js, library.js, team.js, week.js and matches.js.
   Each week has its own plan, in the shared database (plan/2026-W53) if there is one, otherwise in this browser. */
{
const $=i=>document.getElementById(i),{esc,load,byName,finds,summary,thumb,readPlan,cleanPlan,packPlan,planDoc,planKey,PLAN}=Library;
const DAYS=[['tue','Tuesday',1],['thu','Thursday',3]]; // the last one counts days from Monday
let items=new Map(),plan=null,editing=false,day=null,db=null,week=null,drag=null,moved=false;const picked=new Set(); // plan is null until the week has loaded
const say=s=>$('msg').textContent=s,note=()=>Team.on?Team.note():editing?'The days are saved in this browser only.':'';
async function change(f){const w=week;if(!plan)return;if(!db)plan=readPlan(w);f();render();
  try{if(db)await db.doc('plan/'+planDoc(w)).set(packPlan(plan));else localStorage.setItem(planKey(w),JSON.stringify(packPlan(plan)));if(w===week)say(note())}
  catch(e){say(db?'That didn’t save. You may only have access to watch.':'This browser doesn’t allow saving, so the change is lost when you close the page.')}}

function row(d,id,i,all){const o=items.get(id),name=o?esc(o.ex.name):'Deleted exercise',k=`data-d="${d}" data-id="${esc(id)}"`;
  const body=`<span class="num">${i+1}</span>${o?thumb(o.ex):''}<span class="what"><b>${name}</b><em>${o?summary(o.ex):'It is no longer saved here.'}</em></span>`;
  return`<li data-row="${esc(id)}">${o?`<a class="ex" href="exercises.html#${encodeURIComponent(id)}">${body}</a>`:`<div class="ex">${body}</div>`}`+
    (editing?`<div class="edit"><span class="grip" title="Drag to change the order" aria-hidden="true">⠿</span><button data-do="up" ${k} aria-label="Move ${name} up"${i?'':' disabled'}>↑</button><button data-do="down" ${k} aria-label="Move ${name} down"${i<all.length-1?'':' disabled'}>↓</button><button data-do="remove" ${k} aria-label="Remove ${name}">Remove</button></div>`:'')+'</li>'}
const login=()=>{$('login').hidden=!Team.on;$('login').textContent=Team.loginText()};
/* The week at a glance: which one it is, its dates, and how much is planned for the training days. */
function calendar(){const days=Week.days(week),now=current(),today=Week.today(),b=(k,w,text)=>`<button data-k="${k}" data-week="${w}"${k==='now'&&w===week?' disabled':''}>${text}</button>`;
  $('week').hidden=false;$('week').innerHTML=`<div class="bar"><div class="which"><h2>Week ${Week.number(week)}</h2><em>${Week.date(days[0])} to ${Week.date(days[6])}, ${Week.year(week)}</em></div>${b('prev',Week.move(week,-1),'Previous week')}${b('now',now,'This week')}${b('next',Week.move(week,1),'Next week')}</div>
    <ol class="cal">${days.map((t,i)=>{const d=DAYS.find(x=>x[2]===i),n=d&&plan?plan[d[0]].length:0,off=d&&plan?.off.includes(d[0]);return`<li class="${d?'train':''}${off?' off':''}${t===today?' today':''}"${t===today?' aria-current="date"':''}><span>${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</span><b>${Week.date(t)}</b>${t===today?'<i>Today</i>':''}${off?'<i class="n">Cancelled</i>':d?`<i class="n">${n?n+(n===1?' exercise':' exercises'):plan?'Not planned':''}</i>`:''}${Matches.on(t).map(m=>`<i class="m">Match<span> div ${m.division}${m.time?', '+esc(m.time):''}</span></i>`).join('')}</li>`}).join('')}</ol>`}
const title=d=>{const[,name,i]=DAYS.find(x=>x[0]===d);return name+' '+Week.date(Week.days(week)[i])};
function render(){
  if(drag?.on)return; // a change from someone else waits until the drop
  calendar();if(!Team.editor)editing=false;$('edit').hidden=!Team.editor||!plan;login();Matches.render(editing);if(!plan||!Matches.ready()){ // all at once, so that nothing moves under the pointer
    $('days').innerHTML='';return}
  $('edit').textContent=editing?'Done':'Edit days';$('edit').setAttribute('aria-pressed',editing);
  $('days').innerHTML=DAYS.map(([d])=>{const off=plan.off.includes(d);return`<section aria-labelledby="${d}"${off?' class="off"':''}><h2 id="${d}">${title(d)}${off?' <strong>Cancelled</strong>':''}</h2>${editing?`<label class="cancel"><input type="checkbox" data-off="${d}"${off?' checked':''}>Cancel this day</label>`:''}<div class="list">${plan[d].length?`<ol data-list="${d}">${plan[d].map((id,i,a)=>row(d,id,i,a)).join('')}</ol>`:'<p class="none">No exercises yet.</p>'}${off?'<svg class="cross" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M2 2L98 98M98 2L2 98"/></svg>':''}</div>${Team.editor&&(editing||!plan[d].length&&!off)?`<button data-do="add" data-d="${d}" aria-label="Add exercises to ${title(d)}">Add exercises</button>`:''}</section>`}).join('')+(Team.editor&&DAYS.every(([d])=>!plan[d].length)?`<p class="copy"><button data-do="copy">Copy from week ${Week.number(Week.move(week,-1))}</button></p>`:'');
  if(day)cards()}
function cards(){const hit=byName(items).filter(([,o])=>finds(o.ex,$('find').value,picked));Library.tagBar($('tagBar'),items,picked);
  $('cards').innerHTML=hit.map(([id,o])=>{const at=plan[day].indexOf(id);return`<button data-id="${esc(id)}" aria-pressed="${at>=0}">${thumb(o.ex)}<b>${esc(o.ex.name)}</b><em>${at>=0?`Added as number ${at+1}`:summary(o.ex)}</em>${Library.tagList(o.ex)}</button>`}).join('')||`<p>${items.size?'No exercise matches that search'+(picked.size?' and those tags':'')+'.':'There are no saved exercises to add yet.'}</p>`}

$('edit').onclick=()=>{editing=!editing;say(note());render()};$('login').onclick=()=>Team.login();
/* Start an empty week from the one before it. */
async function copyLast(){const w=week,from=Week.move(w,-1);let p;try{p=db?cleanPlan((await db.doc('plan/'+planDoc(from)).get()).data()):readPlan(from)}catch(e){say(`Week ${Week.number(from)} can’t be reached. Try again in a moment.`);return}
  if(w!==week)return;if(DAYS.every(([d])=>!p[d].length)){say(`Week ${Week.number(from)} has no exercises to copy.`);return}change(()=>{plan={...p,off:plan.off}})}
$('days').onclick=e=>{const b=e.target.closest('[data-do]');if(!b)return;const{do:what,d,id}=b.dataset;
  if(what==='copy')return copyLast();
  if(what==='add'){day=d;$('find').value='';picked.clear();$('pickTitle').textContent='Add to '+title(d);cards();$('pick').showModal();return}
  change(()=>{const l=plan[d],i=l.indexOf(id);if(i<0)return;l.splice(i,1);if(what!=='remove')l.splice(Math.max(0,i+(what==='up'?-1:1)),0,id)});
  const same=[...$('days').querySelectorAll(`[data-d=${d}]`)].filter(x=>x.dataset.id===id);(same.find(x=>x.dataset.do===what&&!x.disabled)||same.find(x=>!x.disabled)||$('days').querySelector(`[data-do=add][data-d=${d}]`))?.focus()};
$('days').addEventListener('change',e=>{const d=e.target.dataset.off;if(!d)return;const on=e.target.checked;change(()=>{plan.off=plan.off.filter(x=>x!==d);if(on)plan.off.push(d)});$('days').querySelector(`[data-off=${d}]`)?.focus()});

/* ---------- Dragging exercises into another order ---------- */
/* A mouse can take hold anywhere on an exercise. A finger uses the grip, so that swiping still scrolls the page. */
$('days').addEventListener('pointerdown',e=>{moved=false;const li=e.target.closest('[data-row]');if(!editing||!li||drag||e.button||e.target.closest('button')||e.pointerType!=='mouse'&&!e.target.closest('.grip'))return;
  drag={li,id:li.dataset.row,d:li.parentNode.dataset.list,p:e.pointerId,from:e.clientY+scrollY,y:e.clientY,week}});
function lift(){const{li}=drag,rows=[...li.parentNode.children],mid=x=>{const b=x.getBoundingClientRect();return b.top+b.height/2+scrollY};
  Object.assign(drag,{on:true,others:rows.filter(x=>x!==li).map(x=>({x,mid:mid(x)})),was:rows.indexOf(li),mid:mid(li),h:li.offsetHeight});drag.to=drag.was;li.classList.add('lifted');li.parentNode.classList.add('sorting');li.setPointerCapture(drag.p);requestAnimationFrame(follows)}
function follows(){if(!drag?.on)return;const{y,li,others,was,h}=drag,edge=80,step=y<edge?y-edge:y>innerHeight-edge?y-innerHeight+edge:0;if(step)scrollBy(0,step/6);
  const dy=y+scrollY-drag.from,at=drag.mid+dy;li.style.transform=`translateY(${dy}px)`;drag.to=others.filter(o=>o.mid+(others.indexOf(o)<was?h/2:-h/2)*.5<at).length;
  others.forEach((o,i)=>o.x.style.transform=i<was&&i>=drag.to?`translateY(${h}px)`:i>=was&&i<drag.to?`translateY(${-h}px)`:'');requestAnimationFrame(follows)}
addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.p)return;drag.y=e.clientY;if(!drag.on&&Math.abs(e.clientY+scrollY-drag.from)>6)lift()});
function drop(keep){if(!drag)return;const g=drag;drag=null;if(!g.on)return;moved=true;const next=g.others[g.to]?.x.dataset.row;
  if(keep&&g.to!==g.was&&g.week===week)change(()=>{const l=plan[g.d],i=l.indexOf(g.id);if(i<0)return;l.splice(i,1);const k=l.indexOf(next);l.splice(k<0?l.length:k,0,g.id)});else if(plan)render()}
addEventListener('pointerup',e=>{if(e.pointerId===drag?.p){if(drag.on)follows();drop(true)}});addEventListener('pointercancel',e=>{if(e.pointerId===drag?.p)drop(false)});
addEventListener('keydown',e=>{if(e.key==='Escape')drop(false)});
$('days').addEventListener('dragstart',e=>{if(editing)e.preventDefault()}); // the browser's own link dragging
$('days').addEventListener('click',e=>{if(moved){e.preventDefault();e.stopPropagation();moved=false}},true); // letting go is not a click
$('cards').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;const id=b.dataset.id;
  change(()=>{const l=plan[day],i=l.indexOf(id);i<0?l.push(id):l.splice(i,1)});[...$('cards').children].find(x=>x.dataset.id===id)?.focus()};
$('find').oninput=cards;$('tagBar').onclick=e=>{if(Library.pickTag(e,picked))cards()};$('done').onclick=()=>$('pick').close();
$('pick').onclick=e=>{if(e.target===$('pick'))$('pick').close()};$('pick').onclose=()=>{day=null;if(plan)render()};

/* ---------- The selected week ---------- */
/* It is in the address when it isn't the current one, so the back button returns to it and a link can point to it. */
const current=()=>Week.of(Week.today()),asked=()=>{const w=new URLSearchParams(location.search).get('week');return w&&Week.days(w)?w:current()};
function go(w,push){drop(false);if($('pick').open)$('pick').close();week=w;if(push)history.pushState(null,'',w===current()?location.pathname:'?week='+w);follow()}
$('week').onclick=e=>{const b=e.target.closest('[data-week]');if(!b)return;const k=b.dataset.k;go(b.dataset.week,true);($('week').querySelector(`[data-k=${k}]:not(:disabled)`)||$('week').querySelector('[data-k=next]')).focus()};
addEventListener('popstate',()=>go(asked()));
/* A page left open overnight moves on to the new week. */
let seen=Week.today();document.addEventListener('visibilitychange',()=>{const t=Week.today();if(document.hidden||t===seen)return;seen=t;if(asked()!==week)go(asked());else render()});

let follow,stop=null;week=asked();
if(Team.on){
  const gone=()=>say('The training days can’t be reached. Reload the page to try again.');let got=false,asking=false;
  const arrived=()=>{if(!got||!plan||!Matches.ready())return;say(note());render();Team.offer($('offer'),items);if(Team.editor!==asking){asking=Team.editor;Matches.offer($('offerMatches'))}};
  Team.watch(msg=>{if(!Team.editor&&$('pick').open)$('pick').close();if(got&&plan)arrived();else login();if(msg)say(msg)});
  follow=()=>{stop?.();stop=null;plan=null;Matches.follow(week);render();if(!db)return;say('Loading week '+Week.number(week));
    stop=db.doc('plan/'+planDoc(week)).onSnapshot({includeMetadataChanges:true},s=>{if(s.metadata.fromCache&&!s.exists)return; // an empty week counts only once the server says so
      plan=cleanPlan(s.data());arrived()},
      e=>e.code==='permission-denied'?say('This week can’t be opened, because the database’s access rules don’t include it.'):gone())};
  Team.open().then(x=>{db=x;Matches.connect(x,arrived,go);db.collection('exercises').onSnapshot(s=>{if(s.metadata.fromCache&&!s.docs.length)return;items=new Map(s.docs.map(d=>[d.id,Library.parse(d.data())]).filter(([,o])=>o));got=true;arrived()},gone);follow()}).catch(gone);
}else{
  follow=()=>{plan=readPlan(week);say(note());render()};
  const start=async()=>{items=await load();follow()};
  /* Coming back with the browser's back button, or a change in another tab. */
  addEventListener('pageshow',e=>{if(e.persisted)start()});addEventListener('storage',e=>{if(!e.key||e.key.startsWith(PLAN)||e.key===Library.KEY)start()});
  start()}
}
