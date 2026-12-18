const words = {
  pt:['Som','Saída','Microfone','Silenciar','Ativar som','Sem dispositivo','Áudio indisponível','Atualizar','Testar saída'],
  en:['Sound','Output','Microphone','Mute','Unmute','No device','Audio unavailable','Refresh','Test output'],
  es:['Sonido','Salida','Micrófono','Silenciar','Activar sonido','Sin dispositivo','Audio no disponible','Actualizar','Probar salida']
}

class TriboAudio extends HTMLElement {
  connectedCallback() {
    const language = (this.lang || document.documentElement.lang).slice(0,2)
    this.labels = words[language] || words.pt
    const [title,,,,,,,refresh] = this.labels
    this.innerHTML = `<style>
      tribo-audio {display:block;color:var(--paje-color-text);font-size:var(--paje-font-size-sm)}
      tribo-audio [popover] {max-height:calc(100dvh - 54px);overflow:auto;inset:42px 12px auto auto;width:min(330px,90vw);margin:0;padding:0;background:var(--paje-color-surface);color:inherit;border:1px solid var(--paje-color-border);border-radius:var(--paje-radius-lg)}
      tribo-audio section {background:var(--paje-color-surface-elevated);border-radius:var(--paje-radius-lg);padding:16px;display:grid;gap:12px;margin-bottom:12px}
      tribo-audio [popover] section {margin:0;border-radius:0}
      tribo-audio label,tribo-audio .controls {display:flex;align-items:center;gap:10px;justify-content:space-between}
      tribo-audio input[type=range] {flex:1;min-width:0;accent-color:var(--paje-color-primary);cursor:pointer}
      tribo-audio select {width:100%;min-width:0;color-scheme:inherit}
      tribo-audio output {font-variant-numeric:tabular-nums}
      tribo-audio [role=status]:not(:empty){display:block;padding:12px}
    </style>`
    this.panel = document.createElement('div')
    this.append(this.panel)
    this.panel.innerHTML = '<div data-list></div><span role="status"></span>'
    if (this.hasAttribute('tray')) {
      this.panel.popover = 'auto'
      const trigger = document.createElement('button')
      trigger.className = 'paje-tray-btn'
      trigger.title = title
      trigger.setAttribute('aria-label',title)
      trigger.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 9h4l5-4v14l-5-4H3z"/><path data-wave d="M16 8q4 4 0 8M19 5q7 7 0 14"/></svg>'
      trigger.popoverTargetElement = this.panel
      this.prepend(trigger)
      this.refresh()
      this.panel.ontoggle = e=>{if(e.newState==='open') this.refresh()}
    } else {
      const button = document.createElement('button')
      button.className='paje-btn'
      button.textContent=refresh
      button.onclick=()=>this.refresh()
      this.append(button)
      this.refresh()
    }
  }

  async refresh(change) {
    if(this.busy) return
    this.busy=true
    const status=this.panel.querySelector('[role=status]')
    const list=this.panel.querySelector('[data-list]')
    list.inert=true
    status.textContent=list.children.length?'':'…'
    try {
      const r=await fetch('/api/audio',{cache:'no-store',signal:AbortSignal.timeout(10000),
        method:change?'POST':'GET',headers:{'Content-Type':'application/json'},body:JSON.stringify(change)})
      if(!r.ok) throw Error()
      const devices=await r.json()
      list.replaceChildren(...['sink','source'].map(kind=>this.card(kind,devices.filter(d=>d.kind===kind))))
      status.textContent=''
      const wave=this.querySelector('[data-wave]')
      const out=devices.find(d=>d.kind==='sink' && d.default)
      if(wave) wave.setAttribute('d',out?.mute || !out?.volume?'M16 9l6 6m0-6l-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14')
    } catch {list.replaceChildren();status.textContent=this.labels[6]}
    finally {this.busy=false;list.inert=false}
  }

  card(kind,devices) {
    const card=document.createElement('section')
    const title=this.labels[kind==='sink'?1:2]
    const current=devices.find(d=>d.default) || devices[0]
    if(!current){card.textContent=title+' · '+this.labels[5];return card}
    card.innerHTML=`<label><strong>${title}</strong><output>${current.volume}%</output></label>
      <select class="paje-input" aria-label="${title}"></select>
      <div class="controls"><input type="range" min="0" max="100" aria-label="${title}" value="${current.volume}">
      <button class="paje-btn" aria-pressed="${current.mute}">${this.labels[current.mute?4:3]}</button></div>`
    const select=card.querySelector('select')
    for(const d of devices) {
      const state = d.connected==null ? '' : d.connected ? ' ✓' : " (?)"
      const option = new Option(d.label+state,d.name,false,d===current)
      select.add(option)
    }
    select.onchange=()=>this.refresh({kind,name:select.value,default:true})
    const slider=card.querySelector('input')
    slider.oninput=()=>card.querySelector('output').value=slider.value+'%'
    slider.onchange=()=>this.refresh({kind,name:current.name,volume:Number(slider.value)})
    card.querySelector('button').onclick=()=>this.refresh({kind,name:current.name,mute:!current.mute})
    return card
  }
}
customElements.define('tribo-audio',TriboAudio)
