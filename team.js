/* The shared database and who may change it. Needs firebase-config.js and library.js.
   Without a Firebase project everyone may edit, but only in their own browser. With one, everyone watches the same
   exercises and only signed-in editors see the editing buttons. The real check is in firestore.rules. */
{
const CFG=window.FIREBASE_CONFIG,on=!!CFG&&!window.claude,CDN='https://cdn.jsdelivr.net/npm/firebase@13.5.1/firebase-',DONE='floorball-shared',{esc}=Library;
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('Could not load '+src));document.head.append(s)});
const watchers=[];let db=null,auth=null,opened=null;
const Team=window.Team={on,user:null,editor:!on,
  /* Connects, and resolves to the database. */
  open(){return opened||=(async()=>{await script(CDN+'app-compat.js');await Promise.all([script(CDN+'auth-compat.js'),script(CDN+'firestore-compat.js')]);
    firebase.initializeApp(CFG);db=firebase.firestore();auth=firebase.auth();
    auth.onAuthStateChanged(async u=>{let ok=false;if(u?.email)try{ok=(await db.doc('editors/'+u.email.toLowerCase()).get()).exists}catch(e){}
      if(auth.currentUser!==u)return;Team.user=u?.email||null;Team.editor=ok;tell()});
    return db})()},
  watch(f){watchers.push(f)},
  /* Signing in opens Google's own window, so this site never sees a password. */
  async login(){if(!auth)return;if(Team.user)return auth.signOut();
    try{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await auth.signInWithPopup(p)}
    catch(e){if(/popup-closed|cancelled-popup/.test(e.code))return;tell(e.code==='auth/popup-blocked'?'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.':'Signing in didn’t work. Try again in a moment.')}},
  loginText:()=>Team.user?'Sign out':'Sign in',
  note:()=>Team.user&&!Team.editor?`You’re signed in as ${Team.user}, which can watch but not edit. Ask the site’s owner for access.`:'',
  /* Offers an editor to share what this browser saved before there was a database. */
  async offer(box,items){if(!on||!Team.editor){box.hidden=true;return}
    let list;try{list=await waiting(items)}catch(e){return}box.hidden=!list.length;if(!list.length)return;
    box.innerHTML=`<p><b>Not in the shared library yet:</b> ${list.map(([,d])=>esc(d.name)).join(', ')}</p><button class="main">Add to the shared library</button><button>Leave them out</button><p role="status"></p>`;
    const[yes,no]=box.querySelectorAll('button'),out=box.querySelector('[role=status]'),handled=()=>{localStorage.setItem(DONE,JSON.stringify([...done(),...list.map(([id])=>id)]));box.hidden=true};
    no.onclick=handled;yes.onclick=async()=>{yes.disabled=no.disabled=true;out.textContent='Adding';
      try{const b=db.batch(),days=db.doc('plan/days');for(const[id,d]of list)b.set(db.doc('exercises/'+id),{name:String(d.name).slice(0,80),json:d.json,rev:String(d.rev||'1'),updated:d.updated||new Date().toISOString()});
        if(!(await days.get()).exists)b.set(days,Library.packPlan(Library.readPlan()));await b.commit();handled()}
      catch(e){yes.disabled=no.disabled=false;out.textContent='That didn’t work. Nothing was lost, so try again.'}}}};
const tell=msg=>watchers.forEach(f=>f(msg));
const done=()=>{try{return JSON.parse(localStorage.getItem(DONE))||[]}catch(e){return[]}};
/* This browser's own exercises that are not shared yet. The ones that ship with the site count too, until the database is first filled. */
async function waiting(items){const first=!(await db.doc('plan/days').get()).exists,skip=new Set(done()),all={...(first?await Library.builtin():{}),...Library.readLocal()};
  return Object.entries(all).filter(([id,d])=>d&&Library.parse(d)&&!items.has(id)&&!skip.has(id))}
}
