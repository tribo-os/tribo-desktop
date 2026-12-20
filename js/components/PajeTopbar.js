import {openRecorder} from '../services/ScreenRecorder.js?v=4';
import {showHistory} from './ClipboardHistory.js';
import './TriboAudio.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { windows } from '../services/WindowManager.js';
import { getLocale, setLocale } from '../services/PajeLocale.js';
import { appById, nativeById } from '../services/AppRegistry.js';
import { desktopState } from '../services/DesktopState.js';
import { monitor } from '../services/SystemMonitor.js';
import './PajeCamera.js';
import '../services/MediaActivity.js';
import { setupTesseractCanvas, projectTesseract, drawTesseractEdges } from './PajeTopFan.js';

const menus={
  'loja':[['catalogo','Explorar'],['ports','Ports do FreeBSD'],['instalados','Instalados'],['componentes','Componentes']],
  'web-saci':[['new-tab','Nova aba'],['new-folder','Nova pasta'],['refresh','Atualizar'],['home','Workspace'],['downloads','Downloads']],
  'terminal':[['new-session','Nova sessão'],['assistant','Assistente'],['preferences','Preferências']],
  'web-discos':[['partitions','Partições'],['analysis','Análise'],['cleanup','Limpeza']],
};
const desktopNames={'pt-BR':'Tribo','en-US':'Tribo','es-ES':'Tribo'};
class PajeTopbar extends HTMLElement {
  connectedCallback() {
    this.registeredMenus=new Map();
    this.innerHTML=`<header class="paje-topbar"><div class="paje-topbar-left"><div class="paje-topbar-focus" aria-live="polite"><img hidden alt=""><span></span></div><nav class="paje-topbar-menu" aria-label="Menu do aplicativo"></nav></div><button type="button" class="paje-topbar-relief is-tesseract" id="paje-topfan-open" title="Menu Radial Tribo (Tesseract)" aria-label="Menu Radial Tribo"><canvas id="paje-topbar-tesseract" width="44" height="44"></canvas></button><div class="paje-topbar-right"><div class="paje-privacy" aria-live="polite" hidden></div>        <div class="paje-tray"><button type="button" class="paje-tray-btn" id="paje-camera-toggle" title="Câmera" aria-label="Câmera" aria-expanded="false"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3"/></svg></button>
          <div role="group" aria-label="Assistentes de IA" style="display:flex;align-items:center;gap:2px">
            ${[['muse','Muse da Meta','png'], ['claude','Claude','png'], ['chatgpt','ChatGPT','svg'], ['gemini','Gemini','svg']].map(([id,name,format]) =>
              `<button type="button" class="paje-tray-btn" data-assistente="${id}" title="${name} · abrir ou recolher" aria-label="${name} · abrir ou recolher"><img src="/app/paje/icons/assistentes/${id}.${format}" width="18" height="18" alt="" /></button>`).join('')}
          </div>
          <button type="button" class="paje-tray-btn" id="paje-record" title="Gravação (F12)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/></svg>
            <span>Gravação</span>
          </button>

          <div class="paje-tray-meters" id="paje-tray-meters" title="Uso da máquina">
            <span class="paje-meter"><i id="paje-meter-cpu"></i></span>
            <span class="paje-meter"><i id="paje-meter-ram"></i></span>
          </div>

          <button type="button" class="paje-tray-btn" id="paje-settings-btn" title="Configurações do Sistema (Ctrl+,)">
            <paje-symbol name="config" size="15"></paje-symbol>
          </button>

          <button type="button" class="paje-tray-btn" id="paje-show-desktop" title="Mostrar a área de trabalho">
            <paje-symbol name="collapse" size="15"></paje-symbol>
          </button>

          <tribo-audio tray></tribo-audio>
          <button type="button" class="paje-tray-btn" id="tribo-clipboard" title="Área de transferência · Ctrl+Shift+V" aria-label="Área de transferência"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12h8M8 16h6"/></svg></button>
          <button type="button" class="paje-tray-btn" id="tribo-theme"><paje-symbol name="theme" size="16"></paje-symbol></button>
          <div class="paje-clock" id="paje-clock">
            <strong id="paje-time">--:--</strong>
            <span id="paje-date">—</span>
          </div>
          <button type="button" class="paje-tray-btn paje-power-btn" id="paje-power" aria-expanded="false" title="Sair" aria-label="Sair"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v9M6.2 5.5a8 8 0 1 0 11.6 0"/></svg><span>Sair</span></button>
        </div></div></header><div class="paje-power-popup" hidden role="group" aria-label="Sair"><button type="button" data-power-action="lock"></button><button type="button" data-power-action="switch"></button><button type="button" data-power-action="shutdown">Desligar</button><button type="button" data-power-action="restart">Reiniciar</button><button type="button" data-power-cancel>Cancelar</button><p role="status" hidden></p></div><div class="paje-camera-popup" hidden><paje-camera></paje-camera></div><paje-top-fan></paje-top-fan>`;
    this.querySelector('#tribo-clipboard').onclick=()=>showHistory();
    const toggle=this.querySelector('#tribo-theme');
    const labelTheme=()=>{
      const labels={'pt-BR':['Usar tema claro','Usar tema escuro'],'en-US':['Use light theme','Use dark theme'],'es-ES':['Usar tema claro','Usar tema oscuro']};
      toggle.querySelector('paje-symbol').setAttribute('name',desktopState.get('theme')==='light'?'sun':'theme');
      toggle.title=labels[getLocale()][desktopState.get('theme')==='dark'?0:1];
      toggle.setAttribute('aria-label',toggle.title);
    };
    toggle.onclick=()=>desktopState.set('theme',desktopState.get('theme')==='dark'?'light':'dark');
    desktopState.subscribe('theme',labelTheme);
    window.addEventListener('paje:locale-change',labelTheme);
    labelTheme();
    this.sync=()=>{
      const win=windows.windows.find(w=>w.id===windows.activeId&&!w.minimized);
      const app=win&&(appById(win.appId)||nativeById(win.appId));
      const title=app?.name||win?.title||desktopNames[getLocale()];
      this.querySelector('.paje-topbar-focus span').textContent=title;
      const img=this.querySelector('.paje-topbar-focus img');
      const icons={'web-saci':'files.svg',terminal:'terminal.svg','web-discos':'discos.svg',loja:'store.svg','externo-firefox':'firefox.png'};
      const icon=app?.logo||(icons[win?.appId]&&'/app/paje/icons/system/apps/'+icons[win.appId]);
      img.hidden=!icon;
      if(icon)img.src=icon;else img.removeAttribute('src');
      const nav=this.querySelector('.paje-topbar-menu');
      nav.replaceChildren();
      for(const [id,label] of this.registeredMenus.get(win?.id)||menus[win?.appId]||[]){
        const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>this.dispatchMenu(win,id);nav.append(button);
      }
    };
    window.addEventListener('message',event=>{
      if(event.data?.type!=='paje:menu-register'||!Array.isArray(event.data.items))return;
      const frame=[...document.querySelectorAll('.paje-windows iframe')].find(f=>f.contentWindow===event.source);
      if(!frame||new URL(frame.src,location.href).origin!==event.origin)return;
      const id=frame.closest('.paje-window')?.dataset.window;
      if(!id||!windows.find(id))return;
      const items=event.data.items.slice(0,16).filter(item=>item&&typeof item.id==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(item.id)&&typeof item.label==='string').map(item=>[item.id,item.label.slice(0,64)]);
      this.registeredMenus.set(id,items);this.sync();
    });
    globalEventBus.on('paje:windows',()=>{for(const id of this.registeredMenus.keys())if(!windows.find(id))this.registeredMenus.delete(id);this.sync();});
    globalEventBus.on('paje:nativos',this.sync);
    window.addEventListener('paje:locale-change',()=>{this.sync();this.syncClock();});
    for(const button of this.querySelectorAll('[data-assistente]'))button.onclick=()=>{
      location.replace('#paje-assistente='+button.dataset.assistente+'-'+Date.now());
      setTimeout(()=>{if(location.hash.startsWith('#paje-assistente='))history.replaceState(null,'',location.pathname+location.search);},180);
    };
    const topfanBtn = this.querySelector('#paje-topfan-open');
    topfanBtn.onclick = () => window.dispatchEvent(new Event('paje:top-fan-toggle'));
    const tessCanvas = this.querySelector('#paje-topbar-tesseract');
    if (tessCanvas) {
      const tessCtx = setupTesseractCanvas(tessCanvas, 44);
      const palette = [
        [243, 181, 63],  // Amarelo
        [59, 130, 246],  // Azul
        [168, 85, 247],  // Roxo
        [34, 197, 94],   // Verde
        [239, 68, 68],   // Vermelho
      ];
      const cycleColor = t => {
        const speed = t * 0.45;
        const idx = Math.floor(speed) % palette.length;
        const next = (idx + 1) % palette.length;
        const f = speed - Math.floor(speed);
        const a = palette[idx], b = palette[next];
        const r = Math.round(a[0] + (b[0] - a[0]) * f);
        const g = Math.round(a[1] + (b[1] - a[1]) * f);
        const bl = Math.round(a[2] + (b[2] - a[2]) * f);
        return `rgb(${r}, ${g}, ${bl})`;
      };
      const tickTopbarTesseract = now => {
        if (!tessCanvas.isConnected) return;
        if (!document.hidden) {
          const t = now * 0.001;
          const proj = projectTesseract(44, t, 0.155);
          drawTesseractEdges(tessCtx, 44, proj, cycleColor(t), 'all', 1.15);
        }
        requestAnimationFrame(tickTopbarTesseract);
      };
      requestAnimationFrame(tickTopbarTesseract);
    }
    const recorder=this.querySelector('#paje-record');
    recorder.onclick=openRecorder;
    window.addEventListener('tribo:recording-state', ({detail}) => {
      const active=detail==='recording'||detail==='finishing';
      recorder.title=active?'Encerrar gravação (F12)':'Gravação (F12)';
      recorder.classList.toggle('is-recording',active);
    });
    const settings=this.querySelector('#paje-settings-btn');
    const labelSettings=()=>{
      settings.title=({'en-US':'System Settings','es-ES':'Configuración del sistema'}[getLocale()]||'Configurações do Sistema')+' (Ctrl+,)';
      settings.setAttribute('aria-label', settings.title);
    };
    labelSettings();
    window.addEventListener('paje:locale-change',labelSettings);
    settings.onclick=()=>window.dispatchEvent(new Event('tribo:settings'));
    this.querySelector('#paje-show-desktop').onclick=()=>{location.replace('#paje-assistente=recolher-'+Date.now());windows.minimizeAll()};
    const camera=this.querySelector('#paje-camera-toggle'),popover=this.querySelector('.paje-camera-popup');
    camera.onclick=()=>{popover.hidden=!popover.hidden;camera.setAttribute('aria-expanded',String(!popover.hidden));};
    document.addEventListener('pointerdown',e=>{if(!popover.hidden&&!popover.contains(e.target)&&!camera.contains(e.target)){popover.hidden=true;camera.setAttribute('aria-expanded','false');}});
    const power=this.querySelector('#paje-power'), powerMenu=this.querySelector('.paje-power-popup'), powerStatus=powerMenu.querySelector('p');
    const labels={'pt-BR':['Sair','Desligar','Reiniciar','Cancelar','Desligando…','Reiniciando…','Não foi possível executar a ação.'],'en-US':['Exit','Shut down','Restart','Cancel','Shutting down…','Restarting…','Unable to perform this action.'],'es-ES':['Salir','Apagar','Reiniciar','Cancelar','Apagando…','Reiniciando…','No se pudo ejecutar la acción.']};
    const translatePower=()=>{const l=labels[getLocale()]||labels['pt-BR'];const sessionLabels=({'en-US':['Lock screen','Switch user (end session)'],'es-ES':['Bloquear pantalla','Cambiar de usuario (cerrar sesión)']}[getLocale()]||['Bloquear tela','Trocar de usuário (encerrar sessão)']);powerMenu.querySelector('[data-power-action="lock"]').textContent=sessionLabels[0];powerMenu.querySelector('[data-power-action="switch"]').textContent=sessionLabels[1];power.title=l[0];power.setAttribute('aria-label',l[0]);power.querySelector('span').textContent=l[0];powerMenu.setAttribute('aria-label',l[0]);powerMenu.querySelector('[data-power-action="shutdown"]').textContent=l[1];powerMenu.querySelector('[data-power-action="restart"]').textContent=l[2];powerMenu.querySelector('[data-power-cancel]').textContent=l[3];};
    translatePower();window.addEventListener('paje:locale-change',translatePower);
    let busy=false;
    const closePower=()=>{if(busy)return;powerMenu.hidden=true;power.setAttribute('aria-expanded','false');};
    power.onclick=()=>{if(busy)return;if(!powerMenu.hidden){closePower();return;}powerMenu.hidden=false;powerStatus.hidden=true;power.setAttribute('aria-expanded','true');};
    powerMenu.querySelector('[data-power-cancel]').onclick=closePower;
    document.addEventListener('pointerdown',event=>{if(!powerMenu.hidden&&!powerMenu.contains(event.target)&&!power.contains(event.target))closePower();});
    window.addEventListener('keydown',event=>{if(event.key==='Escape')closePower();});
    for(const button of powerMenu.querySelectorAll('[data-power-action]'))button.onclick=async()=>{
      if(busy)return;busy=true;const action=button.dataset.powerAction,l=labels[getLocale()]||labels['pt-BR'];
      if(action==='lock'){busy=false;closePower();window.dispatchEvent(new Event('paje:screen-cover'));return;}
      if(action==='switch'){
        try{
          const result=await fetch('/api/settings/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
          if(!result.ok)throw Error();
          busy=false;closePower();
        }catch{busy=false;powerStatus.hidden=false;powerStatus.textContent=l[6];}
        return;
      }
      for(const b of powerMenu.querySelectorAll('button'))b.disabled=true;
      powerStatus.hidden=false;powerStatus.textContent=l[action==='shutdown'?4:5];
      try{
        const response=await fetch('/api/saci/power',{method:'POST',headers:{'Content-Type':'application/json','X-Paje-Power':action},body:JSON.stringify({action})});
        if(!response.ok)throw Error('HTTP '+response.status);
      }catch{busy=false;powerStatus.textContent=l[6];for(const b of powerMenu.querySelectorAll('button'))b.disabled=false;}
    };
    globalEventBus.on('paje:system',()=>this.syncMeters());
    let media={};
    window.addEventListener('paje:media-state',e=>this.paintPrivacy(media=e.detail));
    window.addEventListener('paje:locale-change',()=>this.paintPrivacy(media));
    this.paintPrivacy(media);
    this.sync();this.syncClock();
    const refreshClock=async()=>{
      try{
        const response=await fetch('/api/settings/panel/locale/preferences',{cache:'no-store'});
        if(!response.ok)return;
        const prefs=await response.json();
        this.clockPrefs=prefs;
        this.timeBase=Date.parse(prefs.now)-performance.now();
        if(prefs.language&&prefs.language!==getLocale())setLocale(prefs.language);
        this.syncClock();
      }catch{this.clockPrefs=null;}
    };
    window.addEventListener('message',event=>{
      if(event.origin===location.origin&&event.data?.type==='tribo:locale-saved')refreshClock();
    });
    refreshClock();
    setInterval(()=>this.syncClock(),1000);
  }
  dispatchMenu(win,id){
    const frame=document.querySelector(`[data-window="${win.id}"] iframe`);if(!frame)return;
    const origin=new URL(frame.src,location.href).origin;
    // The registered application receives only its own named menu command.
    if(win.appId==='loja'&&origin===location.origin&&!this.registeredMenus.has(win.id)){frame.contentDocument?.querySelector(`[data-tab="${id}"]`)?.click();return;}
    frame.contentWindow.postMessage({type:'paje:menu-action',action:id},origin);
  }
  paintPrivacy(state){
    const privacy=this.querySelector('.paje-privacy');privacy.replaceChildren();
    const camera=this.querySelector('#paje-camera-toggle');
    const labels={
      'pt-BR':['Câmera desligada','Câmera ligada','Microfone em uso','Captura de tela ativa'],
      'en-US':['Camera off','Camera on','Microphone in use','Screen capture active'],
      'es-ES':['Cámara apagada','Cámara encendida','Micrófono en uso','Captura de pantalla activa']
    }[getLocale()];
    camera.querySelector('svg').style.color=state.camera?'var(--paje-color-success)':'var(--paje-color-danger)';
    camera.setAttribute('aria-label',labels[state.camera?1:0]);
    for(const [key,label] of [['microphone',labels[2]],['screen',labels[3]]]){
      if(!state[key])continue;
      const item=document.createElement('span');item.className='paje-privacy-indicator';item.title=label;item.textContent=label;privacy.append(item);
    }
    privacy.hidden=!privacy.children.length;
  }
  syncClock() {
    const prefs=this.clockPrefs;
    const locale=prefs?.format||getLocale();
    const now=new Date(prefs?this.timeBase+performance.now():Date.now());
    const zone={timeZone:prefs?.zone};
    const time = this.querySelector('#paje-time');
    const date = this.querySelector('#paje-date');

    if (time) time.textContent = now.toLocaleTimeString(locale, { ...zone, hour: '2-digit', minute: '2-digit', second:prefs?.seconds?'2-digit':undefined, hour12:prefs?.hour12 });
    if (date) {
      date.textContent = now.toLocaleDateString(locale, { ...zone, weekday: 'short', day: '2-digit', month: 'short' });
    }
  }

  syncMeters() {
    if (!monitor.snapshot) return;

    const cpu = this.querySelector('#paje-meter-cpu');
    const ram = this.querySelector('#paje-meter-ram');
    if (cpu) cpu.style.height = `${Math.max(4, monitor.snapshot.cpu.percent)}%`;
    if (ram) ram.style.height = `${Math.max(4, monitor.snapshot.memory.percent)}%`;

    const meters = this.querySelector('#paje-tray-meters');
    if (meters) {
      meters.title = `CPU ${monitor.snapshot.cpu.percent.toFixed(0)}% · `
        + `RAM ${monitor.snapshot.memory.percent.toFixed(0)}%`;
    }
  }

}
customElements.define('paje-topbar',PajeTopbar);
