/* The page: playing, editing, saving. Needs THREE, solver.js, library.js, team.js and scene.js. */
{
const $=i=>document.getElementById(i);let gl;
try{gl=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true})}catch(e){$('err').hidden=false}
if(gl){
const{solve,label,clean,simplify,V,clamp}=Solver,copy=o=>JSON.parse(JSON.stringify(o)),{esc,parse,thumb}=Library;
gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.shadowMap.autoUpdate=false;
const stage=$('stage'),FIRST='across-back-shoot';
/* Shown until saved exercises arrive, or when there are none. */
const EXAMPLE={name:'Across, back and shoot',notes:'',tags:[],goalie:true,full:false,next:2,nextBy:0,cones:[],
  rows:[{x:-8.5,z:0,dx:0,dz:-1,players:[1,3,5,7]},{x:8.5,z:0,dx:0,dz:-1,players:[2,4,6]}],
  steps:[{by:1,act:'pass',to:2,text:'Player 1 passes across to Player 2'},
    {by:1,act:'run',path:[[-5,-.5],[-1,-1.7],[3,-5],[4.9,-11.5]],text:'Player 1 runs to the middle, then curves to the far side'},
    {by:2,act:'pass',to:3},{by:3,act:'pass',to:1},{by:1,act:'shoot'}]};

let ex=copy(EXAMPLE),S=solve(ex),id=FIRST,rev=null;            // the open exercise
let mode='view',t=0,speed=1,playing=!matchMedia('(prefers-reduced-motion:reduce)').matches,azim=0,last=0;
let sel=-1,who=0,tool=null,redraw=-1,dot=-1,mir=null,cone=-1,coneColor=0,together=false,draft=[],dirty=false,undo=[],redo=[],touched=false,turns=false,arrow=-1,flipped=false;
const editing=()=>mode==='edit';

/* ---------- Drawing ---------- */
function draw(){
  if(mode==='lib')return;
  const W=stage.clientWidth,H=stage.clientHeight,r=Math.min(devicePixelRatio||1,2),z=gl.getSize(new THREE.Vector2());if(!W||!H)return;
  if(z.x!==W||z.y!==H||gl.getPixelRatio()!==r){gl.setPixelRatio(r);gl.setSize(W,H)}
  Scene3D.set(t,editing()?{sel,marks:tool==='mirror'?mir.rows.flatMap(i=>ex.rows[i].players):[who],spot:tool==='cone'&&ex.cones[cone]}:null,coming(),rotating());Scene3D.aim(W/H,azim);gl.shadowMap.needsUpdate=true;gl.render(Scene3D.scene,Scene3D.cam);
  $('seek').value=t/S.END*1000;for(const u of $('steps').querySelectorAll('u'))u.style.left=t/S.END*100+'%';
  [...$('steps').children].forEach((li,i)=>{const o=S.info[i];li.classList.toggle('on',!!o&&!editing()&&t>=o.t0&&t<=o.t1)});
  $('now').textContent=hint()}
/* Players who start something, in step order: the first is whoever does the first action. */
const starters=()=>S.starters,SOON=1; // seconds
/* With "Next actions only" on: the steps to draw now. They are the next few that involve the chosen starting player,
   and whatever else in that player's part of the exercise is going on or about to start, such as a pass between two others. */
function coming(){if(!ex.next||editing()&&!playing)return null;const all=starters(),who=ex.nextBy<0?all:all.includes(ex.nextBy)?[ex.nextBy]:all.slice(0,1),show=new Set();
  for(const n of who)S.info.map((o,i)=>({o,i})).filter(({o,i})=>o&&(ex.steps[i].by===n||ex.steps[i].to===n)&&t<=o.t1+.05).slice(0,ex.next).forEach(x=>show.add(x.i));
  S.info.forEach((o,i)=>{if(o&&t>=o.t0-SOON&&t<=o.t1+.05&&who.includes(S.starts[S.groups[i]]))show.add(i)});return show}
/* Rotation arrows take the place of the action lines while they are shown. */
const rotating=()=>tool==='rotate'||turns&&(!editing()||playing)&&ex.rows.some(r=>r.to!=null);
function hint(){
  if(editing()&&!playing){
    if(tool==='pass')return`Tap the player who gets the pass from Player ${who}`;
    if(tool==='cone')return cone>=0?'Drag the cone to move it, or tap the rink to add another':'Tap the rink to place a cone';
    if(tool==='rotate')return arrow>=0?'Drag a dot or the tip, or tap the arrow to add a dot':turnsNow().length?'Tap an arrow to change its shape':'Choose where each row goes when they are done';
    if(tool==='mirror')return'Tap a player to pick or drop their row';
    if(tool)return draft.length?'Tap more points, or press Finish':`Draw Player ${who}'s run, or tap points along it`;
    if(who){const h=holdersAt();return h.length&&!h.includes(who)?`Player ${who} doesn't have a ball here, so a pass, shot or run with ball uses a new one.`:`Player ${who}. Choose what happens next.`}
    if(sel>=0)return ex.steps[sel].path?dot>=0?'Drag this dot, or remove it below':'Drag a dot, or tap the line to add one':label(ex,S,sel);
    return ex.rows.length?'Tap a player to add an action, or drag to move the row':'Add a row to get started'}
  const now=S.info.map((o,i)=>o&&o.act!=='run'&&t>=o.t0-.05&&t<=o.t1?label(ex,S,i):'').filter(Boolean);if(now.length>1)return now.join('\n');
  let k=-1;S.info.forEach((o,i)=>{if(o&&o.act!=='run'&&t>=o.t0-.05)k=i});
  if(k<0)S.info.forEach((o,i)=>{if(o&&t>=o.t0)k=i});
  if(k<0)return ex.steps.length?'Ready':'No steps yet';
  return S.info[k].act==='shoot'&&t>S.info[k].t1+.1?'Goal':label(ex,S,k)}
const holdersAt=()=>{for(let i=cursor()-1;i>=0;i--)if(S.info[i])return S.info[i].holders;return[]};
/* The step that "step before" means for step i: the previous one in its lane. */
const laneOf=i=>ex.steps[i]?.lane|0,prevOf=i=>{for(let j=i-1;j>=0;j--)if(laneOf(j)===laneOf(i)&&S.info[j])return j;return i-1};
const beforeName=i=>{const j=prevOf(i);return j===i-1?'step before':`“${esc(label(ex,S,j))}”`};
/* Can step i start together with the one before? Not if it plays the very ball that step is still moving. */
const canJoin=i=>i>0&&ex.steps[i].act!=='run'&&S.info[i]?.ball&&S.info[i].ball!==S.info[prevOf(i)]?.ball;
/* Did this step just give player n the ball they would play next? */
const held=(o,n)=>{const i=S.info.indexOf(o),s=ex.steps[i];return s.act==='pass'?s.to===n:o.act==='carry'&&s.by===n};
const cursor=()=>sel>=0?sel+1:ex.steps.length;
const cursorTime=()=>{const o=S.info[cursor()-1];return!ex.steps.length?0:redraw>=0&&S.info[redraw]?S.info[redraw].t0:sel<0||!o?S.lastT:o.t1};

/* Re-solve after any change. light = while dragging, skip the lists. */
const base=()=>redraw>=0&&S.info[redraw]?S.info[redraw].pts[0]:S.posAt(S.P[who],t);
function refresh(light){if(!tool)redraw=-1;if(tool!=='mirror')mir=null;if(tool!=='cone'||cone>=ex.cones.length)cone=-1;S=solve(ex);S.still=editing()&&!playing;Scene3D.load(S,ex);Scene3D.turns(turnsNow());if(tool!=='rotate'||ex.rows[arrow]?.to==null)arrow=-1;if(editing()&&!playing)t=cursorTime();t=Math.min(t,S.END);
  const h=arrow>=0?turnDots():editing()&&!tool&&sel>=0&&ex.steps[sel]?.path;if(!h||dot>=h.length)dot=-1;Scene3D.dots(h||[],dot);Scene3D.draft(tool&&tool!=='pass'&&draft.length?[base(),...draft.map(p=>V(...p))]:null,tool==='carry');
  if(!light)panels();draw()}

/* ---------- Buttons and lists ---------- */
const B=(a,text,o={})=>`<button data-a="${a}"${o.cls?` class="${o.cls}"`:''}${o.on!=null?` aria-pressed="${!!o.on}"`:''}${o.off?' disabled':''}>${text}</button>`;
const HOME=window.claude?'':'<a class="btn" href="index.html">Training days</a>',LOGIN=()=>Team.on?B('login',Team.loginText()):'';
function panels(){
  const lib=mode==='lib',ed=editing();
  $('player').hidden=lib;$('lib').hidden=!lib;$('title').hidden=!ed;$('h1').hidden=ed;$('tools').hidden=!ed;$('notesBox').hidden=!ed;stage.classList.toggle('edit',ed);
  $('h1').textContent=lib?'All exercises':ex.name;if($('title')!==document.activeElement)$('title').value=ex.name;if($('notesIn')!==document.activeElement)$('notesIn').value=ex.notes;
  $('notes').textContent=ed?'':ex.notes;$('notes').hidden=ed||!ex.notes;
  $('tags').innerHTML=ed?'':Library.tagList(ex);$('tags').hidden=ed||!ex.tags.length;$('tagBox').hidden=!ed;if(ed)tagEditor();
  $('acts').innerHTML=lib?HOME+B('back','Back to exercise')+LOGIN():ed?B('undo','Undo',{off:!undo.length})+B('redo','Redo',{off:!redo.length})+B('close','Close')+B('save',saving?'Saving':'Save',{cls:'main',off:saving||!dirty&&!!rev}):HOME+B('lib','All exercises')+(Team.editor?B('copy','Make a copy')+B('edit','Edit',{cls:'main'}):'')+LOGIN();$('new').hidden=!Team.editor;$('down').hidden=where!=='local'||!Object.values(Library.readLocal()).some(Boolean);
  $('play').textContent=playing?'Pause':'Play';for(const b of $('speed').children)b.setAttribute('aria-pressed',+b.dataset.v===speed);
  const ss=starters(),two=ss.length>1;$('nextOn').setAttribute('aria-pressed',!!ex.next);$('nextMore').hidden=!ex.next;$('nextN').textContent=ex.next;$('nextWord').textContent=ex.next===1?'action':'actions';
  $('nextBy').hidden=!two;$('nextBy').innerHTML=ss.map(n=>`<option value="${n}">Player ${n}</option>`).join('')+'<option value="-1">All who start</option>';$('nextBy').value=ex.nextBy<0?-1:ss.includes(ex.nextBy)?ex.nextBy:ss[0];
  if(ed){const h=holdersAt(),p=S.P[who],before=S.info[cursor()-1];if(!p||!before||held(before,who))together=false;
    $('tools').innerHTML=tool==='mirror'?mirrorPanel():tool==='rotate'?rotatePanel():tool==='cone'?conePanel():tool==='pass'?B('cancel','Cancel'):tool?B('finish','Finish',{cls:'main',off:!draft.length})+B('unpoint','Remove last point',{off:!draft.length})+B('cancel','Cancel'):
      p?`<b>Player ${who}</b>`+B('pass','Pass',{off:Object.keys(S.P).length<2})+(h.includes(who)?'':B('run','Run'))+B('carry','Run with ball')+B('shoot','Shoot')+(before&&!held(before,who)?B('together','Same time as step before',{on:together}):'')+'<hr>'+B('addp','Add player to row')+B('delp','Remove player')+B('turn','Turn row')+B('mirror','Mirror row')
      :(sel>=0&&ex.steps[sel].path?B('adddot','Add dot',{off:ex.steps[sel].path.length>=30})+B('deldot','Remove dot',{off:dot<0||ex.steps[sel].path.length<2})+'<hr>':'')+B('mirror','Mirror rows',{off:!ex.steps.length})+B('addrow','Add a row')+B('cones','Cones')+B('rotate','Player rotation',{off:!ex.rows.length})+B('goalie','Goalkeeper',{on:ex.goalie})+B('full','Whole rink',{on:ex.full})+(id&&rev?B('delete',armed==='delete'?'Tap again to delete':'Delete exercise'):'')}
  const rot=ex.rows.some(r=>r.to!=null);$('turns').hidden=!rot||ed&&!playing;$('turns').setAttribute('aria-pressed',turns);$('rotation').hidden=!rot&&!ex.rotText||tool==='rotate';$('rotText').textContent=ex.rotText||'';
  $('rotList').innerHTML=ex.rows.map((r,i)=>r.to==null?'':`<li>${dotOf(i)} goes to ${dotOf(r.to)}</li>`).join('');
  $('stepCount').textContent=`(${ex.steps.length})`;$('flip').hidden=ed||!ex.steps.length;$('flip').setAttribute('aria-pressed',flipped);
  $('steps').innerHTML=ex.steps.map((s,i)=>{const o=S.info[i],on=ed&&sel===i;
    return`<li class="${on?'sel':''}"><button data-i="${i}"${ed?` aria-pressed="${on}"`:''}><span>${esc(label(ex,S,i))}${o?.fresh?`<em>${s.with?'Same time as the step before, with its own ball':'Starts with a new ball'}</em>`:''}</span><span class="track">${o?`<i class="${o.act==='run'||o.act==='carry'?'':o.act==='shoot'?'shot':'ball'}" style="left:${o.t0/S.END*100}%;width:${(o.t1-o.t0)/S.END*100}%"></i>`:''}<u></u></span></button>`+
      (on?`<div class="more"><input type="text" id="words" maxlength="160" aria-label="Your own words for this step" placeholder="Describe this step in your own words" value="${esc(s.text||'')}">`+
        (o?.act==='run'&&i?B('with','Same time as '+beforeName(i),{on:!s.after})+B('after','After '+beforeName(i),{on:s.after}):canJoin(i)?B('with','Same time as '+beforeName(i),{on:s.with})+B('after','After '+beforeName(i),{on:s.after||!s.with&&S.info[prevOf(i)]&&o.t0>=S.info[prevOf(i)].t1}):'')+(s.path?B('again','Draw again'):'')+B('up','Move up',{off:!i})+B('down','Move down',{off:i===ex.steps.length-1})+B('delstep','Remove step')+'</div>':'')+'</li>'}).join('')||`<li><em>${ed?'Tap a player on the rink, then choose what they do.':'This exercise has no steps yet.'}</em></li>`;
  if(lib)cards()}
const say=(s='')=>{$('msg').textContent=s;$('libMsg').textContent=s};

/* ---------- Changing the exercise ---------- */
function remember(){undo.push(JSON.stringify(ex));if(undo.length>100)undo.shift();redo=[];dirty=true;touched=true}
function change(f){remember();playing=false;f();say();refresh()}
function insert(step){const at=cursor();let k=at-1;
  if(together){if(step.act!=='run')step.with=true}else for(let j=at-1;j>=0;j--)if(ex.steps[j].by===step.by||ex.steps[j].to===step.by){k=j;break} // carry on in the lane this player is in
  if(laneOf(k))step.lane=laneOf(k);together=false;change(()=>{ex.steps.splice(at,0,step);sel=at===ex.steps.length-1?-1:at;tool=null;draft=[]});}
const swap=(from,to)=>{if(!from.length)return;to.push(JSON.stringify(ex));ex=JSON.parse(from.pop());dirty=true;sel=Math.min(sel,ex.steps.length-1);if(!ex.rows.some(r=>r.players.includes(who)))who=0;tool=tool==='cone'||tool==='rotate'?tool:null;draft=[];playing=false;refresh()};
const rowOf=n=>ex.rows.find(r=>r.players.includes(n));
const free=()=>{let n=1;while(rowOf(n))n++;return n};
/* Where each dot sits along the drawn line, as an index into its points. */
const marksOn=(pts,path)=>{let from=0;return path.map((q,i)=>{if(i===path.length-1)return pts.length-1;let b=from,d=1e9;for(let k=from;k<pts.length;k++){const e=Math.hypot(pts[k].x-q[0],pts[k].z-q[1]);if(e<d-1e-6){d=e;b=k}}return from=b})};
function addDot(k){const pts=S.info[sel].pts,path=ex.steps[sel].path,i=marksOn(pts,path).filter(m=>m<k).length,p=pts[k];if(path.length>=30)return;
  change(()=>{ex.steps[sel].path.splice(Math.min(i,path.length-1),0,[p.x,p.z].map(v=>Math.round(v*20)/20));dot=Math.min(i,path.length-1)})}
function commitRun(){const act=tool,by=who,path=draft.map(p=>p.map(v=>Math.round(v*20)/20));if(!path.length)return;const k=redraw;if(k>=0)change(()=>{ex.steps[k].path=path;tool=null;draft=[]});else insert({by,act,path})}

/* ---------- Mirroring ---------- */
const KINDS=[['x','Left to right'],['z','Top to bottom'],['xz','Diagonally']];
function mirrorPlan(kind=mir.kind){const a=Solver.mirror(ex,mir.rows,kind,mir.after===true,mir.cones);return mir.after==null&&a.clash?Object.assign(Solver.mirror(ex,mir.rows,kind,true,mir.cones),{late:true}):Object.assign(a,{late:mir.after===true})}
function mirrorPanel(){const plan=mirrorPlan(),names=r=>(r.players.length>1?'Players ':'Player ')+r.players.join(', '),n=(k,w)=>`${k} ${w}${k===1?'':'s'}`;
  const pairs=Object.entries(plan.map).filter(([a,b])=>+a!==b).map(([a,b])=>`${a} to ${b}`).join(', ');
  return`<div class="mir"><b>Copy from</b><div>${ex.rows.map((r,i)=>`<button data-row="${i}" aria-pressed="${mir.rows.includes(i)}"><span class="dot" style="background:${Scene3D.rowHex(i)}"></span>${names(r)}</button>`).join('')}</div>`+
    (plan.count?`<b>Mirror</b><div>${KINDS.map(([k,l])=>`<button data-kind="${k}" aria-pressed="${mir.kind===k}">${l}<em>Player ${mirrorPlan(k).starter} starts</em></button>`).join('')}</div>
    <b>Start</b><div><button data-late="0" aria-pressed="${!plan.late}">At the same time</button><button data-late="1" aria-pressed="${plan.late}">Afterwards</button></div>${ex.cones.length?`<b>Cones</b><div><button data-cones="1" aria-pressed="${mir.cones}">Mirror cones too</button></div>`:''}
    <p>Copies ${n(plan.count,'step')}${pairs?`, with players swapped ${pairs}`:''}.${plan.replaced?` Replaces ${n(plan.replaced,'step')} the mirrored row already has.`:''}</p>`:`<p>${mir.rows.length?'These rows don’t start anything, so there is nothing to copy. Pick the row that starts.':'Pick at least one row.'}</p>`)+
    `<div>${B('domirror','Mirror steps',{cls:'main',off:!plan.count})}${B('cancel','Cancel')}</div></div>`}
$('tools').addEventListener('click',e=>{const b=e.target.closest('[data-row],[data-kind],[data-late],[data-cones]');if(!b||!mir)return;const d=b.dataset;
  if(d.cones){mir.cones=!mir.cones;refresh()}else if(d.row)toggleRow(+d.row);else{if(d.kind){mir.kind=d.kind;mir.after=null}else mir.after=d.late==='1';refresh()}});
function toggleRow(i){mir.rows=mir.rows.includes(i)?mir.rows.filter(r=>r!==i):[...mir.rows,i].sort();mir.after=null;refresh()}

/* ---------- Player rotation ---------- */
const COLOUR=['Orange','White','Green','Pink','Purple','Amber'],colourOf=i=>COLOUR[i%COLOUR.length],dotOf=i=>`<span class="dot" role="img" aria-label="${colourOf(i)}" title="${colourOf(i)}" style="background:${Scene3D.rowHex(i)}"></span>`,playersOf=i=>{const l=ex.rows[i].players;return(l.length>1?'Players ':'Player ')+l.join(', ')};
const turnsNow=()=>Solver.rotation(ex),turnOf=()=>turnsNow().find(r=>r.from===arrow),turnDots=(o=turnOf())=>[...o.way,o.end]; // the last dot is the tip
const straighten=r=>{delete r.way;delete r.end},atEnd=()=>dot===turnOf().way.length;
function rotatePanel(){const some=ex.rows.some(r=>r.to!=null);
  return`<div class="mir rot">${ex.rows.map((r,i)=>`<span class="from">${dotOf(i)} goes to</span><div role="group" aria-label="${colourOf(i)} row goes to">${ex.rows.map((_,k)=>`<button class="pickRow" data-from="${i}" data-to="${k}" aria-pressed="${r.to===k}" title="${k===i?'Back of their own row':playersOf(k)}">${dotOf(k)}</button>`).join('')}</div>`).join('')}
    <label class="rotIn">Explanation<input type="text" id="rotIn" maxlength="200" placeholder="Such as clockwise, go to the right" value="${esc(ex.rotText||'')}"></label>
    <div>${arrow>=0?B('adddot','Add dot',{off:turnOf().way.length>=20})+B('deldot','Remove dot',{off:dot<0||!ex.rows[arrow][atEnd()?'end':'way']})+B('autoway','Reset arrow',{off:!ex.rows[arrow].way&&!ex.rows[arrow].end})+'<hr>':''}${ex.rows.length===2?B('circle','Swap rows'):ex.rows.length>2?B('circle','All clockwise')+B('circleBack','All anticlockwise'):''}${B('norotate','Clear',{off:!some})}${B('cancel','Done',{cls:'main'})}</div></div>`}
$('tools').addEventListener('input',e=>{if(e.target.id==='rotIn')typed('rot',()=>{if(e.target.value.trim())ex.rotText=e.target.value;else delete ex.rotText})});
/* Pressing the chosen colour again takes the choice away. */
$('tools').addEventListener('click',e=>{const b=e.target.closest('[data-from]');if(!b)return;const r=ex.rows[+b.dataset.from],k=+b.dataset.to;change(()=>{straighten(r);if(r.to===k)delete r.to;else r.to=k});$('tools').querySelector(`[data-from="${b.dataset.from}"][data-to="${k}"]`)?.focus()});
/* Shaping an arrow: it starts at its row. The dots along it can be moved, added and removed, and the one at the tip moves where it ends. */
const snap=p=>p.map(v=>Math.round(v*20)/20);
function addTurnDot(k){const o=turnOf(),p=o.line[k];if(o.way.length>=20)return;const i=marksOn(o.line,turnDots(o)).slice(0,-1).filter(m=>m<k).length;
  change(()=>{ex.rows[arrow].way=o.way.map(snap);ex.rows[arrow].way.splice(i,0,snap([p.x,p.z]));dot=i})}
const nearLine=(line,m,d)=>{let best=-1;line.forEach((q,i)=>{const k=dist(screen(q.x,0,q.z),m);if(k<d&&i&&i<line.length-1){d=k;best=i}});return[best,d]};
function pressTurn(m){const o=arrow>=0&&turnOf();
  if(o){let h=-1,d=26;turnDots(o).forEach((q,i)=>{const k=dist(screen(q[0],0,q[1]),m);if(k<d){d=k;h=i}});if(h>=0)return Object.assign(drag,{kind:'bend',h});
    const[k]=nearLine(o.line,m,13);if(k>=0){addTurnDot(k);return Object.assign(drag,{kind:'bend',h:dot,fresh:true})}}
  let best=-1,d=18;for(const r of turnsNow()){const[k,e]=nearLine(r.line,m,d);if(k>=0){best=r.from;d=e}}
  if(best>=0){arrow=best;dot=-1;drag.kind='chosen';refresh()}}
/* Every row moves on to the next one around the rink, as seen from above. */
function circle(way){const n=ex.rows.length,mid=k=>ex.rows.reduce((a,r)=>a+r[k],0)/n,x=mid('x'),z=mid('z'),ring=ex.rows.map((r,i)=>({i,a:Math.atan2(r.z-z,r.x-x)})).sort((a,b)=>a.a-b.a);
  change(()=>ring.forEach((q,k)=>{straighten(ex.rows[q.i]);ex.rows[q.i].to=ring[(k+way+n)%n].i}))}

/* ---------- Cones ---------- */
const COLOURS=['Orange','Yellow','Green','Pink'];
function conePanel(){const c=ex.cones[cone]?.c??coneColor;return'<b>Cones</b>'+COLOURS.map((n,i)=>`<button data-cone="${i}" aria-pressed="${c===i}"><span class="dot" style="background:${Scene3D.CONES[i]}"></span>${n}</button>`).join('')+'<hr>'+B('delcone','Remove cone',{off:cone<0})+B('cancel','Done',{cls:'main'})}
$('tools').addEventListener('click',e=>{const b=e.target.closest('[data-cone]');if(!b)return;coneColor=+b.dataset.cone;if(cone>=0&&ex.cones[cone].c!==coneColor)change(()=>ex.cones[cone].c=coneColor);else refresh()});

let armed=null,armT;const arm=(k,f)=>{if(armed===k){armed=null;f()}else{armed=k;clearTimeout(armT);armT=setTimeout(()=>{armed=null;panels()},4000);panels()}};
const act={
  lib(){mode='lib';playing=false;say(storeNote());panels()},back(){mode='view';say();if(rev)history.replaceState(null,'','#'+id);refresh()},
  edit(){if(flipped)setFlip(false);$('tagIn').value='';mode='edit';playing=false;sel=-1;who=0;undo=[];redo=[];const o=items.get(id)?.ex;dirty=!!o&&(o.next!==ex.next||o.nextBy!==ex.nextBy);if(dirty)ex.nextSet=true;say();refresh()},
  copy(){ex=copy(ex);if(flipped)ex.name=(ex.name+' (mirrored)').slice(0,80);const was=flipped;flipped=false;if(!was)ex.name=(ex.name+' (copy)').slice(0,80);id=null;rev=null;act.edit();dirty=true;touched=true;say('This is a copy. The original stays as it is.');panels()},
  close(){if(dirty&&armed!=='close'){armed='close';say('You have unsaved changes. Press Close again to drop them.');return}
    armed=null;const o=items.get(id);if(o)use(id,o);else use(FIRST,items.get(FIRST)||{ex:EXAMPLE});mode='view';say();refresh()},
  undo:()=>swap(undo,redo),redo:()=>swap(redo,undo),save,
  pass(){tool='pass';refresh()},run(){tool='run';draft=[];refresh()},carry(){tool='carry';draft=[];refresh()},
  cones(){tool='cone';cone=-1;sel=-1;who=0;say();refresh()},delcone(){if(cone>=0)change(()=>{ex.cones.splice(cone,1);cone=-1})},
  rotate(){tool='rotate';sel=-1;who=0;draft=[];say();refresh()},circle:()=>circle(1),circleBack:()=>circle(-1),norotate:()=>change(()=>ex.rows.forEach(r=>{delete r.to;straighten(r)})),autoway:()=>change(()=>{straighten(ex.rows[arrow]);dot=-1}),
  mirror(){const i=ex.rows.indexOf(rowOf(who||starters()[0]));tool='mirror';mir={rows:i<0?[]:[i],kind:'x',after:null,cones:true};sel=-1;who=0;refresh()},
  domirror(){const p=mirrorPlan();change(()=>{ex=p.ex;tool=null;sel=-1;who=0});say(`Mirrored ${p.count} step${p.count===1?'':'s'}. Player ${p.starter} now does the same as Player ${p.from}.`)},
  adddot(){if(tool==='rotate'){const o=turnOf(),m=[0,...marksOn(o.line,turnDots(o))];let g=0;for(let k=1;k<m.length-1;k++)if(m[k+1]-m[k]>m[g+1]-m[g])g=k;addTurnDot(Math.round((m[g]+m[g+1])/2));return}
    const o=S.info[sel],p=ex.steps[sel].path;if(!o)return;const at=marksOn(o.pts,p),ends=[0,...at];let g=0;for(let k=1;k<at.length;k++)if(ends[k+1]-ends[k]>ends[g+1]-ends[g])g=k;addDot(Math.round((ends[g]+ends[g+1])/2))},
  deldot(){if(tool==='rotate'){const r=ex.rows[arrow],w=r?.way;if(r?.end&&dot>=0&&atEnd())change(()=>{delete r.end;dot=-1});else if(dot>=0&&w&&!atEnd())change(()=>{w.splice(dot,1);if(!w.length)delete ex.rows[arrow].way;dot=-1});return}
    if(dot<0||ex.steps[sel].path.length<2)return;change(()=>{ex.steps[sel].path.splice(dot,1);dot=-1})},
  together(){together=!together;refresh()},
  shoot:()=>insert({by:who,act:'shoot'}),finish:commitRun,
  unpoint(){draft.pop();refresh()},cancel(){tool=null;draft=[];refresh()},
  addp:()=>change(()=>rowOf(who).players.push(free())),
  delp(){const n=ex.steps.filter(s=>s.by===who||s.to===who).length,w=who;change(()=>{const r=rowOf(w);r.players=r.players.filter(p=>p!==w);ex.rows=Solver.prune(ex.rows);ex.steps=ex.steps.filter(s=>s.by!==w&&s.to!==w);who=0;sel=-1});
    say(`Removed Player ${w}`+(n?` and ${n} step${n>1?'s':''} they were part of.`:'.')+' Undo brings them back.')},
  turn:()=>change(()=>{const r=rowOf(who);[r.dx,r.dz]=[-r.dz||0,r.dx||0]}),
  addrow(){const s=[[-8.5,0],[8.5,0],[0,0],[-4,0],[4,0],[-8.5,-16.5,1],[8.5,-16.5,1]].find(([x,z])=>!ex.rows.some(r=>Math.hypot(r.x-x,r.z-z)<1.5))||[0,-6];
    change(()=>{const r={x:s[0],z:s[1],dx:0,dz:s[2]||-1,players:[]};ex.rows.push(r);for(let i=0;i<3;i++)r.players.push(free());who=r.players[0]})},
  goalie:()=>change(()=>ex.goalie=!ex.goalie),full:()=>change(()=>ex.full=!ex.full),
  with:()=>change(()=>{const s=ex.steps[sel];delete s.after;if(s.act!=='run')s.with=true}),after:()=>change(()=>{const s=ex.steps[sel];delete s.with;s.after=true}),
  again(){const s=ex.steps[sel];redraw=sel;who=s.by;tool=s.act;draft=[];refresh()},
  up:()=>change(()=>{const a=ex.steps;[a[sel-1],a[sel]]=[a[sel],a[sel-1]];sel--}),down:()=>change(()=>{const a=ex.steps;[a[sel+1],a[sel]]=[a[sel],a[sel+1]];sel++}),
  delstep:()=>change(()=>{ex.steps.splice(sel,1);sel=-1}),
  login:()=>Team.login(),saveFile:()=>Library.download(),
  delete:()=>arm('delete',remove)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;if(armed&&armed!==a)armed=null;touched=true;act[a]()});
