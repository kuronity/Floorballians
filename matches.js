/* Matches for the selected week on the landing page. Needs library.js, team.js and week.js.
   Each match is a document in the shared database: matches/<id> = {division, date:'2026-12-29', time:'19:30', opponent, home, place}. */
{
const $=i=>document.getElementById(i),{esc}=Library,DIVISIONS=[['5','Division 5','https://stats.innebandy.se/sasong/44/serie/44631/spelprogram'],['6','Division 6','https://stats.innebandy.se/sasong/44/serie/44632/serietabell']];
const iso=t=>new Date(t).toISOString().slice(0,10),stamp=d=>Date.parse(d+'T00:00:00Z'),NAMES=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const clean=(id,d)=>{const s=(k,n)=>typeof d[k]==='string'?d[k].slice(0,n):'';return/^\d{4}-\d\d-\d\d$/.test(d.date)&&!isNaN(stamp(d.date))?{id,division:DIVISIONS.some(x=>x[0]===d.division)?d.division:'5',date:d.date,time:s('time',5),opponent:s('opponent',80),home:d.home!==false,place:s('place',120)}:null};
const division=m=>DIVISIONS.find(x=>x[0]===m.division)[1];
let db=null,week=null,stop=null,list=null,problem='',editing=false,changed=()=>{},go=()=>{},open=null,armed=null;
const Matches=window.Matches={
  connect(x,onchange,goTo){db=x;changed=onchange;go=goTo},
  follow(w){week=w;stop?.();stop=null;list=null;problem='';if(!db)return;const d=Week.days(w);
    stop=db.collection('matches').where('date','>=',iso(d[0])).where('date','<=',iso(d[6])).onSnapshot({includeMetadataChanges:true},s=>{if(s.metadata.fromCache&&!s.docs.length)return;
      const was=JSON.stringify(list);list=s.docs.map(x=>clean(x.id,x.data())).filter(Boolean).sort((a,b)=>(a.date+a.time+a.division).localeCompare(b.date+b.time+b.division));if(JSON.stringify(list)!==was)changed()},
      e=>{problem=e.code==='permission-denied'?'Matches can’t be opened yet, because the database’s access rules don’t include them.':'Matches can’t be reached. Reload the page to try again.';changed()})},
  ready:()=>!db||!!list||!!problem,
  on:t=>(list||[]).filter(m=>m.date===iso(t)),
  render(edit){editing=edit;const box=$('matches');box.hidden=!db||!list&&!(problem&&Team.editor);if(box.hidden)return;
    box.innerHTML=`<div class="bar"><h2>Matches</h2>${Team.editor&&list?'<button data-m="add">Add match</button>':''}</div>${problem?`<p class="none">${problem}</p>`:list.length?`<ul>${list.map(row).join('')}</ul>`:'<p class="none">No matches added for this week.</p>'}
      <p class="links">Full schedules: ${DIVISIONS.map(([,n,u])=>`<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ')}</p>`}};
const row=m=>{const t=stamp(m.date),who=esc(m.opponent),k=`data-id="${esc(m.id)}"`;
  return`<li><div class="when"><b>${NAMES[(new Date(t).getUTCDay()+6)%7]} ${Week.date(t)}</b><span>${esc(m.time)||'Time not set'}</span></div><strong class="div d${m.division}">${division(m)}</strong><div class="who"><b>${m.home?'Home':'Away'} against ${who}</b>${m.place?`<em>${esc(m.place)}</em>`:''}</div>`+
    (editing?`<div class="edit"><button data-m="edit" ${k} aria-label="Edit match against ${who}">Edit</button><button data-m="remove" ${k}>${armed===m.id?'Press again to remove':'Remove'}</button></div>`:'')+'</li>'};
$('matches').onclick=async e=>{const b=e.target.closest('[data-m]');if(!b)return;const m=list?.find(x=>x.id===b.dataset.id),what=b.dataset.m;
  if(what==='remove'&&m){if(armed!==m.id){armed=m.id;Matches.render(editing);$('matches').querySelector(`[data-m=remove][data-id="${CSS.escape(m.id)}"]`)?.focus();return}
    armed=null;try{await db.doc('matches/'+m.id).delete()}catch(x){problem='';Matches.render(editing);$('msg').textContent='That match couldn’t be removed. You may only have access to watch.'}return}
  armed=null;open=m||null;const f=$('matchForm'),days=Week.days(week),today=Week.today();f.reset();
  f.division.value=m?.division||'5';f.date.value=m?.date||iso(days.includes(today)?today:days[5]);f.time.value=m?.time||'';f.opponent.value=m?.opponent||'';f.home.value=m&&!m.home?'away':'home';f.place.value=m?.place||'';
  $('matchTitle').textContent=m?'Edit match':'Add match';$('matchMsg').textContent='';$('match').showModal();f.opponent.focus()};
$('matchCancel').onclick=()=>$('match').close();
$('matchForm').onsubmit=async e=>{e.preventDefault();const f=e.target,save=$('matchSave'),d={division:f.division.value,date:f.date.value,time:f.time.value,opponent:f.opponent.value.trim(),home:f.home.value==='home',place:f.place.value.trim()};
  if(!d.opponent){$('matchMsg').textContent='Write who the match is against.';return}
  save.disabled=true;$('matchMsg').textContent='Saving';
  try{await(open?db.doc('matches/'+open.id):db.collection('matches').doc()).set(d);$('match').close();const w=Week.of(stamp(d.date));if(w!==week)go(w,true)}
  catch(x){$('matchMsg').textContent=x.code==='permission-denied'?'You don’t have access to save matches.':'That didn’t save. Try again.'}
  save.disabled=false};
}
