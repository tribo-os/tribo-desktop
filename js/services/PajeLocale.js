import {applyAppearance} from '/paje-ui/js/core/Appearance.js'
import {postToFrame} from '/paje-ui/js/core/TriboOrigin.js'
import {desktopState} from './DesktopState.js';
// Idioma global, compartilhado com os aplicativos registrados no desktop.
export const locales = Object.freeze({'pt-BR':'Português (Brasil)','en-US':'English','es-ES':'Español'});
export function normalizeLocale(value) {
  return Object.hasOwn(locales,value) ? value : 'pt-BR';
}
export function getLocale() {
  return normalizeLocale(localStorage.getItem('saciLocale'));
}
export function setLocale(value) {
  const locale=normalizeLocale(value);
  localStorage.setItem('saciLocale',locale);
  document.documentElement.lang=locale;
  window.dispatchEvent(new CustomEvent('paje:locale-change',{detail:locale}));
  return locale;
}
document.documentElement.lang=getLocale();

let appearance
function updateAppearance(profile){
  if(!profile)return
  appearance=profile
  if(desktopState.get('theme')!==profile.theme)desktopState.set('theme',profile.theme)
  applyAppearance(document,profile,profile.theme)
  for(const frame of document.querySelectorAll('.paje-windows iframe'))notify(frame)
}
if(location.pathname.startsWith('/app/paje/')||location.pathname.startsWith('/desktop')){
  window.addEventListener('tribo:appearance',e=>updateAppearance(e.detail))
  fetch('/api/settings/controls/appearance',{cache:'no-store'}).then(r=>r.ok?r.json():null)
    .then(p=>{if(!appearance&&p)updateAppearance({...p,theme:desktopState.get('theme')})})
    .catch(e=>console.warn('Tribo appearance',e.message))
  desktopState.subscribe('theme',()=>{
    if(appearance)applyAppearance(document,appearance,desktopState.get('theme'))
  })
}
let typography
let revision=0
function styleDocument(doc){
  if(!typography || !doc?.documentElement)return
  const root=doc.documentElement
  for(const [id,name] of typography.downloads){
    if(!doc.defaultView || doc.getElementById('face-'+id))continue
    const style=doc.createElement('style')
    style.id='face-'+id
    style.textContent='@font-face{font-family:'+JSON.stringify(name)+';src:url("/paje-ui/fonts/'+id+'/regular.ttf");font-display:swap}'
    doc.head?.append(style)
  }
  root.style.setProperty('--paje-font-sans',typography.sans)
  root.style.setProperty('--paje-font-mono',typography.mono)
  root.style.fontSize=typography.scale+'%'
  if(doc.body)doc.body.style.fontFamily='var(--paje-font-sans)'
}
async function loadTypography(){
  const id=++revision
  try{
    const result=await fetch('/api/settings/controls/fonts',{cache:'no-store'})
    if(!result.ok)return
    const {profile,catalog}=await result.json()
    if(id!==revision)return
    const downloads=[profile.sans,profile.mono].filter(key=>/^gf-[a-f0-9]{24}$/.test(key)).map(key=>[key,catalog[key].name])
    typography={downloads,sans:JSON.stringify(catalog[profile.sans].name)+', system-ui, sans-serif',
      mono:JSON.stringify(catalog[profile.mono].name)+', monospace',scale:profile.scale}
    styleDocument(document)
    for(const frame of document.querySelectorAll('.paje-windows iframe'))notify(frame)
  }catch(error){console.warn('Tribo fonts',error.message)}
}
window.addEventListener('tribo:fonts',loadTypography)
if(location.pathname.startsWith('/app/paje/')||location.pathname.startsWith('/desktop'))loadTypography()

function appKey(url) {
  if (url.pathname.startsWith('/terminal/')) return 'terminal';
  const match=url.pathname.match(/^\/(?:live\/)?app\/([a-z][a-z0-9-]*)\//);
  return match?.[1] || '';
}
export function notify(frame) {
  if (!frame?.src) return;
  const url=new URL(frame.src,location.href);
  if (!['http:','https:'].includes(url.protocol)) return;
  if(url.origin===location.origin && frame.contentDocument?.documentElement){
    if(appearance)applyAppearance(frame.contentDocument,appearance,desktopState.get("theme"))
    styleDocument(frame.contentDocument)
    const root=frame.contentDocument.documentElement;
    root.dataset.theme=desktopState.get('theme');
    root.style.colorScheme=root.dataset.theme==='light'?'light':'dark';
  }
  const key=appKey(url);
  const override=key ? localStorage.getItem('paje.locale.'+key) || '' : '';
  postToFrame(frame,{type:'paje:locale',locale:getLocale(),override});
  postToFrame(frame,{type:'paje:tema',appearance,typography,theme:desktopState.get('theme'),lang:getLocale()});
}
new MutationObserver(()=>{for(const frame of document.querySelectorAll('.paje-windows iframe')) notify(frame)}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
window.addEventListener('paje:locale-change',()=>{
  for(const frame of document.querySelectorAll('.paje-windows iframe')) notify(frame);
});
window.addEventListener('message',event=>{
  if(!['paje:locale-request','paje:locale-override','paje:theme-request','paje:theme-change'].includes(event.data?.type)) return;
  const frame=[...document.querySelectorAll('.paje-windows iframe')].find(f=>f.contentWindow===event.source);
  if(!frame) return;
  const url=new URL(frame.src,location.href);
  if(url.origin!==event.origin) return;
  if(event.data.type==='paje:theme-change'){
    // Only the standard app theme toggles may request a desktop-wide change.
    if(!['saci'].includes(appKey(url)) && url.pathname!='/loja/')return;
    if(!['dark','light'].includes(event.data.theme))return;
    desktopState.set('theme',event.data.theme);
  }
  if(event.data.type==='paje:locale-override') {
    const key=appKey(url), value=event.data.locale;
    if(!key || (value!=='' && !Object.hasOwn(locales,value))) return;
    if(value) localStorage.setItem('paje.locale.'+key,value);
    else localStorage.removeItem('paje.locale.'+key);
  }
  notify(frame);
});