$('steps').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b)return;const i=+b.dataset.i;touched=true;
  if(editing()){sel=sel===i?-1:i;dot=-1;who=0;tool=null;draft=[];playing=false;refresh()}else if(S.info[i]){t=S.info[i].t0+.02;draw()}});
/* Typing groups into one undo step per field visit. */
let typing=null;const typed=(key,f)=>{if(typing!==key){remember();typing=key}dirty=true;f();const s=$('acts').querySelector('[data-a=save]');if(s)s.disabled=saving;const u=$('acts').querySelector('[data-a=undo]');if(u)u.disabled=false};
$('title').oninput=e=>typed('title',()=>ex.name=e.target.value);$('notesIn').oninput=e=>typed('notes',()=>ex.notes=e.target.value);
$('steps').addEventListener('input',e=>{if(e.target.id==='words')typed('w'+sel,()=>{if(e.target.value.trim())ex.steps[sel].text=e.target.value;else delete ex.steps[sel].text;const l=$('steps').querySelector('.sel>button>span');l.firstChild.data=label(ex,S,sel)})});
document.addEventListener('focusout',()=>typing=null);
/* Tags: Enter or a comma adds what is typed. A tag that other exercises use keeps their spelling. */
function tagEditor(){const used=Library.allTags(items).map(([t])=>t),has=t=>ex.tags.some(x=>x.toLowerCase()===t.toLowerCase());
  $('tagsNow').innerHTML=ex.tags.map((t,i)=>`<button data-untag="${i}" aria-label="Remove tag ${esc(t)}">${esc(t)} <span aria-hidden="true">×</span></button>`).join('');
  const more=used.filter(t=>!has(t));$('tagsUsed').hidden=!more.length;$('tagsUsed').innerHTML='<span>Used before</span>'+more.map(t=>`<button data-addtag="${esc(t)}">${esc(t)}</button>`).join('')}
