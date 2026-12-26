/* The 3D hall, players and lines. Exposes window.Scene3D. Needs THREE and solver.js. */
{
const clamp=Solver.clamp,ease=Solver.ease,V=Solver.V;
/* ---------- Drawing helpers ---------- */
const C={floor:0x2a72c6,out:0x194f93,ball:0xffd93b,shot:0xd63bff,ink:0x0d2347};
const flat=(c,o={})=>new THREE.MeshBasicMaterial({color:c,...o}),lit=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
const add=(parent,geo,mat,x=0,y=0,z=0,cast)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=!!cast;parent.add(m);return m};
const{ROWS,CONES}=Solver,rowHex=i=>ROWS[i%ROWS.length];
function badge(n,hex,square){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  if(!square){g.beginPath();g.arc(64,64,58,0,7);g.fillStyle=hex;g.fill();g.lineWidth=8;g.strokeStyle='#0d2347';g.stroke()}
  g.fillStyle='#0d2347';g.font='700 '+(square?112:78)+'px "Familjen Grotesk",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(n,64,70);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function ribbon(pts,w,dash){ // flat strip on the floor
  const v=[],L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+pts[i].distanceTo(pts[i-1]));
  const at=d=>{let i=1;while(i<L.length-1&&L[i]<d)i++;const k=(d-L[i-1])/(L[i]-L[i-1]),a=pts[i-1],b=pts[i],u=b.clone().sub(a).normalize();return{p:a.clone().lerp(b,k),n:V(-u.z,u.x),u}};
  const quad=(a,b)=>{const A=at(a),B=at(b),h=w/2,q=[A.p.clone().addScaledVector(A.n,h),A.p.clone().addScaledVector(A.n,-h),B.p.clone().addScaledVector(B.n,h),B.p.clone().addScaledVector(B.n,-h)];for(const i of[0,1,2,2,1,3])v.push(q[i].x,0,q[i].z)};
  const tot=L.at(-1),end=tot-w*4,st=dash||.25;for(let d=0;d<end;d+=dash?dash*1.7:st)quad(d,Math.min(end,d+st));
  const E=at(tot),B=at(end);for(const p of[E.p,B.p.clone().addScaledVector(B.n,w*2),B.p.clone().addScaledVector(B.n,-w*2)])v.push(p.x,0,p.z);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));return g}
function rr(w,h,r,path){const s=path||new THREE.Shape(),x=w/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-Math.PI/2,0);s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,Math.PI/2);s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,Math.PI/2,Math.PI);s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,Math.PI,Math.PI*1.5);return s}
function rink(sc,M){
  const f=add(sc,new THREE.ShapeGeometry(rr(20,40,3),24),M(C.floor));f.rotation.x=-Math.PI/2;f.receiveShadow=true;
  const w=flat(0xffffff,{transparent:true,opacity:.85}),bar=(x,z,a,b)=>{const m=add(sc,new THREE.PlaneGeometry(a,b),w,x,.012,z);m.rotation.x=-Math.PI/2};
  bar(0,0,20,.08);
  for(const s of[-1,1]){const box=(z,W,H)=>{bar(0,s*z,W,.07);bar(0,s*(z-H),W,.07);bar(-W/2,s*(z-H/2),.07,H);bar(W/2,s*(z-H/2),.07,H)};
    box(17.15,5,4);box(16.5,2.5,1);for(const x of[-8.5,8.5]){bar(x,s*16.5,.3,.07);bar(x,s*16.5,.07,.3)}}
  for(const x of[-8.5,0,8.5]){bar(x,0,.3,.07);bar(x,0,.07,.3)}}

