/* The shared database and who may change it. Needs firebase-config.js and library.js.
   Without a Firebase project everyone may edit, but only in their own browser. With one, everyone watches the same
   exercises and only signed-in editors see the editing buttons. The real check is in firestore.rules. */
{
const CFG=window.FIREBASE_CONFIG,on=!!CFG&&!window.claude,CDN='https://cdn.jsdelivr.net/npm/firebase@13.5.1/firebase-',DONE='floorball-shared',{esc}=Library;
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('Could not load '+src));document.head.append(s)});
/* Google opens its own window, so this site never sees a Google password. The other way is an account made in the Firebase console,
   with a username that stands for <username>@<this project's own domain>. */
let box=null;
function dialog(){if(box)return box;box=document.createElement('dialog');box.className='signin';box.setAttribute('aria-labelledby','signinTitle');
  box.innerHTML=`<h2 id="signinTitle">Sign in to edit</h2><button class="main" data-with="google">Continue with Google</button>
    <form><p>Or use a test account:</p><label>Username<input type="text" name="user" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Password<input type="password" name="pass" autocomplete="current-password" required></label>
    <p role="status"></p><div class="bar"><button>Sign in</button><button type="button" data-with="none">Cancel</button></div></form>`;
  document.body.append(box);const out=box.querySelector('[role=status]'),form=box.querySelector('form');
  box.onclick=async e=>{if(e.target===box)return box.close();const how=e.target.closest('[data-with]')?.dataset.with;if(how==='none')box.close();if(how!=='google')return;
    try{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await auth.signInWithPopup(p);box.close()}
    catch(x){if(!/popup-closed|cancelled-popup/.test(x.code))out.textContent=x.code==='auth/popup-blocked'?'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.':'Signing in didn’t work. Try again in a moment.'}};
  form.onsubmit=async e=>{e.preventDefault();const name=form.user.value.trim(),go=form.querySelector('button');go.disabled=true;out.textContent='Signing in';
    try{await auth.signInWithEmailAndPassword(name.includes('@')?name:name+'@'+CFG.authDomain,form.pass.value);box.close()}
    catch(x){out.textContent=/too-many/.test(x.code)?'Too many attempts. Wait a few minutes and try again.':/network/.test(x.code)?'No connection. Try again in a moment.':/not-allowed/.test(x.code)?'Test accounts are turned off.':'Wrong username or password.'}
    go.disabled=false};
  return box}
const watchers=[];let db=null,auth=null,opened=null;
const Team=window.Team={on,user:null,editor:!on,
  /* Connects, and resolves to the database. */
  open(){return opened||=(async()=>{await script(CDN+'app-compat.js');await Promise.all([script(CDN+'auth-compat.js'),script(CDN+'firestore-compat.js')]);
    firebase.initializeApp(CFG);db=firebase.firestore();auth=firebase.auth();
    auth.onAuthStateChanged(async u=>{let ok=false;if(u)for(const key of[u.emailVerified&&u.email?.toLowerCase(),u.uid])if(key&&!ok)try{ok=(await db.doc('editors/'+key).get()).exists}catch(e){}
      if(auth.currentUser!==u)return;Team.user=u?(u.email||'').replace('@'+CFG.authDomain,'')||'Someone':null;Team.editor=ok;tell()});
    return db})()},
  watch(f){watchers.push(f)},
  /* Asks how to sign in, or signs out. */
  login(){if(!auth)return;if(Team.user)return auth.signOut();const d=dialog();d.querySelector('form').reset();d.querySelector('[role=status]').textContent='';d.showModal()},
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