function addTags(text){const used=Library.allTags(items).map(([t])=>t),next=Solver.cleanTags([...ex.tags,...text.split(',').map(t=>t.trim()).map(t=>used.find(u=>u.toLowerCase()===t.toLowerCase())||t)]);
  $('tagIn').value='';if(next.length!==ex.tags.length)change(()=>ex.tags=next)}
$('tagIn').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();addTags(e.target.value)}};
$('tagIn').oninput=e=>{if(e.target.value.includes(','))addTags(e.target.value);else{const s=$('acts').querySelector('[data-a=save]');if(s&&e.target.value.trim())s.disabled=saving}};
$('tagAdd').onclick=()=>{addTags($('tagIn').value);$('tagIn').focus()};
$('tagBox').addEventListener('click',e=>{const b=e.target.closest('[data-untag],[data-addtag]');if(!b)return;if(b.dataset.addtag)addTags(b.dataset.addtag);else change(()=>ex.tags.splice(+b.dataset.untag,1));$('tagIn').focus({preventScroll:true})});
addEventListener('keydown',e=>{if(!editing()||/INPUT|TEXTAREA/.test(e.target.tagName)&&e.target.type!=='range')return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?act.redo():act.undo()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();act.redo()}
  else if((e.key==='Delete'||e.key==='Backspace')&&(dot>=0||cone>=0)){e.preventDefault();cone>=0?act.delcone():act.deldot()}else if(e.key==='Escape'){if(tool)act.cancel();else{who=0;sel=-1;refresh()}}else if(e.key==='Enter'&&draft.length&&e.target===document.body)commitRun()});

