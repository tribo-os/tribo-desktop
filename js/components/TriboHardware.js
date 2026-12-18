// Physical console only. A remote browser cannot confirm the TV or speakers.
const labels = {
  pt:['Imagem e som','A imagem está inteira e estável?','Manter imagem','Tentar outro modo','Sem confirmação, o Tribo tentará outro modo ou reiniciará em vídeo básico.','Saída de áudio','Tocar teste','Ouvi o som','Próxima saída','Pular','Reduza o volume antes de testar. A saída anterior será mantida se você não confirmar.','Vídeo básico ativo','A tela não foi confirmada. Confira o cabo e a entrada do monitor.','Tentar o driver no próximo boot','Fechar','O teste falhou. Verifique a conexão.','Teste agendado para o próximo boot.'],
  en:['Picture and sound','Is the whole picture visible and stable?','Keep picture','Try another mode','Without confirmation, Tribo will try another mode or restart with basic video.','Audio output','Play test','I heard it','Next output','Skip','Lower the volume before testing. Without confirmation the previous output is kept.','Basic video active','Display not confirmed. Check the cable and monitor input.','Retry driver on next boot','Close','Test failed. Check the connection.','Test scheduled for next boot.'],
  es:['Imagen y sonido','¿La imagen está completa y estable?','Conservar imagen','Probar otro modo','Sin confirmación, Tribo probará otro modo o reiniciará con vídeo básico.','Salida de audio','Reproducir prueba','Oí el sonido','Siguiente salida','Omitir','Baja el volumen antes de probar. Sin confirmación se conserva la salida anterior.','Vídeo básico activo','Pantalla sin confirmar. Comprueba el cable y la entrada.','Probar controlador al reiniciar','Cerrar','Prueba fallida. Comprueba la conexión.','Prueba programada para el próximo inicio.']
}

async function call(path,params={},body){
  const result=await fetch(path+'?'+new URLSearchParams(params),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:AbortSignal.timeout(6500)
  })
  if(!result.ok)throw Error(String(result.status))
  return result.json()
}

export async function checkHardware(){
  const words=labels[document.documentElement.lang.slice(0,2)]||labels.pt
  const dialog=document.createElement('dialog')
  dialog.className='tribo-av'
  dialog.innerHTML=`<style>
    .tribo-av{width:min(440px,86vw);padding:22px;background:var(--paje-color-surface);color:var(--paje-color-text);border:1px solid var(--paje-color-border);border-radius:var(--paje-radius-lg);box-shadow:var(--paje-shadow-lg);margin:auto}
    .tribo-av::backdrop{background:#0006}
    .tribo-av strong{font-size:1.15rem}
    .tribo-av small{float:right;font-variant-numeric:tabular-nums;color:var(--paje-color-primary)}
    .tribo-av p{margin:14px 0}
    .tribo-av footer{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
    .tribo-av output{font-size:.9rem;color:var(--paje-color-text-muted)}
    .tribo-av button:first-child{background:var(--paje-color-primary);color:#111}
  </style><small></small><strong></strong><p></p><output role="status"></output><footer></footer>`
  const get=sel=>dialog.querySelector(sel)
  const footer=get('footer')
  let timer,revision=0
  dialog.oncancel=e=>e.preventDefault()
  function close(){
    revision++
    clearInterval(timer)
    dialog.close()
    dialog.remove()
  }
  function show(title,description,help,seconds,expire){
    const id=++revision
    clearInterval(timer)
    footer.inert=false
    footer.replaceChildren()
    get('strong').textContent=title
    get('p').textContent=description
    get('output').textContent=help
    get('small').textContent=''
    if(!dialog.open){document.body.append(dialog);dialog.showModal()}
    if(!seconds)return
    const end=performance.now()+seconds*1000
    const tick=()=>{
      const left=Math.ceil((end-performance.now())/1000)
      get('small').textContent=Math.max(0,left)+' s'
      if(left<=0 && revision===id){clearInterval(timer);expire()}
    }
    timer=setInterval(tick,200)
    tick()
  }
  function button(index,action){
    const el=document.createElement('button')
    el.className='paje-btn'
    el.textContent=words[index]
    el.onclick=async()=>{
      const id=revision
      footer.inert=true
      try{await action()}
      catch{if(id===revision)get('output').textContent=words[15]}
      finally{if(id===revision)footer.inert=false}
    }
    footer.append(el)
    return el
  }
  async function sound(checkOnly=false){
    const response=await fetch('/api/audio',{cache:'no-store'})
    if(!response.ok)return close()
    const devices=(await response.json()).filter(d=>d.kind==='sink')
    if(checkOnly){
      const connected=devices.filter(d=>d.connected===true)
      const current=devices.find(d=>d.default)
      if(connected.length!==1 || !current || current.connected===true || !/HDMI/i.test(current.label))return close()
    }
    const score=d=>d.connected===true?2:d.default?1:0
    devices.sort((a,b)=>score(b)-score(a))
    let i=0
    function next(){
      const device=devices[i++]
      if(!device)return close()
      show(words[5],device.label+' · '+device.volume+'%',words[10],20,next)
      button(6,async()=>{
        await call('/api/hardware/tone',{name:device.name})
        keep.disabled=false
      })
      const keep=button(7,async()=>{
        await call('/api/audio',{}, {kind:'sink',name:device.name,default:true})
        close()
      })
      keep.disabled=true
      button(8,next)
      button(9,close)
    }
    next()
  }
  async function poll(){
    const state=await call('/api/hardware/boot')
    if(state.stage==='done')return close()
    if(state.stage==='check-audio')return sound(true)
    if(state.stage==='basic'){
      show(words[11],words[12],'')
      button(13,async()=>{
        await call('/api/hardware/retry')
        get('output').textContent=words[16]
        footer.firstChild.disabled=true
      })
      button(14,close)
      return
    }
    if(state.stage!=='video'||!state.left){
      setTimeout(()=>poll().catch(close),1000)
      return
    }
    const details=state.screens.map(s=>s.saida+' · '+s.modo+' · '+s.hz+' Hz').join(' / ')
    show(words[1],details,words[4],state.left,()=>poll().catch(close))
    button(2,async()=>{
      await call('/api/hardware/video',{token:state.token,keep:true})
      close()
      await sound()
    })
    const reject=button(3,async()=>{
      await call('/api/hardware/video',{token:state.token,keep:false})
      close()
      await poll()
    })
    if(state.second)reject.textContent=({en:'Restart with basic video',es:'Reiniciar con vídeo básico'})[document.documentElement.lang.slice(0,2)]||'Reiniciar em vídeo básico'
  }
  await poll()
}

if(location.origin==='http://127.0.0.1:8000'){
  window.addEventListener('load',()=>checkHardware().catch(e=>console.warn('Tribo AV',e.message)),{once:true})
}
