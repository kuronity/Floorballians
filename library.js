/* Saved exercises on a plain website, shared by the landing page and the exercise page. Needs solver.js.
   The site ships exercises.json. This browser's own changes lie on top of it, and null marks a deleted exercise. */
{
const KEY='floorball-exercises',{solve,clean,ROWS,CONES}=Solver;
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const parse=d=>{try{return{ex:clean(JSON.parse(d.json)),rev:String(d.rev||'')}}catch(e){return null}};
const readLocal=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}};
const writeLocal=(id,d)=>{const all=readLocal();all[id]=d;localStorage.setItem(KEY,JSON.stringify(all))};
async function builtin(){try{const r=await fetch('exercises.json',{cache:'no-cache'});if(r.ok)return await r.json()}catch(e){}return{}}
/* The training days of one week: {tue:[exercise ids], thu:[exercise ids]}.
   Week 52 of 2026 has the name "days", because it was saved before there were weeks. */
const PLAN='floorball-plan',FIRST='2026-W52',planDoc=w=>w===FIRST?'days':w,planKey=w=>w===FIRST?PLAN:PLAN+'-'+w,PLANNED=['tue','thu'],OFF='cancelled';
/* In use, a plan also has off:[cancelled days]. Stored, a cancelled day has the word "cancelled" first in its list. */
const listOf=(p,d)=>(Array.isArray(p?.[d])?p[d]:[]).filter((x,i,a)=>typeof x==='string'&&a.indexOf(x)===i).slice(0,60);
const cleanPlan=p=>({...Object.fromEntries(PLANNED.map(d=>[d,listOf(p,d).filter(x=>x!==OFF)])),off:PLANNED.filter(d=>listOf(p,d).includes(OFF))});
const packPlan=p=>Object.fromEntries(PLANNED.map(d=>[d,[...(p.off.includes(d)?[OFF]:[]),...p[d]].slice(0,60)]));
const readPlan=(w=FIRST)=>{try{return cleanPlan(JSON.parse(localStorage.getItem(planKey(w))))}catch(e){return cleanPlan()}};
/* Everything this browser has saved, as a file to keep or send. */
function download(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({exercises:readLocal(),plan:packPlan(readPlan())},null,1)],{type:'application/json'}));a.download='floorball-exercises.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function load(){const built=await builtin(),items=new Map();
  for(const[i,d]of Object.entries({...built,...readLocal()})){const o=d&&parse(d);if(o)items.set(i,o)}return items}
const byName=items=>[...items].sort((a,b)=>a[1].ex.name.localeCompare(b[1].ex.name));
/* Does an exercise match the search text and have every chosen tag? */
const finds=(ex,text,tags)=>(ex.name+' '+ex.notes+' '+ex.tags.join(' ')).toLowerCase().includes(text.trim().toLowerCase())&&[...tags||[]].every(t=>ex.tags.some(x=>x.toLowerCase()===t));
/* Every tag in use, as [tag, number of exercises]. */
function allTags(items){const m=new Map();for(const{ex}of items.values())for(const t of ex.tags){const k=t.toLowerCase(),o=m.get(k)||[t,0];o[1]++;m.set(k,o)}return[...m.values()].sort((a,b)=>a[0].localeCompare(b[0]))}
/* Buttons to filter by tag. picked is a Set of tags in lower case. Tags that no longer exist are dropped from it. */
function tagBar(box,items,picked){const all=allTags(items),have=new Set(all.map(([t])=>t.toLowerCase()));for(const t of picked)if(!have.has(t))picked.delete(t);
  const now=document.activeElement?.closest?.('[data-tag]')?.dataset.tag;box.hidden=!all.length;
  box.innerHTML='<span>Tags</span>'+all.map(([t,k])=>`<button data-tag="${esc(t.toLowerCase())}" aria-pressed="${picked.has(t.toLowerCase())}">${esc(t)} <small>${k}</small></button>`).join('')+(picked.size?'<button data-tag="">Clear</button>':'');
  if(now!=null)[...box.querySelectorAll('[data-tag]')].find(b=>b.dataset.tag===now)?.focus()}
function pickTag(e,picked){const b=e.target.closest('[data-tag]');if(!b)return false;const t=b.dataset.tag;if(!t)picked.clear();else if(!picked.delete(t))picked.add(t);return true}
const tagList=ex=>ex.tags.length?`<span class="tags">${ex.tags.map(t=>`<span>${esc(t)}</span>`).join('')}</span>`:'';
const n=(k,w)=>`${k} ${w}${k===1?'':'s'}`,summary=ex=>`${n(ex.rows.reduce((a,r)=>a+r.players.length,0),'player')}, ${n(ex.steps.length,'step')}`;
/* A small drawing of the exercise seen from above. */
function thumb(e){const s=solve(e),q=v=>v.toFixed(2),box=e.full?'-25 -20 50 40':'-14 -20.5 28 22.4';
  const line=o=>`<polyline points="${o.pts.map(p=>q(p.x)+','+q(p.z)).join(' ')}" fill="none" stroke="${o.act==='run'||o.act==='carry'?'#fff':o.act==='shoot'?'#d63bff':'#ffd93b'}" stroke-width=".28" ${o.act==='pass'?'stroke-dasharray=".7 .45"':''}/>`;
  return`<svg viewBox="${box}" aria-hidden="true"><rect x="-10" y="-20" width="20" height="40" rx="3" fill="#2a72c6" stroke="#fff" stroke-width=".25"/><path d="M-10 0H10M-2.5 -17.15H2.5V-13.15H-2.5Z" fill="none" stroke="#fff" stroke-width=".12"/><rect x="-.8" y="-17.1" width="1.6" height=".65" fill="#e23a2e"/>${e.cones.map(c=>`<path d="M${q(c.x-.5)} ${q(c.z+.4)}h1l-.5 -.9z" fill="${CONES[c.c]||CONES[0]}"/>`).join('')}${s.info.filter(o=>o?.pts).map(line).join('')}${Object.values(s.P).map(p=>`<circle cx="${q(p.home.x)}" cy="${q(p.home.z)}" r=".72" fill="${ROWS[p.ri%ROWS.length]}" stroke="#0d2347" stroke-width=".14"/>`).join('')}</svg>`}
window.Library={KEY,PLAN,planDoc,planKey,esc,parse,load,builtin,readLocal,readPlan,cleanPlan,packPlan,download,writeLocal,byName,finds,allTags,tagBar,pickTag,tagList,summary,thumb};
}