/* ---------- Pointer on the rink ---------- */
let drag=null;
const at=e=>{const b=stage.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
const floorAt=([x,y])=>{const p=Scene3D.floor(x/stage.clientWidth*2-1,1-y/stage.clientHeight*2);return p&&[clamp(p.x,-9.7,9.7),clamp(p.z,-19.7,19.7)]};
const screen=(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(Scene3D.cam);return[(v.x+1)/2*stage.clientWidth,(1-v.y)/2*stage.clientHeight]};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const playerAt=m=>{let best=0,d=30;for(const p of Object.values(S.P)){const w=S.posAt(p,t);for(const h of[0,.9,2.25]){const q=dist(screen(w.x,h,w.z),m);if(q<d){d=q;best=p.n}}}return best};
const dotAt=m=>{const p=sel>=0&&ex.steps[sel]?.path;if(!p)return-1;let best=-1,d=26;p.forEach((q,i)=>{const k=dist(screen(q[0],0,q[1]),m);if(k<d){d=k;best=i}});return best};
const coneAt=(m,d)=>{let best=-1;ex.cones.forEach((c,i)=>{const k=dist(screen(c.x,.1,c.z),m);if(k<d){d=k;best=i}});return best};
const lineAt=m=>{const o=sel>=0&&ex.steps[sel]?.path&&S.info[sel];if(!o)return-1;let best=-1,d=13;o.pts.forEach((q,i)=>{const k=dist(screen(q.x,0,q.z),m);if(k<d&&i){d=k;best=i}});return best};
stage.onpointerdown=e=>{if(drag||e.button)return;stage.setPointerCapture(e.pointerId);const m=at(e);drag={m,id:e.pointerId,kind:'turn',a:azim,moved:false};if(!editing())return;
  if(playing){playing=false;refresh()}
  if(tool==='rotate'){pressTurn(m);return}
  if(tool==='pass'||tool==='mirror'){drag.kind='pick';return}
  if(tool==='cone')return Object.assign(drag,{kind:'cone',c:coneAt(m,24)});
  if(tool){drag.kind='draw';drag.pts=[floorAt(m)];return}
  const h=dotAt(m);if(h>=0)return Object.assign(drag,{kind:'dot',h});
  const l=lineAt(m);if(l>=0){addDot(l);return Object.assign(drag,{kind:'dot',h:dot,fresh:true})}
  const n=playerAt(m);if(n){const seg=S.segAt(S.P[n],t),r=rowOf(n);Object.assign(drag,{kind:seg?.curve?'tap':'row',n,from:floorAt(m),x:r.x,z:r.z});return}
  const c=coneAt(m,18);if(c>=0)Object.assign(drag,{kind:'cone',c})};
stage.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;const m=at(e),d=drag;if(!d.moved&&dist(m,d.m)<6)return;
  const first=!d.moved;d.moved=true;touched=true;const f=floorAt(m);
  if(d.kind==='turn'){azim=clamp(d.a-(m[0]-d.m[0])*.006,-1.2,1.2);draw()}
  else if(d.kind==='draw'&&f){d.pts.push(f);Scene3D.draft([base(),...draft.map(p=>V(...p)),...simplify(d.pts,.2).map(p=>V(...p))],tool==='carry');draw()}
  else if(d.kind==='dot'&&f&&d.h>=0){if(first&&!d.fresh)remember();dot=d.h;ex.steps[sel].path[d.h]=f.map(v=>Math.round(v*20)/20);refresh(true)}
  else if(d.kind==='bend'&&f){if(first&&!d.fresh)remember();dot=d.h;const r=ex.rows[arrow],o=turnOf();if(d.h>=o.way.length)r.end=snap(f);else{r.way||=o.way.map(snap);r.way[d.h]=snap(f)}refresh(true)}
  else if(d.kind==='cone'&&f&&d.c>=0){if(first){remember();tool='cone';cone=d.c}const c=ex.cones[d.c];[c.x,c.z]=f.map(v=>Math.round(v*20)/20);refresh(true)}
  else if(d.kind==='row'&&f&&d.from){if(first)remember();const r=rowOf(d.n),q=v=>Math.round(v*4)/4;r.x=clamp(q(d.x+f[0]-d.from[0]),-9.5,9.5);r.z=clamp(q(d.z+f[1]-d.from[1]),-19.5,19.5);refresh(true)}};