/* ---------- The hall ---------- */
const hall=new THREE.Scene();hall.background=new THREE.Color(0xdfe9f5);
hall.add(new THREE.HemisphereLight(0xffffff,0x9db8dc,2.1));
const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(-9,20,4);sun.target.position.set(0,0,-6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,far:50});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;hall.add(sun,sun.target);
{const o=add(hall,new THREE.PlaneGeometry(36,64),lit(C.out),0,-.02);o.rotation.x=-Math.PI/2;o.receiveShadow=true}
rink(hall,c=>lit(c));
{const h=rr(20.12,40.12,3.06);h.holes.push(rr(20,40,3,new THREE.Path()));
const b=add(hall,new THREE.ExtrudeGeometry(h,{depth:.5,bevelEnabled:false,curveSegments:16}),lit(0xffffff),0,0,0,true);b.rotation.x=-Math.PI/2;
const wall=(w,x,z,ry)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;hall.add(g);
  add(g,new THREE.PlaneGeometry(w,3),lit(0xc98f55),0,1.5,.02);add(g,new THREE.PlaneGeometry(w,7),lit(0xf4efe6),0,6.5,0);
  for(let i=-w/2+2.5;i<w/2-1;i+=4.2)add(g,new THREE.PlaneGeometry(3.5,1.9),flat(0xbfe0ff),i+.4,7,.03);
  for(let i=-w/2+1;i<w/2;i+=2)add(g,new THREE.PlaneGeometry(.05,3),flat(0xa87240),i,1.5,.03)};
wall(36,0,-26,0);wall(64,-18,0,Math.PI/2);wall(64,18,0,-Math.PI/2);wall(36,0,32,Math.PI);
for(const s of[-1,1]){const g=new THREE.Group();g.position.set(0,0,s*16.5);if(s>0)g.rotation.y=Math.PI;hall.add(g);const red=lit(0xe23a2e);
  for(const x of[-.8,.8]){add(g,new THREE.BoxGeometry(.07,1.15,.07),red,x,.575,0,true);add(g,new THREE.BoxGeometry(.06,.06,.65),red,x,.03,-.32,true);const k=add(g,new THREE.BoxGeometry(.05,1.22,.05),red,x,.57,-.4);k.rotation.x=.36}
  add(g,new THREE.BoxGeometry(1.67,.07,.07),red,0,1.15,0,true);add(g,new THREE.BoxGeometry(1.67,.06,.06),red,0,.03,-.65);
  const v=[],bk=y=>-.65+.43*y/1.15;for(let x=-.8;x<=.81;x+=.1)v.push(x,0,bk(0),x,1.15,bk(1.15));for(let y=0;y<=1.16;y+=.1){v.push(-.8,y,bk(y),.8,y,bk(y));for(const x of[-.8,.8])v.push(x,y,bk(y),x,y,0)}
  for(let z=0;z>=-.65;z-=.1)for(const x of[-.8,.8])v.push(x,0,z,x,1.15,Math.max(z,-.22));
  const n=new THREE.BufferGeometry();n.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.add(new THREE.LineSegments(n,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.75})))}}

