/**
 * Pajé Desktop — <paje-panel>
 * A barra inferior do modo desktop: lançador, tarefas e bandeja.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { escapeHtml } from '../../../../paje-ui/js/core/format.js';
import { windows } from '../services/WindowManager.js';
import { appById, nativeById } from '../services/AppRegistry.js';
import { PajeToast } from '../../../../paje-ui/js/components/PajeToast.js';
import { graphicApps } from '../services/NativeSessions.js';
import { desktopState } from '../services/DesktopState.js';

export class PajePanel extends PajeElement {
  render() {
    this.innerHTML = `
      <div class="paje-panel">
        <button type="button" class="paje-start" id="paje-start" title="Oca · Aplicações (Super)" aria-label="Oca · Menu de aplicativos" aria-expanded="false">
          <svg class="paje-start-mark" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M12 2 18 5.5 12 9 6 5.5Z M3 8l7.5 4.3v8L3 16Z M21 8v8l-7.5 4.3v-8Z"/>
          </svg>
        </button>

        <div class="paje-tasks" id="paje-tasks"></div><div class="paje-dock-divider"></div><button type="button" class="paje-dock-shortcut" data-library="Downloads" title="Downloads" aria-label="Downloads"><img src="/app/paje/icons/system/places/downloads.svg" alt=""><img class="dock-reflection" src="/app/paje/icons/system/places/downloads.svg" alt="" aria-hidden="true"></button><button type="button" class="paje-dock-shortcut" data-library=".Trash" title="Lixeira" aria-label="Lixeira"><img src="/app/paje/icons/system/places/trash.png" alt=""><img class="dock-reflection" src="/app/paje/icons/system/places/trash.png" alt="" aria-hidden="true"><span class="paje-trash-badge paje-dock-trash-badge" id="paje-dock-trash-badge" hidden>0</span></button>


      </div>
    `;
  }

  syncTasks() {
    const host = this.querySelector('#paje-tasks');
    if (!host) return;
    if(this.popup?.getAttribute('aria-label')!=='Downloads recentes')this.closePopup();

    const pinned = desktopState.get('dockPinned');
    const ids=[...new Set([...pinned,...windows.windows.map(w=>w.appId)])];
    host.innerHTML=ids.map(id=>{
      const app=appById(id)||nativeById(id),group=windows.windows.filter(w=>w.appId===id);
      const pendingFirefox=id==='externo-firefox'&&!app;
      if(!app&&!group.length&&!pendingFirefox)return '';
      const item=app||group[0]||{name:'Firefox',icon:'package'},active=group.some(w=>w.id===windows.activeId&&!w.minimized&&!w.openingGraphic),pendingCount=group.filter(w=>w.openingGraphic).length,readyCount=group.length-pendingCount,pending=pendingCount>0,failure=windows.graphicFailures.get(id);
      const library='/app/paje/icons/system/apps/';
      const icon=({ 'web-saci':'files',terminal:'terminal','web-discos':'discos',loja:'store','externo-firefox':'firefox'})[id];
      const art=item.logo|| (icon?library+icon+(icon==='firefox'?'.png':'.svg'):'');
      const stateLabel=[readyCount?readyCount+(readyCount===1?' janela aberta':' janelas abertas'):'',pendingCount?pendingCount+(pendingCount===1?' abrindo':' abrindo'):'',failure?'Falha na abertura':''].filter(Boolean).join(' · ');
      return `<button type="button" class="paje-task dock-item ${active?'is-active':''} ${group.some(w=>!w.openingGraphic)?'is-running':''} ${pending?'is-opening':''} ${failure?'has-error':''}" data-app="${escapeHtml(id)}" title="${escapeHtml((item.name||item.title)+(stateLabel?' · '+stateLabel:'')+(failure?' · '+failure:''))}" aria-label="${escapeHtml((item.name||item.title)+(stateLabel?' · '+stateLabel:''))}"><span class="dock-art">${art?`<img src="${escapeHtml(art)}" alt=""><img class="dock-reflection" src="${escapeHtml(art)}" alt="" aria-hidden="true">`:`<paje-symbol name="${escapeHtml(item.icon||'package')}" size="24"></paje-symbol>`}</span>${readyCount>1?`<small class="dock-count" title="${readyCount} janelas abertas">${readyCount}</small>`:''}${pendingCount?`<span class="dock-opening-label"><i></i><span>Abrindo${pendingCount>1?' '+pendingCount:''}…</span></span>`:''}<i class="dock-indicator"></i><i class="dock-loading" aria-hidden="true"></i><i class="dock-error" aria-hidden="true">!</i></button>`;
    }).join('');
    host.querySelectorAll('[data-app]').forEach(button=>{
      const id=button.dataset.app;
      button.onclick=()=>{
        window.dispatchEvent(new Event('paje:search-close'));
        const group=windows.windows.filter(w=>w.appId===id&&!w.openingGraphic);
        if(!group.length&&windows.windows.some(w=>w.appId===id&&w.openingGraphic))return;
        if(!group.length){this.openDockApp(id);return}
        const active=group.find(w=>w.id===windows.activeId&&!w.minimized);
        if(group.length===1&&active)windows.toggleMinimize(active.id);
        else{const next=group[(group.indexOf(active)+1)%group.length];if(next.minimized)windows.toggleMinimize(next.id);windows.focus(next.id)}
      };
      button.oncontextmenu=e=>{
        e.preventDefault();
        this.showAppMenu(button,id);
      };
    });
  }

  async openDockApp(id){
    if(id!=='externo-firefox'||appById(id))return windows.open(id);
    // Firefox itself is part of the system; the desktop rendering adapter
    // must also be installed before a separate browser can be started.
    try{await graphicApps();}catch{}
    if(appById(id))return windows.open(id);
    PajeToast.show({type:'info',title:'Firefox',message:'Instale os componentes gráficos do Firefox na Loja para abrir uma janela independente.'});
    const store=windows.open('loja');
    const select=()=>document.querySelector(`[data-window="${store.id}"] iframe`)?.contentDocument?.querySelector('[data-tab="componentes"]')?.click();
    select();setTimeout(select,700);
  }
  closePopup(){this.popup?.remove();this.popup=null;document.querySelector('.paje-panel')?.classList.remove('has-popup');}
  showPopup(anchor,label){
    this.closePopup();
    const popup=document.createElement('div');popup.className='paje-dock-popup';popup.setAttribute('role','group');popup.setAttribute('aria-label',label);
    document.querySelector('.paje-desktop').append(popup);this.popup=popup;anchor.closest('.paje-panel').classList.add('has-popup');
    const position=()=>{if(this.popup!==popup)return;const r=anchor.getBoundingClientRect(),d=anchor.closest('.paje-panel').getBoundingClientRect(),p=desktopState.get('dockPosition'),w=popup.offsetWidth,h=popup.offsetHeight;let x=p==='left'?d.right+10:p==='right'?d.left-w-10:r.left+r.width/2-w/2;let y=p==='top'?d.bottom+10:p==='bottom'?d.top-h-10:r.top+r.height/2-h/2;popup.style.left=Math.max(8,Math.min(innerWidth-w-8,x))+'px';popup.style.top=Math.max(40,Math.min(innerHeight-h-8,y))+'px';};
    this.positionPopup=position;position();return popup;
  }
  popupAction(popup,label,action,icon=''){
    const button=document.createElement('button');button.type='button';button.className='paje-dock-popup-action';
    if(icon){const symbol=document.createElement('paje-symbol');symbol.setAttribute('name',icon);symbol.setAttribute('size','16');button.append(symbol);}
    const span=document.createElement('span');span.textContent=label;button.append(span);popup.append(button);button.onclick=()=>{this.closePopup();action();};this.positionPopup();
  }
  showAppMenu(anchor,id){
    const app=appById(id)||nativeById(id),group=windows.windows.filter(w=>w.appId===id),pinned=desktopState.get('dockPinned');
    const popup=this.showPopup(anchor,app?.name||(id==='externo-firefox'?'Firefox':id));
    if(app?.multiWindow)this.popupAction(popup,'Nova janela',()=>windows.open(id,{newWindow:true}),'plus');
    else if(!group.length)this.popupAction(popup,'Abrir',()=>this.openDockApp(id),'folder');
    for(const [index,win] of group.entries()){
      const status=win.openingGraphic?'Abrindo… · cancelar':win.minimized?'Minimizada':win.id===windows.activeId?'Em foco':'Aberta';
      this.popupAction(popup,win.title+' '+(index+1)+' · '+status,()=>win.openingGraphic?windows.close(win.id):windows.focus(win.id),win.openingGraphic?'refresh':'window');
    }
    if(windows.graphicFailures.has(id))this.popupAction(popup,'Tentar novamente',()=>this.openDockApp(id),'refresh');
    this.popupAction(popup,pinned.includes(id)?'Desafixar do Dock':'Fixar no Dock',()=>desktopState.set('dockPinned',pinned.includes(id)?pinned.filter(x=>x!==id):[...pinned,id]),'pin');
    this.popupAction(popup,'Personalizar Dock',()=>window.dispatchEvent(new Event('paje:dock-customize')),'config');
  }
  openLibrary(path,entry=null){
    const win=windows.open('web-saci');if(!win)return;
    const request=crypto.randomUUID();
    const send=()=>{const frame=document.querySelector(`[data-window="${win.id}"] iframe`);if(frame)frame.contentWindow.postMessage({type:'paje:open-library',path,entry,request},new URL(frame.src).origin)};
    send();setTimeout(send,500);setTimeout(send,1500);
  }
  async showDownloads(anchor){
    const popup=this.showPopup(anchor,'Downloads recentes');
    const heading=document.createElement('strong');heading.textContent='Downloads recentes';popup.append(heading);
    const note=document.createElement('span');note.className='paje-dock-popup-note';note.textContent='Carregando…';popup.append(note);this.positionPopup();
    try{
      const r=await fetch('/api/apps/saci/pastas?path=Downloads',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);
      const entries=(await r.json()).filter(e=>e.type!=='dir').sort((a,b)=>String(b.mtime).localeCompare(String(a.mtime))).slice(0,6);
      if(this.popup!==popup)return;note.remove();
      if(!entries.length){note.textContent='Nenhum download recente';popup.append(note);}
      for(const entry of entries)this.popupAction(popup,entry.name,()=>this.openLibrary('Downloads',entry.path),'file');
    }catch(e){if(this.popup!==popup)return;note.textContent='Não foi possível listar downloads.';}
    this.popupAction(popup,'Abrir pasta Downloads',()=>this.openLibrary('Downloads'),'folder');this.positionPopup();
  }
  applyDock(){
    const root=document.documentElement;
    for(const [name,prop] of [['dockPosition','dockPosition'],['dockAlign','dockAlign'],['dockStyle','dockStyle'],['dockCompact','dockCompact'],['dockAutohide','dockAutohide'],['dockMagnify','dockMagnify']])root.dataset[name]=String(desktopState.get(prop));
    const anim = desktopState.get('dockMagnify') ? (desktopState.get('dockAnim') || 'wave') : 'none';
    const animScale = Math.min(1.65, Math.max(1.05, Number(desktopState.get('dockAnimScale')) || 1.32));
    root.setAttribute('data-dock-anim', anim);
    root.style.setProperty('--dock-anim-scale', String(animScale));
    root.style.setProperty('--dock-anim-neighbor', String((1 + (animScale - 1) * 0.48).toFixed(3)));
    root.style.setProperty('--dock-size',desktopState.get('dockScale')+'px');
    const dc = desktopState.get('dockCustom');
    if (desktopState.get('dockStyle') === 'custom' && dc) {
      const h2r = (hex, a) => {
        const m = String(hex || '#1e2433').replace('#', '');
        const n = parseInt(m.length === 3 ? m.split('').map(x => x + x).join('') : m, 16) || 0;
        return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
      };
      const alpha = Math.max(0.15, Math.min(1, Number(dc.opacity ?? 0.78)));
      const ta = dc.bgImage ? Math.min(0.45, alpha * 0.45) : alpha;
      const stops = dc.c3
        ? `${h2r(dc.c1, ta)}, ${h2r(dc.c3, ta)}, ${h2r(dc.c2, ta)}`
        : `${h2r(dc.c1, ta)}, ${h2r(dc.c2, ta)}`;
      const ang = Number(dc.angle ?? 135);
      const grad = dc.gradType === 'radial'
        ? `radial-gradient(circle at center, ${stops})`
        : dc.gradType === 'conic'
          ? `conic-gradient(from ${ang}deg at 50% 50%, ${stops}, ${h2r(dc.c1, ta)})`
          : `linear-gradient(${ang}deg, ${stops})`;
      const bg = dc.bgImage ? `${grad}, url('${dc.bgImage}') center/cover no-repeat` : grad;
      root.style.setProperty('--tribo-dock-custom-bg', bg);
      root.style.setProperty('--tribo-dock-custom-blur', `${Number(dc.blur ?? 18)}px`);
      root.style.setProperty('--tribo-dock-custom-radius', `${Number(dc.radius ?? 18)}px`);
      const tilt = Math.max(0, Math.min(55, Number(dc.tilt ?? 0)));
      const inset = (tilt * 0.36).toFixed(2);
      const thick = Math.max(2, Math.min(20, Number(dc.thickness ?? 6)));
      root.setAttribute('data-dock-custom-3d', tilt > 0 ? 'true' : 'false');
      root.style.setProperty('--tribo-dock-custom-clip', tilt > 0 ? `polygon(${inset}% 0%, ${(100 - Number(inset)).toFixed(2)}% 0%, 100% 100%, 0% 100%)` : 'none');
      root.style.setProperty('--tribo-dock-custom-clip-top', tilt > 0 ? `polygon(0% 0%, 100% 0%, ${(100 - Number(inset)).toFixed(2)}% 100%, ${inset}% 100%)` : 'none');
      root.style.setProperty('--tribo-dock-custom-shelf-h', `${28 + Math.round(tilt * 0.55)}px`);
      root.style.setProperty('--tribo-dock-custom-thick', `${thick}px`);
    } else {
      root.removeAttribute('data-dock-custom-3d');
      root.style.removeProperty('--tribo-dock-custom-bg');
      root.style.removeProperty('--tribo-dock-custom-blur');
      root.style.removeProperty('--tribo-dock-custom-radius');
      root.style.removeProperty('--tribo-dock-custom-clip');
      root.style.removeProperty('--tribo-dock-custom-clip-top');
      root.style.removeProperty('--tribo-dock-custom-shelf-h');
      root.style.removeProperty('--tribo-dock-custom-thick');
    }
  }

  setupEvents() {
    this.listen(this.querySelector('.paje-panel'),'contextmenu',event=>{if(event.target.closest('[data-app]'))return;event.preventDefault();this.closePopup();window.dispatchEvent(new Event('paje:dock-customize'));});
    this.listen(this.querySelector('#paje-start'), 'click', (event) => {
      event.stopPropagation();
      if(desktopState.get('dockCompact')){desktopState.set('launcherOpen',false);window.dispatchEvent(new Event('paje:search-toggle'));}
      else desktopState.toggle('launcherOpen');
    });

    globalEventBus.on('paje:windows', () => this.syncTasks());
    globalEventBus.on('paje:nativos', () => this.syncTasks());
    window.addEventListener('paje:locale-change',()=>this.syncTasks());
    desktopState.subscribe('dockPinned',()=>this.syncTasks());
    for(const key of ['dockPosition','dockAlign','dockStyle','dockCustom','dockScale','dockCompact','dockAutohide','dockMagnify','dockAnim','dockAnimScale'])desktopState.subscribe(key,()=>this.applyDock());
    this.applyDock();
    for(const button of this.querySelectorAll('[data-library]'))this.listen(button,'click',()=>{
      window.dispatchEvent(new Event('paje:search-close'));
      if(button.dataset.library==='Downloads'){
        if(this.popup?.getAttribute('aria-label')==='Downloads recentes')this.closePopup();else this.showDownloads(button);
      }else{this.closePopup();this.openLibrary(button.dataset.library);}
    });

    // Drag & Drop + contador de itens na Lixeira do Dock
    const dockTrash = this.querySelector('[data-library=".Trash"]');
    if (dockTrash) {
      const syncDockTrash = async () => {
        try {
          const r = await fetch('/api/apps/saci/pastas?path=.Trash', { credentials: 'include', cache: 'no-store' });
          if (!r.ok) return;
          const items = await r.json();
          const count = Array.isArray(items) ? items.length : 0;
          const badge = dockTrash.querySelector('#paje-dock-trash-badge');
          if (badge) {
            badge.textContent = String(count);
            badge.hidden = count === 0;
          }
          dockTrash.classList.toggle('is-full', count > 0);
          dockTrash.title = count > 0 ? `Lixeira (${count} ${count === 1 ? 'item' : 'itens'})` : 'Lixeira (vazia)';
        } catch {}
      };
      this.listen(dockTrash, 'dragover', (event) => {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
        dockTrash.classList.add('is-drop-target');
      });
      this.listen(dockTrash, 'dragleave', () => dockTrash.classList.remove('is-drop-target'));
      this.listen(dockTrash, 'drop', async (event) => {
        event.preventDefault();
        dockTrash.classList.remove('is-drop-target');
        let paths = [];
        try {
          const raw = event.dataTransfer?.getData('application/x-saci-items');
          if (raw) paths = JSON.parse(raw);
        } catch {}
        if (!paths.length) {
          const txt = (event.dataTransfer?.getData('text/plain') || '').trim();
          if (txt) paths = txt.split('\n').map(l => l.trim().replace(/^\/?Workspace\/?/i, '')).filter(Boolean);
        }
        if (!paths.length && Array.isArray(window.__pajeDraggedPaths) && window.__pajeDraggedPaths.length) {
          paths = [...window.__pajeDraggedPaths];
        }
        window.__pajeDraggedPaths = [];
        if (!paths.length) return;
        const saciFrames = [...document.querySelectorAll('iframe[src*="/saci/"]')];
        if (saciFrames.length) {
          saciFrames[0].contentWindow?.postMessage({ type: 'saci:trash-items', paths }, '*');
        } else {
          for (const path of paths) {
            try {
              await fetch('/api/apps/saci/operacoes', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'trash', path })
              });
            } catch {}
          }
          globalEventBus.emit('paje:trash-changed');
        }
      });
      globalEventBus.on('paje:trash-changed', syncDockTrash);
      syncDockTrash();
    }

    desktopState.subscribe('launcherOpen', ({ value }) => {
      const start = this.querySelector('#paje-start');
      start.classList.toggle('is-open', value);
      start.setAttribute('aria-expanded', String(value));
    });

    this.listen(document,'pointerdown',event=>{if(this.popup&&!this.popup.contains(event.target)&&!event.target.closest('.paje-task,[data-library]'))this.closePopup();});
    this.listen(window,'keydown',event=>{if(event.key==='Escape')this.closePopup();});
    this.listen(window,'resize',()=>this.closePopup());
    this.syncTasks();
  }
}

if (!customElements.get('paje-panel')) {
  customElements.define('paje-panel', PajePanel);
}