stage.onpointerup=e=>{const d=drag;if(!d||e.pointerId!==d.id)return;drag=null;if(!editing())return;const m=d.m;
  if(d.kind==='cone'){const f=floorAt(m);
    if(d.moved)refresh();else if(d.c>=0){sel=-1;who=0;const on=tool==='cone'&&cone===d.c;tool='cone';cone=on?-1:d.c;refresh()}
    else if(f&&ex.cones.length<80)change(()=>{ex.cones.push({x:Math.round(f[0]*20)/20,z:Math.round(f[1]*20)/20,c:coneColor});cone=ex.cones.length-1});return}
  if(d.kind==='pick'){const n=playerAt(m);if(tool==='mirror'){if(n)toggleRow(ex.rows.indexOf(rowOf(n)));return}if(n&&n!==who)insert({by:who,act:'pass',to:n});else say(n?'Pick another player.':'');return}
  if(d.kind==='draw'){if(!d.pts[0])return;
    if(d.moved){const s=base();let p=simplify(d.pts.filter(Boolean));if(!draft.length&&Math.hypot(p[0][0]-s.x,p[0][1]-s.z)<2)p=p.slice(1);draft.push(...p);commitRun()}
    else{draft.push(d.pts[0]);refresh()}return}
  if(d.moved){if(d.kind!=='turn')refresh();return}
  if(d.kind==='chosen')return;
  if(d.kind==='dot'||d.kind==='bend'){if(!d.fresh){dot=dot===d.h?-1:d.h;refresh()}return}
  if(d.kind==='turn'){who=0;dot=-1;arrow=-1;refresh()}else if(d.n){who=who===d.n?0:d.n;refresh()}};
