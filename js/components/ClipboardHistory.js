// Histórico por sessão. Não transmite textos pelo EventBus, rede ou armazenamento.
const documents=new WeakSet()
const items=[]
let enabled=false
let openPanel=null
const locked=()=>document.querySelector('dialog.session-lock[open],dialog[open] iframe[title="Tribo"]')
const styles=`
:host{color:var(--paje-color-text);font:var(--paje-font-size-sm,14px)/1.45 var(--paje-font-sans,system-ui)}
*{box-sizing:border-box}dialog{color:inherit;padding:16px;width:min(440px,95vw);border-radius:var(--paje-radius-lg,15px);border:1px solid var(--paje-color-border);background:var(--paje-color-surface-elevated,var(--paje-color-bg));box-shadow:var(--paje-shadow-lg);overflow:auto;max-height:85vh}
dialog::backdrop{background:#0004}
header,footer,label,nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header,footer{justify-content:space-between}
b{font-size:1.1em}button,select{font:inherit;color:inherit;border:1px solid var(--paje-color-border);background:var(--paje-color-surface);border-radius:9px;cursor:pointer;padding:7px 11px}
button:hover,button:focus-visible{background:var(--paje-color-surface-hover)}button:disabled{opacity:.55}
p,small{color:var(--paje-color-text-muted)}section{margin:12px 0;max-height:40vh;overflow:auto}
section label{padding:10px 5px;cursor:pointer;border-bottom:1px solid var(--paje-color-border)}
span{flex:1;white-space:pre-wrap;overflow-wrap:anywhere;max-height:6em;overflow:auto}
input{accent-color:var(--paje-color-primary)}label:has(:checked){background:color-mix(in srgb,var(--paje-color-primary) 10%,transparent)}
footer button:last-child{font-weight:600;color:var(--paje-color-primary)}
[role=status]{margin:8px 0}nav{margin-top:12px}
`
function field(event){
 const el=event.composedPath()[0]
 if(!el?.matches?.('textarea,input:is([type=text],[type=search],[type=url],[type=tel],:not([type]))')||el.disabled||el.readOnly)return
 if(el.matches('[autocomplete*=password],[autocomplete=one-time-code],[autocomplete^=cc-]')||el.closest('form:has(input[type=password]),dialog:has(input[type=password]),[data-private]'))return
 return el
}

function remember(text){
 if(!enabled||!text||text.length>65536||locked())return
 const index=items.indexOf(text)
 if(index>=0)items.splice(index,1)
 items.unshift(text)
 items.length=Math.min(30,items.length)
}

function capture(event){
 if(!event.isTrusted||!enabled||openPanel)return
 const el=field(event)
 if(!el)return
 const text=el.value.slice(el.selectionStart,el.selectionEnd)
 if(!event.defaultPrevented)remember(text)
}

function insert(target,text,start,end){
 if(!target.isConnected||target.readOnly||target.disabled)throw Error('O campo deixou de estar disponível.')
 if(target.maxLength>=0&&target.value.length-end+start+text.length>target.maxLength)throw Error('O texto ultrapassa o limite do campo.')
 target.focus()
 target.setSelectionRange(start,end)
 const doc=target.ownerDocument
 if(!doc.execCommand('insertText',false,text)){
  target.setRangeText(text,start,end,'end')
  target.dispatchEvent(new Event('input',{bubbles:true,composed:true}))
 }
}

