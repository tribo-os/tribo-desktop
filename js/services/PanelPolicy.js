import {appOrigin} from '/paje-ui/js/core/TriboOrigin.js'
export const policy = {usage:false,recent:false}
const permissions = new Map()
const style=document.createElement('style')
document.head.append(style)

const chat='tribo-os--f52ad22f99aa4c2f8925fe9708d228cc'
const music='tribo-os--26ae2bf23b624141ad2f3f7a54d108c6'
const managedId=url=>{
 const target=new URL(url,location.href)
 if(target.origin!==location.origin&&target.origin!==appOrigin())return
 const path=target.pathname
 if(path.startsWith('/app/paje/chat/'))return chat
 return [chat,music].find(id=>path.startsWith('/app/'+id+'/'))
}

export function mediaPolicy(url){
 const id=managedId(url)
 const access=permissions.get(id)
 return ['microphone','camera'].map(key=>{
   if(!id)return key+" 'self'"
   if(access?.[key]!==true||id===music&&key==='camera')return key+" 'none'"
   return new URL(url,location.href).origin===location.origin?key+" 'self'":key
 }).join('; ')
}

let sequence=0
async function refreshMedia(){
 const version=++sequence
 const response=await fetch('/api/settings/panel/permissions',{cache:'no-store'})
 if(!response.ok)throw Error('Permissões indisponíveis')
 const apps=await response.json()
 const updates=new Map(apps.map(app=>[app.id,app.access]))
 if(version!==sequence)return false
 permissions.clear()
 updates.forEach((access,id)=>permissions.set(id,access))
 window.dispatchEvent(new Event('tribo:media-policy'))
 for(const frame of document.querySelectorAll('.paje-window iframe[src]')){
   if(!managedId(frame.src))continue
   const allow=mediaPolicy(frame.src)
   if(frame.getAttribute('allow')===allow)continue
   frame.setAttribute('allow',allow)
   // A política de captura vale na navegação. Descarregar o documento encerra as faixas ativas.
   frame.src=frame.src
 }
 return true
}

export const canRecordMusic=()=>permissions.get(music)?.microphone===true
export async function checkMusic(){
 try{return await refreshMedia()&&canRecordMusic()}
 catch{return false}
}
let revision=0
async function refresh(){
 const current=++revision
 const get=async key=>{
   const response=await fetch('/api/settings/panel/'+key,{cache:'no-store'})
   if(!response.ok)throw Error('Política indisponível')
   return response.json()
 }
 try{
  const prefs=await get('privacy')
  if(current!==revision)return
  Object.assign(policy,prefs)
  const historyKey='tribo_recent_revision'
  if(!policy.usage||prefs.history_revision&&localStorage.getItem(historyKey)!==prefs.history_revision){
   localStorage.removeItem('paje_native_recent')
   if(prefs.history_revision)localStorage.setItem(historyKey,prefs.history_revision)
  }
  style.textContent=[
   prefs.motion?'*,*::after,*::before{transition-duration:0s!important;animation-duration:.01ms!important;animation-iteration-count:1!important}':'',
   prefs.focus?':focus-visible{outline:3px solid currentColor!important}':'',
   prefs.underline?'a{text-decoration:underline!important}':''
  ].join('\n')
 }catch(e){
   if(current!==revision)return
   policy.usage=false
   policy.recent=false
   console.warn('Preferências do desktop',e.message)}
}
function updatePolicy(){
 refresh()
 refreshMedia().catch(e=>console.warn('Política de captura',e.message))
}
if(location.pathname.startsWith('/app/paje/')){
 window.addEventListener('tribo:policy-refresh',updatePolicy)
 updatePolicy()
 window.addEventListener('message',event=>{
  if(event.origin===location.origin&&event.data?.type==='tribo:panel-policy')updatePolicy()
 })
 window.addEventListener('focus',updatePolicy)
}