stage.onpointercancel=()=>{drag=null;refresh()};

/* ---------- Playing ---------- */
$('play').onclick=()=>{playing=!playing;touched=true;if(playing){tool=null;draft=[];if(editing()||t>=S.END-.05)t=0}refresh()};
$('seek').oninput=e=>{playing=false;touched=true;t=e.target.value/1000*S.END;$('play').textContent='Play';draw()};
$('speed').onclick=e=>{const b=e.target.closest('button');if(b){speed=+b.dataset.v;panels()}};
/* Next actions only: part of the exercise when editing, a passing choice when just watching. */
const setNext=f=>{touched=true;if(editing()){remember();f();ex.nextSet=true}else f();panels();draw()};
$('nextOn').onclick=()=>{setNext(()=>ex.next=ex.next?0:2);if(editing()&&ex.next&&!playing)say('Press Play to see it. All lines stay visible while you edit.')};
$('nextLess').onclick=()=>setNext(()=>ex.next=Math.max(1,ex.next-1));$('nextPlus').onclick=()=>setNext(()=>ex.next=Math.min(20,ex.next+1));
/* The mirrored version is made from the saved one, for watching. Editing always opens the saved one. */
function original(){const o=copy(items.get(id)?.ex||EXAMPLE);o.next=ex.next;return o}
function setFlip(on){ex=on?Solver.flip(original()):original();flipped=on}
$('flip').onclick=()=>{touched=true;setFlip(!flipped);t=0;refresh()};
$('turns').onclick=()=>{turns=!turns;panels();draw()};
$('nextBy').onchange=e=>setNext(()=>ex.nextBy=+e.target.value);
function tick(n){const d=Math.min(.1,(n-last)/1000);last=n;if(playing&&mode!=='lib'){t+=d*speed;if(t>=S.END)t=0;draw()}requestAnimationFrame(tick)}