/* ---------- Players ---------- */
const cap=(r,l)=>new THREE.CapsuleGeometry(r,l,4,10),UP=V(0,0,1);
const link=(m,a,b)=>{m.position.copy(a).add(b).multiplyScalar(.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(UP,b.clone().sub(a).normalize())};
const skins=[0xe8b48f,0x8d5a3a,0xf0c6a4,0xc98d62],hairs=[0x2b1d14,0x6b4423,0xd9a94e,0x161616];
function figure(shirt,n,keeper){
  const g=new THREE.Group(),hip=new THREE.Group(),skin=lit(skins[n%4]),S=lit(shirt),dark=lit(C.ink),legs=[];hall.add(g);g.add(hip);
  hip.position.y=.86;
  const torso=add(hip,cap(.19,.34),S,0,.33,0,true);torso.scale.set(1.15,1,.78);
  add(hip,cap(.18,.08),dark,0,.02,0,true).scale.set(1.08,1,.85);
  add(hip,new THREE.CylinderGeometry(.06,.07,.12,10),skin,0,.66);
  const head=add(hip,new THREE.SphereGeometry(.135,18,14),skin,0,.81,.01,true);head.scale.y=1.15;
  const hair=add(hip,new THREE.SphereGeometry(.146,18,12,0,7,0,1.65),keeper?lit(0xffffff):lit(hairs[(n*3)%4]),0,.83,-.018,true);hair.rotation.x=-.35;
  if(keeper){const cage=add(hip,new THREE.SphereGeometry(.17,10,7),flat(0x222831,{wireframe:true}),0,.81,.02)}
  else{const m=add(hip,new THREE.PlaneGeometry(.27,.27),new THREE.MeshBasicMaterial({map:badge(n,'#fff',1),transparent:true}),0,.4,-.156);m.rotation.y=Math.PI}
  for(const x of[-.11,.11]){const L=new THREE.Group(),K=new THREE.Group();L.position.set(x,0,0);K.position.y=-.4;hip.add(L);L.add(K);
    add(L,cap(.085,.26),keeper?dark:skin,0,-.2,0,true);if(!keeper)add(L,new THREE.CylinderGeometry(.1,.12,.24,12),dark,0,-.12,0,true);
    add(K,cap(.062,.26),keeper?dark:S,0,-.19,0,true);add(K,cap(.055,.14),lit(0xf5f5f5),0,-.41,.06,true).rotation.x=Math.PI/2;legs.push([L,K])}
  const stick=new THREE.Group();g.add(stick);const top=V(.17,.2,1.02),low=V(.03,.76,.08);
  if(!keeper){link(add(stick,new THREE.CylinderGeometry(.017,.017,1,8),lit(0x151b26),0,0,0,true),top,low);
    link(add(stick,new THREE.CylinderGeometry(.022,.022,1,8),lit(0xf5f5f5)),top,top.clone().lerp(low,.28));
    const b=add(stick,new THREE.BoxGeometry(.27,.085,.03),lit(shirt==='#ffffff'?0xff5a3c:0xffffff),-.07,.05,.8,true);b.rotation.y=.12}
  const arms=[-1,1].map(s=>({s,u:add(g,new THREE.CylinderGeometry(.058,.05,1,8),S,0,0,0,true),f:add(g,new THREE.CylinderGeometry(.045,.036,1,8),skin,0,0,0,true),h:add(g,new THREE.SphereGeometry(.052,8,8),skin)}));
  return{g,hip,legs,stick,arms,top,low,keeper}}
function pose(F,pos,face,swing,phase,amp){
  F.g.position.copy(pos);F.g.rotation.y=Math.atan2(face.x,face.z);
  F.hip.position.y=F.keeper?.5:.84-amp*.03+Math.abs(Math.sin(phase))*.04*amp;F.hip.rotation.x=F.keeper?.12:.2+amp*.12;
  F.legs.forEach(([L,K],i)=>{const s=Math.sin(phase+i*Math.PI);
    if(F.keeper){L.rotation.set(-1.0,0,i?.45:-.45);K.rotation.x=2.3}
    else{L.rotation.x=-.42-s*.75*amp;L.rotation.z=(i?1:-1)*.1*(1-amp);K.rotation.x=.42+amp*(.35+.75*Math.max(0,Math.cos(phase+i*Math.PI)))}});
  F.stick.rotation.y=swing;F.g.updateMatrixWorld(true);
  const inv=F.g.matrixWorld.clone().invert(),turn=UP.clone().set(0,1,0);
  for(const a of F.arms){const sh=F.hip.localToWorld(new THREE.Vector3(a.s*.2,.52,0)).applyMatrix4(inv);
    const h=F.keeper?new THREE.Vector3(a.s*.62,.78,.3):F.top.clone().lerp(F.low,a.s>0?.06:.4).applyAxisAngle(turn,swing);
    const el=sh.clone().lerp(h,.5).add(new THREE.Vector3(a.s*.1,-.09,-.05));link(a.u,sh,el);link(a.f,el,h);a.h.position.copy(h)}}
UP.set(0,1,0);

const free=o=>o.traverse(m=>{m.geometry?.dispose();if(m.material){m.material.map?.dispose();m.material.dispose()}});
const balls=[],ballGeo=new THREE.SphereGeometry(.17,16,12),ballMat=lit(C.ball,{emissive:0x6b5200});
const keepers=[-1,1].map(z=>({z,f:figure(0x39424e,1,true)}));
const rings=[],ringAt=i=>rings[i]||(rings[i]=add(hall,new THREE.RingGeometry(.62,.8,36),flat(C.ball,{depthTest:false,transparent:true})),rings[i].rotation.x=-Math.PI/2,rings[i].renderOrder=3,rings[i]);
const cones=new THREE.Group();hall.add(cones);let coneKey='';
const coneGeo=new THREE.CylinderGeometry(.09,.3,.24,24,1,true),coneMats=CONES.map(c=>lit(c,{side:THREE.DoubleSide}));
const dots=[],draft=new THREE.Group(),turns=new THREE.Group();hall.add(draft,turns);
let figs=new Map(),lines=[],S=null,full=false;
const wavy=p=>{const o=[];let d=0;for(let i=0;i<p.length;i++){const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],u=b.clone().sub(a).normalize();if(i)d+=p[i].distanceTo(p[i-1]);const k=Math.min(1,(p.length-1-i)/8);o.push(p[i].clone().addScaledVector(V(-u.z,u.x),Math.sin(d*4.2)*.17*k))}return o};