export function showHistory(target=null,point=null){
 if(locked())return
 openPanel?.close()
 const start=target?.selectionStart,end=target?.selectionEnd,original=target?.value
 const host=document.createElement('div')
 const ui=host.attachShadow({mode:'open'})
 ui.innerHTML='<style>'+styles+'</style><dialog><header><b>Área de transferência</b><button aria-label="Fechar">×</button></header><nav></nav><main><p>Até 30 textos copiados ou recortados em campos do Tribo nesta sessão. Evite guardar dados confidenciais.</p><label><input type="checkbox"> Ativar histórico de texto</label><section></section><footer><button>Limpar</button><select aria-label="Separador"><option value="line">Nova linha</option><option value="space">Espaço</option><option value="none">Sem separador</option></select><button></button></footer></main><div role="status"></div></dialog>'
 document.body.append(host)
 const get=sel=>ui.querySelector(sel)
 const dialog=openPanel=get('dialog'),list=get('section'),status=get('[role=status]')
 const apply=get('footer button:last-child'),toggle=get('input'),selected=new Set()
 dialog.onclose=()=>{host.remove();if(openPanel===dialog)openPanel=null}
 get('header button').onclick=()=>dialog.close()
 toggle.checked=enabled
 const update=()=>{
  apply.disabled=!selected.size
  apply.textContent=(target?'Colar':'Copiar')+' ('+selected.size+')'
  const positions=[...selected]
  for(const [i,label] of [...list.querySelectorAll('label')].entries()){
   label.querySelector('small').textContent=selected.has(items[i])?String(positions.indexOf(items[i])+1):''
  }
 }
 const render=()=>{
  selected.clear()
  list.replaceChildren()
  if(!items.length)list.textContent=enabled?'Copie ou recorte um texto para começar.':'Histórico desativado.'
  for(const text of items){
   const label=document.createElement('label')
   label.innerHTML='<input type="checkbox"><span></span><small></small>'
   label.querySelector('span').textContent=text
   label.querySelector('input').onchange=e=>{
    if(e.target.checked)selected.add(text)
    else selected.delete(text)
    update()
   }
   list.append(label)
  }
  update()
 }
 toggle.onchange=()=>{enabled=toggle.checked;items.length=0;render()}
 get('footer button').onclick=()=>{items.length=0;render()}
 async function deliver(current){
  try{
   const separator={line:'\n',space:' ',none:''}[get('select').value]
   const text=current?await navigator.clipboard.readText():[...selected].join(separator)
   if(!text)throw Error('Nenhum texto para colar.')
   if(!dialog.open||locked())return
   if(!target)await navigator.clipboard.writeText(text)
   else{
    if(target.value!==original)throw Error('O campo mudou. Abra o histórico novamente.')
    dialog.close()
    insert(target,text,start,end)
   }
   dialog.close()
  }catch(error){
   if(!dialog.open)dialog.showModal()
   status.textContent=error.name==='NotAllowedError'?'O navegador bloqueou a leitura. Use Ctrl+V.':error.message
  }
 }
 apply.onclick=()=>deliver(false)
 if(target){
  get('nav').innerHTML='<button>Colar · Ctrl+V</button><button>Histórico de colagem ▾</button>'
  get('nav button').onclick=()=>deliver(true)
  if(start!==end){
   for(const cut of [true,false]){
    const button=document.createElement('button')
    button.textContent=cut?'Recortar':'Copiar'
    button.onclick=async()=>{
     try{
      const text=original.slice(start,end)
      await navigator.clipboard.writeText(text)
      if(!dialog.open||locked())return
      remember(text)
      dialog.close()
      if(cut&&target.value===original)insert(target,'',start,end)
     }catch{status.textContent='Não foi possível copiar a seleção.'}
    }
    get('nav').prepend(button)
   }
  }
  if(point){
   get('main').hidden=true
   get('nav').onpointerover=event=>{
    if(event.target.textContent.startsWith('Colar'))get('main').hidden=false
   }
  }
  get('nav button:last-child').onclick=()=>{get('main').hidden=!get('main').hidden}
 }
 if(point){
  dialog.style.position='fixed'
  dialog.style.margin='0'
  dialog.style.left=Math.max(6,Math.min(point.x,innerWidth-450))+'px'
  dialog.style.top=Math.max(6,Math.min(point.y,innerHeight*.12))+'px'
 }
 render()
 dialog.showModal()
}

function bind(doc){
 if(!doc||documents.has(doc))return
 documents.add(doc)
 for(const type of ['copy','cut'])doc.addEventListener(type,capture)
 doc.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.shiftKey&&event.code==='KeyV'&&!event.defaultPrevented){
   const target=field(event)
   if(!target&&(doc!==document||event.composedPath()[0]?.matches?.('input,textarea')))return
   event.preventDefault()
   showHistory(target)
  }
 })
 doc.addEventListener('contextmenu',event=>{
  const target=field(event)
  if(!enabled||!target||event.defaultPrevented||event.shiftKey||openPanel)return
  event.preventDefault()
  const frame=doc.defaultView.frameElement?.getBoundingClientRect()
  showHistory(target,{x:event.clientX+(frame?.left||0),y:event.clientY+(frame?.top||0)})
 })
 doc.addEventListener('load',event=>{
  if(event.target.tagName==='IFRAME')bind(event.target.contentDocument)
 },true)
 for(const frame of doc.querySelectorAll('iframe'))bind(frame.contentDocument)
}
bind(document)
const clear=()=>{items.length=0;enabled=false;openPanel?.close()}
window.addEventListener('pagehide',clear)
new MutationObserver(()=>{if(locked())clear()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']})