/* ---------- Saved exercises: shared with everyone who can open the page, or this browser only ---------- */
const GONE='Saved exercises can’t be reached. Reload the page to try again.',items=new Map();let db=null,where='wait',saving=false; // where: wait | shared | local
const storeNote=()=>where==='local'?'Your changes are saved in this browser only.':where==='wait'?'Loading saved exercises':where==='gone'?GONE:Team.note();
function use(i,o){flipped=false;id=i;ex=copy(o.ex);rev=o.rev||null;sel=-1;who=0;tool=null;draft=[];dirty=false;undo=[];redo=[];t=0}
function show(i){const o=items.get(i)||(i===FIRST&&{ex:EXAMPLE});if(!o)return false;use(i,o);mode='view';playing=!matchMedia('(prefers-reduced-motion:reduce)').matches;say();history.replaceState(null,'','#'+i);refresh();return true}
function arrived(){ // the list changed
  if(mode==='lib'){say(storeNote());cards();return}
  if(editing())return;const want=location.hash.slice(1);
  if(!touched&&want&&want!==id&&items.has(want)){show(want);return}
  const o=items.get(id);if(o&&o.rev!==rev){const keep=t,was=flipped;use(id,o);if(was)setFlip(true);t=keep;refresh()}}
async function local(){for(const[i,o]of await Library.load())items.set(i,o);
  where='local';arrived();panels();fallback()}