const cam=new THREE.PerspectiveCamera(34,1,.5,150);
const Scene3D=window.Scene3D={cam,badge,
  /* Match figures and floor lines to a solved exercise. */
  load(solved,ex){S=solved;full=!!ex.full;
    const key=JSON.stringify([ex.cones,full]);if(key!==coneKey){coneKey=key;cones.clear();for(const c of ex.cones||[])add(cones,coneGeo,coneMats[c.c]||coneMats[0],c.x,.12*(full?1.5:1),c.z,true).scale.setScalar(full?1.5:1)}
    for(const[n,f]of figs)if(!S.P[n]||S.P[n].ri!==f.ri){hall.remove(f.f.g,f.tag);free(f.f.g);f.tag.material.map.dispose();f.tag.material.dispose();figs.delete(n)}
    for(const p of Object.values(S.P))if(!figs.has(p.n)){const hex=rowHex(p.ri),tag=new THREE.Sprite(new THREE.SpriteMaterial({map:badge(p.n,hex),depthTest:false}));
      tag.scale.setScalar(.8);tag.renderOrder=9;hall.add(tag);figs.set(p.n,{ri:p.ri,f:figure(hex,p.n),tag})}
    for(const l of lines){hall.remove(l.q);l.q.geometry.dispose();l.m.dispose()}
    lines=S.info.map((s,i)=>{if(!s||!s.pts)return null;const act=s.act,g=act==='run'?ribbon(s.pts,.16):act==='carry'?ribbon(wavy(s.pts),.16):ribbon(s.pts,act==='shoot'?.22:.15,act==='shoot'?0:.5);
      const m=flat(act==='run'||act==='carry'?0xffffff:act==='shoot'?C.shot:C.ball,{transparent:true,side:THREE.DoubleSide,depthWrite:false}),q=add(hall,g,m,0,.03+i*.002);q.renderOrder=2;return{s,m,q,i}}).filter(Boolean);
    keepers[0].f.g.visible=ex.goalie;keepers[1].f.g.visible=ex.goalie&&full},
  /* Pose everything for time t. ed = {sel,marks} while editing; only = the steps whose lines may show, or null for all.
     rotating = show the rotation arrows instead of the action lines. */
  set(t,ed,only,rotating){turns.visible=!!rotating;
    S.balls.forEach((x,i)=>{const m=balls[i]||=add(hall,ballGeo,ballMat,0,0,0,true),q=S.ballAt(x,t);m.visible=true;m.position.set(q.x,Math.max(.17,q.y),q.z)});for(let i=S.balls.length;i<balls.length;i++)balls[i].visible=false;
    for(const p of Object.values(S.P)){const F=figs.get(p.n),pos=S.posAt(p,t),v=S.posAt(p,t+.04).distanceTo(S.posAt(p,t-.04))/.08;let sw=.12;
      for(const f of p.acts){const d=t-f.t,k=f.shot?1.25:.75;if(d>-.45&&d<=0)sw=.12*(-d/.45)-k*Math.sin(-d/.45*Math.PI);else if(d>0&&d<.6)sw=k*Math.sin(d/.6*Math.PI)*.9}
      pose(F.f,pos,S.faceAt(p,t),sw,S.distAt(p,t)*2.3,clamp(v/4.2));F.tag.position.set(pos.x,2.25,pos.z)}
    for(const{z,f}of keepers){let dive=0;for(const s of S.shots)if(Math.sign(s.z)===z)dive+=.35*Math.sign(s.x)*ease(clamp((t-s.t0)/.3))*(1-ease(clamp((t-s.t0-1)/.5)));
      const next=S.shots.filter(s=>Math.sign(s.z)===z).sort((a,b)=>a.t0-b.t0).find(s=>t<s.t1+1.2),look=u=>next?S.ballAt(next.ball,u):S.balls.map(x=>S.ballAt(x,u)).sort((p,q)=>Math.abs(p.z-z*16.5)-Math.abs(q.z-z*16.5))[0],b=V(0,0);
      for(let i=-3;i<=3;i++)b.addScaledVector(look(t+i*.08),1/7);
      const k=V(clamp(b.x*.09,-.4,.4)*(b.z*z>0?1:.3)+dive*.7,z*15.75);pose(f,k,b.clone().setY(0).sub(k).normalize().add(V(0,-z*.5)).normalize(),0,0,0)}
    for(const{s,m,q,i}of lines){q.visible=!rotating&&(!only||only.has(i));m.opacity=only?(t<s.t0?.55:1):ed?(ed.sel===i?1:.42):t<s.t0?.34:t<=s.t1+.1?1:.16;if(s.act==='shoot'&&t<=s.t1+.1)m.opacity=Math.max(m.opacity,.85)}
    const marks=(ed?.marks||[]).filter(n=>S.P[n]).map(n=>S.posAt(S.P[n],t));if(ed?.spot)marks.push(ed.spot);marks.forEach((p,i)=>{const g=ringAt(i);g.visible=true;g.position.set(p.x,.05,p.z)});for(let i=marks.length;i<rings.length;i++)rings[i].visible=false},
  dots(pts,hot){pts.forEach((p,i)=>{if(!dots[i]){const g=new THREE.Group();for(const[r,c,o]of[[.42,C.ink,11],[.32,0xff5a3c,12]]){const m=add(g,new THREE.CircleGeometry(r,24),flat(c,{depthTest:false,transparent:true}));m.rotation.x=-Math.PI/2;m.renderOrder=o}hall.add(g);dots[i]=g}
    dots[i].position.set(p[0],.06,p[1]);dots[i].children[1].material.color.set(i===hot?C.ball:0xff5a3c)});dots.forEach((d,i)=>d.visible=i<pts.length)},
  draft(pts,carry){for(const c of[...draft.children]){draft.remove(c);c.geometry.dispose();c.material.dispose()}
    if(pts&&pts.length>1){const cv=new THREE.CatmullRomCurve3(pts,false,'centripetal').getSpacedPoints(60);if(cv[0].distanceTo(cv[60])>.05)add(draft,ribbon(carry?wavy(cv):cv,.16),flat(0xffffff,{side:THREE.DoubleSide}),0,.09)}},
  /* Arrows for the player rotation, in the colour of the row that moves. */
  turns(list){for(const c of[...turns.children]){turns.remove(c);c.geometry.dispose();c.material.dispose()}
    list.forEach((r,i)=>{const pts=new THREE.CatmullRomCurve3(r.pts,false,'centripetal').getSpacedPoints(60);
      add(turns,ribbon(pts,full?.44:.34),flat(C.ink,{side:THREE.DoubleSide,transparent:true,depthWrite:false}),0,.05+i*.004).renderOrder=4+i*.1;
      add(turns,ribbon(pts,full?.32:.22),flat(rowHex(r.from),{side:THREE.DoubleSide,transparent:true,depthWrite:false}),0,.052+i*.004).renderOrder=4.05+i*.1})},
  aim(asp,azim){cam.aspect=asp;cam.updateProjectionMatrix();const tg=V(0,full?0:-8.6),d=new THREE.Vector3(Math.sin(azim)*.86,full?1.05:asp>1.3?.62:.8,Math.cos(azim)*.86).normalize();
    const n=full?19.4:1.4,pts=[V(-9.8,-19),V(9.8,-19),V(-9.9,n),V(9.9,n)];
    for(let r=12;r<110;r+=.25){cam.position.copy(tg).addScaledVector(d,r);cam.lookAt(tg);cam.updateMatrixWorld();if(pts.every(p=>{const q=p.clone().project(cam);return Math.abs(q.x)<.98&&Math.abs(q.y)<.93}))break}},
  floor(nx,ny){const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(nx,ny),cam);return r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3())},
  refont(){for(const[n,f]of figs){f.tag.material.map.dispose();f.tag.material.map=badge(n,rowHex(f.ri))}},
  scene:hall,rowHex,CONES};
}
