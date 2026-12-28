/* Exercise data -> timeline. No drawing here. Exposes window.Solver.

   Exercise:
     {name, notes, tags:[words], goalie, full, rotText,         rotText explains the player rotation
      rows:  [{x,z, dx,dz, players:[numbers], to,way,end}] front player stands at x,z; the queue extends along dx,dz;
                                                      to is the index of the row its players join afterwards, if set;
                                                      way:[[x,z],...] bends that arrow and end:[x,z] moves its tip, if someone has shaped it
      steps: [{by, act:'pass', to} | {by, act:'run'|'carry', path:[[x,z],...], after?} | {by, act:'shoot'}, each with optional text, with, after, lane],
      cones: [{x,z,c}]                                marker cones, c is a colour number
      next, nextBy}                                   when playing, show only that many coming actions for one starting player;
                                                      2 unless an editor chose otherwise, which nextSet:true says
   Metres. x is left/right, z runs along the rink; the main goal is at z=-16.5. A path leaves out its start,
   which is wherever the player stands by then.

   A player who acts without having a ball gets a new one. Each ball belongs to a thread, and the passes, carries and
   shots of one thread follow one another. with:true starts a step together with the step before it, in a thread of its
   own that later steps with that ball continue. after:true also waits for the step before to end.
   Steps in the same lane follow each other: "the step before" is the previous one in that lane. A mirrored copy gets
   its own lane, so two copies can alternate in the list without affecting each other's timing.
   A run happens alongside the step before it (or after it, with after:true) and is timed to meet the next pass. */
{
const V=(x,z,y=0)=>new THREE.Vector3(x,y,z),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=u=>u*u*(3-2*u);
const PASS=10.5,SHOT=20,RUN=4.6,FAST=5.8,SLOW=1.6,CARRY=4,TOUCH=.12,START=.7,GAP=1.6,REACH=.85,GOAL=16.5;
const unit=(a,b)=>{const d=b.clone().sub(a).setY(0);return d.length()<.01?V(0,-1):d.normalize()};
const curveOf=pts=>new THREE.CatmullRomCurve3(pts,false,'centripetal');
/* A path that carries on from another one: lead in along the old direction so there is no sharp corner. */
const joined=(last,pts)=>{const all=[pts[0].clone().addScaledVector(last.curve.getTangent(1),-1),...pts],c=curveOf(all),a=1/(all.length-1),out=[];for(let i=0;i<=40;i++)out.push(c.getPoint(a+(1-a)*i/40));return curveOf(out)};
const pathEnd=p=>p.segs.findLast(s=>s.curve);

function solve(ex){
  const P={},info=[],balls=[],shots=[];
  ex.rows.forEach((row,ri)=>row.players.forEach((n,i)=>{const home=V(row.x+row.dx*GAP*i,row.z+row.dz*GAP*i);P[n]={n,ri,i,row,home,pos:home.clone(),segs:[],acts:[],inv:[],tFree:0,pend:null,gone:false}}));
  let thread={clock:START},prev={t0:START-.2,t1:START,anchor:START-.2},used=false,ends=START;const lanes={},threads={};
  const goalFor=p=>V(0,ex.full&&p.pos.z>1?GOAL:-GOAL);
  const leave=(p,t)=>{if(p.gone)return;p.gone=true;
    for(const n of p.row.players){const q=P[n];if(q.gone||q.i<p.i)continue;
      const a=q.pos.clone(),b=a.clone().add(V(-p.row.dx*GAP,-p.row.dz*GAP)),t0=Math.max(t+.2,q.tFree);
      q.segs.push({t0,t1:t0+1,a,b,len:GAP});q.pos=b;q.tFree=t0+1}};
  const holds=n=>balls.filter(b=>b.holder===n);
  /* Someone holding several balls returns the one its sender wants back, else plays the one of this lane, else the latest. */
  const held=(n,s)=>{const l=holds(n),lane=s.lane|0;return l.find(b=>s.act==='pass'&&b.recv?.from===s.to&&b.lane===lane)||l.find(b=>s.act==='pass'&&b.recv?.from===s.to)||l.filter(b=>b.lane===lane).sort((a,b)=>b.got-a.got)[0]||l.sort((a,b)=>b.got-a.got)[0]};
  const take=(p,toward,s,i)=>{ // the ball p plays, a new one if they have none
    let b=held(p.n,s);const fresh=!b;
    if(fresh){b={holder:p.n,ready:0,segs:[],contact:null,recv:null,owner:p,lying:!!pathEnd(p)};balls.push(b);
      if(s.with&&i)b.thread={clock:prev.anchor};else if(s.act==='carry'&&p.pend&&!s.after)b.thread={clock:p.tFree};/* picks a ball up mid-run */else{b.thread=thread;if(used)thread.clock+=.3}}
    else if(s.with&&i)b.thread={clock:prev.anchor};
    if(s.after&&i)b.thread.clock=Math.max(b.thread.clock,prev.t1);
    thread=b.thread;b.fresh=fresh&&used;used=true;
    if(!b.contact)b.contact=p.pos.clone().addScaledVector(unit(p.pos,toward),REACH);
    b.lane=s.lane|0;b.got=i;b.start=Math.max(thread.clock,b.ready,p.tFree);return b};
  ex.steps.forEach((s,i)=>{
    const lane=s.lane|0,p=P[s.by];let act=s.act,o=null,ball=null;
    if(i){prev=lanes[lane]||{anchor:prev.anchor,t0:prev.t0,t1:ends};thread=threads[lane]||thread}
    if(act==='run'&&holds(s.by).some(b=>b.lane===lane))act='carry';
    if(act==='run'||act==='carry'){
      const pts=[p.pos.clone(),...s.path.map(q=>V(...q))].filter((q,k,a)=>!k||q.distanceTo(a[k-1])>.05);
      if(pts.length>1){const end=pts.at(-1),last=pathEnd(p);let t0;
        if(act==='run'){t0=Math.max(p.tFree,s.after?prev.t1:prev.anchor+(i?.2:0));if(last&&!s.after&&t0-last.t1<.35)t0=last.t1}
        else{ball=take(p,pts[1],s,i);t0=ball.start;if(last&&t0-last.t1<.15&&last.t1>=ball.ready-.01)t0=last.t1}
        const on=last&&t0-last.t1<.01,curve=on?joined(last,pts):curveOf(pts),len=curve.getLength();
        const seg={t0,t1:t0+len/(act==='run'?RUN:CARRY),curve,len,carry:act==='carry',on};
        leave(p,t0);p.segs.push(seg);p.pos=end.clone();p.tFree=seg.t1;
        if(act==='run')p.pend=seg;
        else{p.pend=null;ball.segs.push({t0,t1:seg.t1,a:ball.contact,p,seg});p.inv.push({ball,t:seg.t1});
          ball.contact=end.clone().addScaledVector(curve.getTangent(1).setY(0).normalize(),REACH);thread.clock=ball.ready=seg.t1;ball.recv=null}
        o={seg,pts:curve.getSpacedPoints(70)}}
    }else if(act==='pass'){
      const q=P[s.to],r=q.pend;ball=take(p,q.pos,s,i);const{contact,recv}=ball,first=!!recv,back=first&&recv.from===s.to;
      const nx=ex.steps.slice(i+1).find(x=>x.by===s.to);
      const dirIn=unit(q.pos,contact),next=!nx?dirIn:nx.act==='pass'?unit(q.pos,P[nx.to].pos):nx.act==='shoot'?unit(q.pos,goalFor(q)):nx.path?.length?unit(q.pos,V(...nx.path[0])):dirIn;
      const mix=dirIn.clone().add(next),b=q.pos.clone().addScaledVector(mix.length()<.2?dirIn:mix.normalize(),REACH);
      let t0=ball.start,t1=t0+contact.distanceTo(b)/PASS;const need=r?r.t0+r.len/FAST:q.tFree-.1;
      if(t1<need){t0+=need-t1;t1=need;
        const c=pathEnd(p); // rather than stop and wait for the runner, the ball carrier takes a little longer
        if(c?.carry&&Math.abs(c.t1-ball.start)<.01){c.t1=Math.min(t0,c.t0+c.len/SLOW);ball.segs.at(-1).t1=c.t1}}
      if(r){r.t1=clamp(t1,r.t0+r.len/FAST,r.t0+r.len/SLOW);r.recv=t1;q.tFree=r.t1;q.pend=null}
      p.tFree=Math.max(p.tFree,t0);p.pend=null;p.acts.push({t:t0});q.last=t1;p.inv.push({ball,t:t0});q.inv.push({ball,t:t1});
      ball.segs.push({t0,t1,a:contact,b});o={t0,t1,pts:[contact.clone().setY(0),b.clone().setY(0)],first,back};
      ball.contact=b;ball.ready=t1;thread.clock=t1+(r?.04:TOUCH);ball.holder=q.n;ball.recv={from:p.n};
    }else if(act==='shoot'){
      const g=goalFor(p);ball=take(p,g,s,i);const{contact}=ball,first=!!ball.recv,t0=ball.start,b=V(p.pos.x>0?-.55:.55,g.z+Math.sign(g.z)*.15,.85),t1=t0+contact.distanceTo(b)/SHOT;
      p.tFree=t0;p.pend=null;p.acts.push({t:t0,shot:true,goal:g});p.inv.push({ball,t:t0});ball.segs.push({t0,t1,a:contact,b});shots.push({ball,t0,t1,x:b.x,z:b.z});
      o={t0,t1,pts:[contact.clone().setY(0),b.clone().setY(0)],first};
      thread.clock=t1+.6;ball.holder=0}
    info.push(o&&Object.defineProperties({...o,act,fresh:!!ball?.fresh,ball,holders:balls.map(b=>b.holder).filter(Boolean)},o.seg?{t0:{get:()=>o.seg.t0,enumerable:true},t1:{get:()=>o.seg.t1,enumerable:true}}:{}));
    if(o){const x=info.at(-1);x.anchor=act==='run'&&!s.after&&x.t0<=prev.anchor+.21?prev.anchor:x.t0;prev=lanes[lane]=x;threads[lane]=thread;ends=Math.max(ends,x.t1)}});
  /* Groups: who starts what. Whoever does the first action of a lane starts a group. So does someone who brings in a
     new ball, unless they are only feeding a player who is already on the move, or are part of the group themselves. */
  const groups=[],starters=[],inGroup={},moving={},laneGroup={};
  ex.steps.forEach((s,i)=>{const o=info[i],lane=s.lane|0;if(!o){groups.push(-1);return}
    const solo=()=>{starters.push(s.by);return starters.length-1},before=laneGroup[lane];let g;
    if(before==null)g=solo();
    else if(o.ball){if(o.ball.group==null){const feeds=s.act==='pass'&&moving[s.to]!=null;
        g=feeds?moving[s.to]:inGroup[s.by]!=null&&!s.with?inGroup[s.by]:solo()}else g=o.ball.group}
    else g=inGroup[s.by]??before;
    if(o.ball)o.ball.group=g;groups.push(g);laneGroup[lane]=inGroup[s.by]=g;if(s.to)inGroup[s.to]=g;if(s.act!=='pass')moving[s.by]=g});
  const all=Object.values(P),lastT=Math.max(START,...info.filter(Boolean).map(s=>s.t1));
  for(const p of all){const s=p.segs.at(-1);if(s&&s.curve&&!holds(p.n).length&&Math.max(p.last||0,...p.acts.map(a=>a.t))<=s.t1+.3)s.glide=true}
  /* Speed along each path: carried over where one path follows another, otherwise easing in and out. */
  for(const p of all){const paths=p.segs.filter(s=>s.curve),mean=s=>s.len/Math.max(.01,s.t1-s.t0);
    paths.forEach((s,i)=>{const T=s.t1-s.t0,L=s.len,m=mean(s),nx=paths[i+1],pv=paths[i-1],meet=(a,b)=>Math.min(Math.max((mean(a)+mean(b))/2,3.8),3*mean(a),3*mean(b));
      const v0=s.on?meet(pv,s):.5*m,v1=nx?.on?meet(s,nx):s.glide?Math.max(m,3.4):.4*m,m0=Math.min(v0*T,3*L),m1=Math.min(v1*T,3*L);s.v1=m1/Math.max(.01,T);
      s.w=u=>clamp((L*u*u*(3-2*u)+m0*u*(1-u)*(1-u)-m1*u*u*(1-u))/L)})}
  const lead=all.sort((a,b)=>a.n-b.n)[0],rest=lead?lead.home.clone().addScaledVector(unit(lead.home,V(0,-GOAL)),REACH):V(0,0);
  const cur=(p,t)=>{let s=null;for(const x of p.segs)if(t>=x.t0)s=x;return s};
  for(const p of all)p.inv.sort((a,b)=>a.t-b.t);
  const rowBall=ex.rows.map((_,ri)=>all.filter(p=>p.ri===ri&&p.inv.length).sort((a,b)=>a.inv[0].t-b.inv[0].t)[0]?.inv[0].ball);
  const S={P,info,shots,groups,starters:[...new Set(starters)],starts:starters,balls:balls.length?balls:[{segs:[]}],END:lastT+1.5,lastT,still:false,
    segAt:cur,
    posAt(p,t){const s=cur(p,t);if(!s)return p.home.clone();const u=clamp((t-s.t0)/(s.t1-s.t0));
      if(!s.curve)return s.a.clone().lerp(s.b,ease(u));
      if(t<=s.t1||!s.glide||S.still)return s.curve.getPointAt(s.w(u));
      return s.curve.getPoint(1).addScaledVector(s.curve.getTangent(1),s.v1/2.6*(1-Math.exp(-(t-s.t1)*2.6)))},
    distAt(p,t){let d=0;for(const s of p.segs)if(t>=s.t0){const u=clamp((t-s.t0)/(s.t1-s.t0));d+=s.len*(s.w?s.w(u):ease(u))+(s.glide?s.v1/2.6*(1-Math.exp(-Math.max(0,t-s.t1)*2.6)):0)};return d},
    ballAt(b,t){const{segs}=b;let s=segs[0];if(!s)return rest.clone();if(t<s.t0)return b.lying?s.a.clone():S.posAt(b.owner,t).add(s.a).sub(S.posAt(b.owner,s.t0));for(const x of segs)if(t>=x.t0)s=x;
      const u=clamp((t-s.t0)/(s.t1-s.t0));if(!s.seg)return s.a.clone().lerp(s.b,u);
      const w=s.seg.w(u),q=s.seg.curve.getPointAt(w).addScaledVector(s.seg.curve.getTangentAt(w).setY(0).normalize(),REACH);return s.a.clone().lerp(q,ease(clamp((t-s.t0)/.3)))},
    /* The ball a player watches: the next one they touch, else their last, else the one their row plays. */
    watch(p,t){return(p.inv.find(x=>x.t+.4>=t)||p.inv.at(-1))?.ball||rowBall[p.ri]||S.balls[0]},
    faceAt(p,t){const sum=V(0,0);for(let i=-4;i<=4;i++)sum.add(raw(p,t+i*.06));return sum.length()<.01?raw(p,t):sum.normalize()}};
  const raw=(p,t)=>{const me=S.posAt(p,t),b=unit(me,S.ballAt(S.watch(p,t),t));
    for(const a of p.acts)if(a.shot&&t>a.t-.03&&t<a.t+1.6)return unit(me,a.goal).add(b.multiplyScalar(.3)).normalize();
    const v=S.posAt(p,t+.05).sub(S.posAt(p,t-.05)),s=cur(p,t);if(v.length()<.03||!s)return b;v.normalize();
    if(s.carry)return v;
    return s.recv?v.lerp(b,ease(clamp((t-(s.recv-1))/.8))*.75).normalize():v};
  return S}

/* Plain-language label for step i. */
function label(ex,S,i){const s=ex.steps[i],o=S.info[i]||{},a='Player '+s.by;if(s.text)return s.text;
  if(s.act==='pass')return o.back?`${a} plays it straight back to Player ${s.to}`:o.first?`${a} passes first time to Player ${s.to}`:`${a} passes to Player ${s.to}`;
  if(s.act==='shoot')return o.first?a+' shoots first time':a+' shoots';
  return(o.act||s.act)==='carry'?a+' runs with the ball':a+' runs'}

/* Tags: short words, each once whatever its capitals. */
const cleanTags=l=>{const seen=new Set();return(Array.isArray(l)?l:[]).map(t=>typeof t==='string'?t.replace(/[\s,]+/g,' ').trim().slice(0,30):'').filter(t=>t&&!seen.has(t.toLowerCase())&&seen.add(t.toLowerCase())).slice(0,12)};
/* Drop empty rows, and keep each row's rotation pointing at the right one. */
function prune(rows){const kept=rows.filter(r=>r.players.length),to=kept.map(r=>kept.indexOf(rows[r.to]));kept.forEach((r,i)=>{if(to[i]<0){delete r.to;delete r.way;delete r.end}else r.to=to[i]});return kept}
/* Player rotation as curved arrows: from the front of a row to the free place at the back of the row they join.
   Each bends to its own left, so two rows that swap get two separate arrows, unless that would leave the rink or the half in view.
   way holds the points between the ends, and line is the drawn curve. */
function rotation(ex){return ex.rows.flatMap((r,from)=>{const q=ex.rows[r.to];if(!q)return[];
  const inside=(x,z)=>V(clamp(x,-9.6,9.6),clamp(z,-19.6,19.6)),n=q.players.length,a=V(r.x,r.z),b=r.end?V(...r.end):inside(q.x+q.dx*GAP*n,q.z+q.dz*GAP*n),d=b.clone().sub(a),L=Math.max(d.length(),.1),side=V(d.z/L,-d.x/L),mid=a.clone().lerp(b,.5);
  let bend=q===r?2.2:Math.min(L*.16,3);const out=k=>{const p=mid.clone().addScaledVector(side,k);return Math.abs(p.x)>9.6||Math.abs(p.z)>19.6||!ex.full&&p.z>1};if(out(bend)&&!out(-bend*1.5))bend*=-1.5;
  const m=mid.addScaledVector(side,bend),c=inside(m.x,m.z),way=r.way?r.way.map(p=>V(...p)):[c],s=a.clone().addScaledVector(unit(a,way[0]),.75);
  return[{from,to:r.to,way:way.map(p=>[p.x,p.z]),end:[b.x,b.z],line:curveOf([s,...way,b]).getSpacedPoints(60)}]})}
/* The whole exercise mirrored left to right. Rows that already lie opposite each other stay where they are and swap jobs,
   so another row starts. Other rows move to the other side. The rotation runs the other way round. */
function flip(src){const ex=JSON.parse(JSON.stringify(src)),near0=v=>v||0,link=[],map={};
  const mid=r=>[r.x+r.dx*GAP*(r.players.length-1)/2,r.z+r.dz*GAP*(r.players.length-1)/2],far=(i,k)=>{const a=mid(src.rows[i]),b=mid(src.rows[k]);return Math.hypot(a[0]+b[0],a[1]-b[1])};
  const pairs=src.rows.flatMap((_,i)=>src.rows.map((_,k)=>[i,k,far(i,k)])).filter(([i,k,d])=>i<k&&d<5).sort((a,b)=>a[2]-b[2]);
  for(const[i,k]of pairs)if(link[i]==null&&link[k]==null&&Math.abs(src.rows[i].x)>1){link[i]=k;link[k]=i}
  src.rows.forEach((r,i)=>{if(link[i]!=null)return;link[i]=i;ex.rows[i].x=near0(-r.x);ex.rows[i].dx=near0(-r.dx)});
  const free=()=>{let n=1;while(ex.rows.some(r=>r.players.includes(n)))n++;return n};
  const to=n=>{if(map[n])return map[n];const i=src.rows.findIndex(r=>r.players.includes(n));if(i<0)return n;const at=src.rows[i].players.indexOf(n),q=ex.rows[link[i]].players;while(q.length<=at)q.push(free());return map[n]=q[at]};
  const turn=path=>path.map(([x,z])=>[near0(-x),z]);
  for(const s of ex.steps){s.by=to(s.by);if(s.to)s.to=to(s.to);if(s.path)s.path=turn(s.path);if(s.text)s.text=flipText(s.text,n=>src.rows.some(r=>r.players.includes(n))?to(n):n,true)}
  ex.rows.forEach(r=>{delete r.to;delete r.way;delete r.end});
  src.rows.forEach((r,i)=>{if(r.to==null)return;const q=ex.rows[link[i]];q.to=link[r.to];if(r.way)q.way=turn(r.way);if(r.end)[q.end]=turn([r.end])});
  if(ex.rotText)ex.rotText=flipText(ex.rotText,to,true,true);
  for(const c of ex.cones||[])c.x=near0(-c.x);if(ex.nextBy>0)ex.nextBy=to(ex.nextBy);return ex}
/* Own words for a step, with the new player numbers, and left and right swapped. */
function flipText(text,num,sides,spin){text=text.replace(/(player\s+)(\d+)/gi,(a,b,n)=>b+num(+n));
  const swap={...(sides?{left:'right',right:'left','vänster':'höger','höger':'vänster'}:{}),...(spin?{clockwise:'anticlockwise',anticlockwise:'clockwise',counterclockwise:'clockwise',medurs:'moturs',moturs:'medurs',medsols:'motsols',motsols:'medsols'}:{})};
  return text.replace(/\p{L}+/gu,w=>{const o=Object.hasOwn(swap,w.toLowerCase())&&swap[w.toLowerCase()];return!o?w:w[0]!==w[0].toLowerCase()?o[0].toUpperCase()+o.slice(1):o})}
/* Saved exercises can come from anyone, so keep only what fits the format. */
function clean(o){const num=(v,m)=>clamp(Number.isFinite(+v)?+v:0,-m,m),str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const seen=new Set(),all=(Array.isArray(o?.rows)?o.rows:[]).slice(0,12).map(r=>({x:num(r.x,9.6),z:num(r.z,19.6),dx:Math.sign(num(r.dx,1)),dz:Math.sign(num(r.dz,1)),...(Number.isInteger(r.to)?{to:r.to,...(Array.isArray(r.way)&&r.way.length?{way:r.way.slice(0,20).map(p=>[num(p?.[0],9.7),num(p?.[1],19.7)])}:{}),...(Array.isArray(r.end)?{end:[num(r.end[0],9.7),num(r.end[1],19.7)]}:{})}:{}),
    players:(Array.isArray(r.players)?r.players:[]).map(n=>n|0).filter(n=>n>0&&n<100&&!seen.has(n)&&seen.add(n)).slice(0,12)}));
  const rows=prune(all);
  for(const r of rows)if(!r.dx&&!r.dz)r.dz=-1;
  const steps=(Array.isArray(o?.steps)?o.steps:[]).slice(0,80).map(s=>{const by=s.by|0,x={by,act:s.act};if(!seen.has(by))return null;
    if(s.act==='pass'){x.to=s.to|0;if(!seen.has(x.to)||x.to===by)return null}
    else if(s.act==='run'||s.act==='carry'){x.path=(Array.isArray(s.path)?s.path:[]).slice(0,30).map(p=>[num(p?.[0],9.7),num(p?.[1],19.7)]);if(!x.path.length)return null;}
    else if(s.act!=='shoot')return null;
    if(s.after)x.after=true;else if(s.with&&s.act!=='run')x.with=true;
    if(s.lane>0)x.lane=Math.min(s.lane|0,99);
    if(s.text)x.text=str(s.text,160);return x}).filter(Boolean);
  return{name:str(o?.name,80)||'Untitled exercise',notes:str(o?.notes,1200),tags:cleanTags(o?.tags),...(str(o?.rotText,200).trim()?{rotText:str(o.rotText,200)}:{}),goalie:o?.goalie!==false,full:!!o?.full,...(o?.nextSet?{next:clamp(o.next|0,0,20),nextSet:true}:{next:2}),nextBy:o?.nextBy|0,rows,steps,
    cones:(Array.isArray(o?.cones)?o.cones:[]).slice(0,80).map(c=>({x:num(c?.x,9.7),z:num(c?.z,19.7),c:clamp(c?.c|0,0,3)}))}}

/* Thin out a hand-drawn line to a few points that keep its shape. */
function simplify(pts,eps=.4){if(pts.length<3)return pts;const[a,b]=[pts[0],pts.at(-1)],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-6;let k=0,m=0;
  pts.forEach((p,i)=>{const d=L<.01?Math.hypot(p[0]-a[0],p[1]-a[1]):Math.abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/L;if(d>m){m=d;k=i}});
  return m>eps&&k>0&&k<pts.length-1?[...simplify(pts.slice(0,k+1),eps).slice(0,-1),...simplify(pts.slice(k),eps)]:[a,b]}
/* Copy what the given rows do to the mirrored rows. kind: 'x' left/right, 'z' top/bottom, 'xz' diagonal.
   Copied is everything that a starting player in those rows sets off. If the rows have none, it is the steps with a ball
   that someone in them brings in, and the runs that go with those.
   Steps the mirrored rows already have are replaced. */
const FLIP={x:[-1,1],z:[1,-1],xz:[-1,-1]};
function own(ex,S,rows,strict){const mine=n=>rows.includes(S.P[n].ri);
  if(strict||S.starts.some(mine))return ex.steps.map((_,i)=>S.groups[i]>=0&&mine(S.starts[S.groups[i]]));
  const b=i=>S.info[i]?.ball,set=new Set();
  ex.steps.forEach((s,i)=>{if(b(i)&&mine(b(i).owner.n))set.add(b(i))});
  return ex.steps.map((s,i)=>{if(!S.info[i])return false;if(b(i))return set.has(b(i));if(mine(s.by))return true;
    const k=ex.steps.findIndex((q,j)=>j>i&&b(j)&&(q.by===s.by||q.to===s.by));return k>=0&&set.has(b(k))})}
function mirror(src,rows,kind,after,cones=true){
  const ex=JSON.parse(JSON.stringify(src)),S=solve(ex),[fx,fz]=FLIP[kind],take=own(ex,S,rows),picked=ex.steps.filter((_,i)=>take[i]);
  if(!picked.length)return{ex,count:0,replaced:0,map:{},starter:0,clash:false};
  const mid=r=>[r.x+r.dx*GAP*(r.players.length-1)/2,r.z+r.dz*GAP*(r.players.length-1)/2],link=new Map(),near0=v=>v||0;
  const free=()=>{let n=1;while(ex.rows.some(r=>r.players.includes(n)))n++;return n};
  const pair=ri=>{if(link.has(ri))return link.get(ri);
    const r=ex.rows[ri],m=mid(r),x=m[0]*fx,z=m[1]*fz;let best=-1,d=5;
    ex.rows.forEach((q,k)=>{const c=mid(q),e=Math.hypot(c[0]-x,c[1]-z);if(e<(k===ri?1.5:d)&&e<d&&!link.has(k)){best=k;d=e}});
    if(best<0){best=ex.rows.length;const q={x:r.x*fx,z:r.z*fz,dx:near0(r.dx*fx),dz:near0(r.dz*fz),players:[]};ex.rows.push(q);for(let i=0;i<r.players.length;i++)q.players.push(free())}
    const q=ex.rows[best],rev=r.dx*fx*q.dx+r.dz*fz*q.dz<0?r.players.length:0; // queues facing opposite ways pair up tail to front
    link.set(ri,{to:best,rev});if(best!==ri)link.set(best,{to:ri,rev});return link.get(ri)};
  const rowOf=n=>ex.rows.findIndex(r=>r.players.includes(n));
  for(const ri of rows)pair(ri);
  const goal=rows.map(ri=>link.get(ri).to).filter(k=>!rows.includes(k)&&k<src.rows.length),drop=goal.length?own(src,S,goal,true):[];
  const kept=ex.steps.filter((_,i)=>take[i]||!drop[i]),replaced=ex.steps.length-kept.length;
  const moves=s=>s.act!=='pass',busy=new Set(kept.filter(moves).map(s=>s.by)),map={},used=new Set();
  const to=n=>{if(map[n])return map[n];const ri=rowOf(n),l=pair(ri),i=ex.rows[ri].players.indexOf(n),q=ex.rows[l.to].players;
    if(l.to===ri)return map[n]=n;
    const j=Math.max(0,l.rev?l.rev-1-i:i),order=[...q.slice(j),...q.slice(0,j)];let m=order.find(k=>!used.has(k)&&!busy.has(k));
    if(!m){m=free();q.push(m)}used.add(m);return map[n]=m};
  const top=Math.max(0,...kept.map(s=>s.lane|0))+1,seen=new Set();
  const flip=s=>{const c=JSON.parse(JSON.stringify(s));c.by=to(s.by);if(s.to)c.to=to(s.to);if(s.path)c.path=s.path.map(p=>[near0(p[0]*fx),near0(p[1]*fz)]);
    if(s.text)c.text=flipText(s.text,n=>rowOf(n)<0?n:to(n),fx<0);
    c.lane=top+(s.lane|0);
    if(after){if(!seen.size){delete c.with;c.after=true}}else if(!seen.has(c.lane)){delete c.after;if(c.act!=='run')c.with=true}
    seen.add(c.lane);return c};
  const copies=new Map(picked.map(s=>[s,flip(s)])),all=[...copies.values()];
  for(const[ri,l]of link){const t=src.rows[ri]?.to;if(l.to>=src.rows.length&&link.has(t))ex.rows[l.to].to=link.get(t).to} // new rows rotate like the ones they mirror
  ex.steps=after?[...kept,...all]:kept.flatMap(s=>copies.has(s)?[s,copies.get(s)]:[s]);if(fz<0)ex.full=true;
  let coned=0;if(cones)for(const c of src.cones||[]){const x=near0(c.x*fx),z=near0(c.z*fz);if(ex.cones.length<80&&!ex.cones.some(q=>Math.hypot(q.x-x,q.z-z)<.3)){ex.cones.push({...c,x,z});coned++}}
  const team=l=>new Set(l.flatMap(s=>[s.by,s.to].filter(Boolean))),A=team(picked),M=team(all),fixed=n=>map[n]===n;
  const clash=picked.some(s=>moves(s)&&M.has(s.by)&&!fixed(s.by))||all.some(s=>moves(s)&&A.has(s.by));
  return{ex,count:all.length,replaced,map,starter:all[0].by,from:picked[0].by,clash,coned}}
const ROWS=['#ff5a3c','#ffffff','#8fe3b0','#ffb0d0','#c9a4ff','#ffb347'],CONES=['#ff7a1a','#ffe14d','#9be33a','#ff6fb5']; // colours
window.Solver={ROWS,CONES,solve,mirror,flip,rotation,prune,label,clean,cleanTags,simplify,V,clamp,ease,GAP};
}