/* The exercise the page opens with may be gone. Then show another one. */
function fallback(){const first=items.keys().next().value;if(!touched&&!items.has(id)&&first){if(mode==='lib')use(first,items.get(first));else show(first)}}
async function connect(){
  let done=false;const late=setTimeout(()=>{if(!done&&mode==='lib')say('Saved exercises are taking a while to load. Still trying.')},10000);
  if(Team.on)try{db=await Team.open()}catch(e){clearTimeout(late);done=true;where='gone';say(GONE);return}
  else try{db=await window.claude?.use?.('db')}catch(e){}
  if(!db){clearTimeout(late);done=true;return local()}
  db.collection('exercises').onSnapshot(s=>{if(!s.metadata.fromCache||s.docs.length){items.clear();for(const d of s.docs){const o=parse(d.data());if(o)items.set(d.id,o)}if(!s.metadata.fromCache){where='shared';done=true;clearTimeout(late)}arrived();if(where==='shared'&&Team.on){fallback();Team.offer($('offer'),items)}}},
    ()=>{clearTimeout(late);done=true;db=null;if(where!=='shared')where='gone';say(GONE)})}
async function save(){
  if(saving)return;if(where==='wait'||where==='gone'){say(where==='wait'?'Still connecting to saved exercises. Try again in a moment.':'Saved exercises can’t be reached, so this isn’t saved yet.');return}
  if($('tagIn').value.trim())addTags($('tagIn').value);
  ex.name=ex.name.trim()||'Untitled exercise';
  const there=items.get(id);if(there&&there.rev!==rev&&armed!=='save'){armed='save';say('Someone else changed this exercise after you opened it. Press Save again to replace their version.');return}
  armed=null;const key=id||'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),r=Math.random().toString(36).slice(2),sent=JSON.stringify(ex),d={name:ex.name,json:sent,rev:r,updated:new Date().toISOString()};
  saving=true;panels();
  try{if(where==='local')Library.writeLocal(key,d);else await db.doc('exercises/'+key).set(d);
    items.set(key,{ex:clean(JSON.parse(sent)),rev:r});id=key;rev=r;dirty=JSON.stringify(ex)!==sent;history.replaceState(null,'','#'+key);
    say(where==='local'?'Saved in this browser.':'Saved. Everyone who can open this page can see it.')}
  catch(e){say(e?.code==='permission-denied'?'You don’t have access to save. Your changes are still here, so sign in with an account that can edit and try again.':e?.code==='invalid_argument'?'You can view exercises here but not save them. Ask the owner to make you a Contributor.':e?.code==='quota_exceeded'?'Storage is full. Delete an exercise you no longer need, then save again.':'That didn’t save. Your changes are still here, so try again.')}
  saving=false;panels()}
async function remove(){const i=id;try{if(where==='local')Library.writeLocal(i,null);else await db.doc('exercises/'+i).delete();
  items.delete(i);const n=items.keys().next().value;use(n||FIRST,items.get(n)||{ex:EXAMPLE});history.replaceState(null,'','#'+id);mode='lib';refresh();say('Exercise deleted.')}catch(e){say('That couldn’t be deleted. You may only have access to watch.')}}

/* ---------- Library ---------- */
const picked=new Set();$('tagBar').onclick=e=>{if(Library.pickTag(e,picked))cards()};
function cards(){const all=Library.byName(items);if(!all.length&&where!=='wait')all.push([FIRST,{ex:EXAMPLE}]);
  const hit=all.filter(([,o])=>Library.finds(o.ex,$('find').value,picked));Library.tagBar($('tagBar'),items,picked);
  $('cards').innerHTML=hit.map(([i,o])=>`<button data-o="${esc(i)}">${thumb(o.ex)}<b>${esc(o.ex.name)}</b><em>${Library.summary(o.ex)}</em>${Library.tagList(o.ex)}</button>`).join('')||(all.length?'<p>No exercise matches that search'+(picked.size?' and those tags':'')+'.</p>':'')}
$('find').oninput=cards;$('cards').onclick=e=>{const b=e.target.closest('[data-o]');if(b){touched=true;show(b.dataset.o)}};
$('new').onclick=()=>{touched=true;ex={name:'New exercise',notes:'',tags:[],goalie:true,full:false,next:2,nextBy:0,cones:[],rows:[{x:-8.5,z:0,dx:0,dz:-1,players:[1,3,5]},{x:8.5,z:0,dx:0,dz:-1,players:[2,4,6]}],steps:[]};id=null;rev=null;act.edit();$('title').focus();$('title').select()};
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(!h||h===id&&mode!=='lib')return;if(editing()&&dirty){say('Save or close this exercise before opening another.');return}if(h==='library')act.lib();else show(h)});

/* Signing in or out changes which buttons show. */
Team.watch(msg=>{if(msg||mode!=='edit')say(msg||storeNote());panels();if(where==='shared')Team.offer($('offer'),items)});

/* ---------- Start ---------- */
const size=new ResizeObserver(()=>draw());size.observe(stage);
const hot=window.claude?.hot;hot?.snapshot?.(()=>({ex,id,rev,mode,t,speed,playing,azim,sel,who,dirty,undo:undo.slice(-20),touched}));
const start=d=>{if(d?.ex){({id,rev,mode,t,speed,playing,azim,sel,who,dirty,undo,touched}=d);ex=clean(d.ex)}
  else if(location.hash==='#library'){mode='lib';say(storeNote())}
  if(!playing&&!t&&mode==='view')t=2;refresh();connect();requestAnimationFrame(n=>{last=n;tick(n)})};
hot?.ready?hot.ready(start):start(hot?.data);
document.fonts?.load('700 78px "Familjen Grotesk"').then(()=>{Scene3D.refont();draw()}).catch(()=>{});
window.app={coming,seek(s){playing=false;t=s;panels();draw()},get state(){return{ex,S,id,rev,sel,who,tool,dirty,mode,t}},spot:n=>{const p=S.posAt(S.P[n],t);return screen(p.x,.9,p.z)},pt:(x,z)=>screen(x,0,z)};
}}
