import {getLocale} from './services/PajeLocale.js';
import {appUrl} from '/paje-ui/js/core/TriboOrigin.js';

const cover = document.createElement('dialog');
cover.setAttribute('aria-label','Tribo OS');
cover.style.cssText='position:fixed;inset:0;margin:0;padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;background:var(--paje-color-bg)';
const page = document.createElement('iframe');
page.title='Tribo OS';
page.style.cssText='width:100%;height:100%;border:0';
cover.append(page);
document.body.append(cover);
let lastActivity=Date.now(), idleMinutes=0;
let appearance=null
async function refreshAppearance(){
  if(location.protocol!=='http:')return
  try{
    const result=await fetch('/api/settings/panel/lock/appearance',{cache:'no-store'})
    if(result.ok)appearance=await result.json()
  }catch{}
}
page.addEventListener('load',()=>{
  if(cover.open && appearance)page.contentWindow.postMessage({type:'tribo:lock-view',appearance},location.origin)
})
function present(){
  endPause();
  if(cover.open)return;
  page.src='/app/paje/login/cover.html?lang='+encodeURIComponent(getLocale());
  cover.showModal();
}
async function show(){
  if(location.protocol==='https:'){
    await fetch('/api/session/lock',{method:'POST'});
    location.replace('/');
    return;
  }
  present();
  try{
    const result=await fetch('/api/session/lock',{method:'POST'});
    if(!result.ok && result.status!==401)throw Error();
  }catch{console.error('Tribo: falha ao revogar a sessão');}
}
async function resume(){
  const status=await fetch('/api/settings/policy',{cache:'no-store'});
  if(!status.ok)return;
  lastActivity=Date.now();
  cover.close();
  page.src='about:blank';
}
async function refreshPolicy(){
  void refreshAppearance()
  void readPause()
  try{
    const response=await fetch('/api/settings/policy',{cache:'no-store'});
    if(response.status===401){if(location.protocol==='https:')location.replace('/');else present();}
    if(response.ok)idleMinutes=Number((await response.json()).idle_minutes)||0;
  }catch{}
}
// The artwork runs without same-origin access. Only the desktop handles return and locking.
const localDesktop=location.origin==='http://127.0.0.1:8000';
const pauseAPI='/api/settings/panel/lock/pause';
let prefs,checking=false,delayUntil=0,reading=0;
async function readPause(){
  if(!localDesktop)return;
  const token=++reading;
  try{
    const r=await fetch(pauseAPI,{cache:'no-store'});
    const value=r.ok?await r.json():null;
    if(token===reading)prefs=value;
  }catch{if(token===reading)prefs=null}
}
const pause=document.createElement('dialog');
pause.setAttribute('aria-label','Pausa de trabalho');
pause.style.cssText=cover.style.cssText+';overflow:hidden;background:#10162f;cursor:none';
const art=document.createElement('iframe');
art.title='Pausa · Cidade das marés';
art.setAttribute('sandbox','allow-scripts');
art.tabIndex=-1;
art.style.cssText=page.style.cssText+';pointer-events:none;display:block';
const back=document.createElement('button');
back.className='paje-btn paje-btn-primary';
back.style.cssText='position:absolute;bottom:12%;left:50%;transform:translateX(-50%);padding:14px 24px;height:auto;border-radius:99px;font-size:16px;box-shadow:0 5px 28px #0005';
pause.append(art,back);
document.body.append(pause);
function reveal(){
  pause.style.cursor='auto';
  back.hidden=false;back.style.display='inline-flex';back.focus({preventScroll:true});
}
pause.addEventListener('cancel',e=>{e.preventDefault();reveal()});
for(const type of ['pointermove','pointerdown','keydown','touchstart','wheel']){
  pause.addEventListener(type,e=>{
    if(back.hidden&&e.type==='keydown')e.preventDefault();
    if(back.hidden)reveal();
  });
}
function endPause(){
  if(!pause.open)return;
  pause.close();art.src='about:blank';lastActivity=Date.now();
  if(cover.open)page.focus();
}
back.onclick=endPause;
async function startPause(test=false){
  if(!localDesktop||checking||cover.open||pause.open)return;
  checking=true;
  try{
    await readPause();
    if(!prefs?.installed||(!test&&!prefs.enabled))return;
    if(!test){
      const r=await fetch(pauseAPI+'/idle',{cache:'no-store'});
      if(!r.ok)throw Error('X11 indisponível');
      const idle=(await r.json()).milliseconds;
      const remaining=prefs.minutes*60000-idle;
      if(!Number.isFinite(idle)||remaining>0||Date.now()-lastActivity<prefs.minutes*60000){
        delayUntil=Date.now()+Math.max(1000,remaining||0);
        return;
      }
    }
    if(cover.open||pause.open)return;
    if(prefs.password)await show();
    if(prefs.password&&!cover.open)return;
    back.hidden=true;back.style.display='none';pause.style.cursor='none';
    back.textContent=cover.open?'Desbloquear sessão':'Voltar à sessão';
    art.src=appUrl('/app/tribo-os--41abbdce7d3d41998fb20832fb757ef0/cena.html');
    pause.showModal();
  }catch(e){delayUntil=Date.now()+30000;console.warn('Pausa indisponível',e)}
  finally{checking=false}
}

const observed=new WeakSet();
function observe(win){
  try{
    const doc=win.document;
    if(observed.has(doc))return;
    observed.add(doc);
    for(const type of ['pointermove','pointerdown','keydown','wheel','touchstart']){
      doc.addEventListener(type,()=>{lastActivity=Date.now()},{capture:true,passive:true});
    }
  }catch{}
}
function observeTree(win){
  observe(win);
  try{for(let i=0;i<win.frames.length;i++)observeTree(win.frames[i]);}catch{}
}
cover.addEventListener('cancel',event=>{event.preventDefault()});
window.addEventListener('paje:screen-cover',show);
window.addEventListener('message',event=>{
  if(event.origin!==location.origin)return;
  if(event.source===page.contentWindow && event.data?.type==='paje:resume'){resume();return;}
  if(event.data?.type==='paje:screen-cover')show();
  if(event.data?.type==='paje:idle-update'){delayUntil=0;refreshPolicy();}
  if(event.data?.type==='tribo:pause-test')void startPause(true);
});
refreshPolicy();
observe(window);
setInterval(()=>{
  observeTree(window);
  // A cross-origin app owns its input. Avoid interrupting an active user.
  const focused=document.activeElement;
  let external=false;
  if(focused instanceof HTMLIFrameElement){
    try{void focused.contentWindow.document;}catch{external=true;}
  }
  const now=Date.now(),elapsed=now-lastActivity;
  if(!cover.open&&!external&&idleMinutes>0&&elapsed>=idleMinutes*60000){void show();return}
  if(prefs?.enabled&&!pause.open&&!cover.open&&elapsed>=prefs.minutes*60000&&now>=delayUntil)void startPause();
},1000);
