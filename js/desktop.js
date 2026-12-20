import {openRecorder} from './services/ScreenRecorder.js?v=4';
import {startDockIntro} from './services/DockIntro.js';
import {bindArrows} from './services/WindowKeys.js';
import {art} from './services/AppArt.js';
import {appIcon} from '/loja/icones.js';
import { graphicApps, handleGraphicAction } from './services/NativeSessions.js';
/**
 * Pajé Desktop — Módulo principal
 *
 * A concha do Saci OS, em dois modos:
 *
 * • **Desktop** — painel inferior, menu de aplicações por categoria e janelas,
 *   na linha do KDE.
 * • **Futurista** — um HUD: menu circular no centro que gira por categoria e
 *   abre as aplicações em leque, cercado por telemetria real da máquina e pelo
 *   contexto vivo dos outros aplicativos.
 *
 * Os dois modos compartilham as mesmas janelas e o mesmo registro de
 * aplicações — não são telas diferentes, são leituras diferentes do mesmo
 * sistema.
 */

import { globalEventBus } from '../../../paje-ui/js/core/EventBus.js';
import { appOrigin as getAppOrigin, postToFrame } from '../../../paje-ui/js/core/TriboOrigin.js';
window[Symbol.for('paje.eventBus')] = globalEventBus;
import { PajeToast } from '../../../paje-ui/js/components/PajeToast.js';
import '../../../paje-ui/js/components/PajeSymbol.js';

import { discoverApi, configured } from '../../../paje-ui/js/core/Api.js';
import { desktopState, WALLPAPERS } from './services/DesktopState.js';
import { loadNative } from './services/AppRegistry.js';
import { monitor } from './services/SystemMonitor.js';
import { agent } from './services/Agent.js';
import { windows } from './services/WindowManager.js';
import { appById, APPS } from './services/AppRegistry.js';

import './components/PajeWindows.js';
import './components/PajePanel.js';
import './components/PajeTopbar.js';
import './components/TriboHardware.js';
import './components/PajeDockSettings.js';
import './components/PajeSearch.js';
import './components/PajeLauncher.js';
import './components/PajeRadial.js';
import './components/PajeHud.js';
import './components/PajeSettings.js';

/** De quanto em quanto tempo o HUD relê o estado dos outros aplicativos. */
const CONTEXT_MS = 6000;

export class PajeDesktop {
  constructor() {
    this.root = document.querySelector('.paje-desktop');

    this.applyTheme();
    this.applyWallpaper();
    this.applyMode();

    this.bindState();
    this.bindShortcuts();
    this.bindDesktopIcons();
    window.addEventListener('paje:locale-change',()=>{for(const button of document.querySelectorAll('#paje-desktop-icons [data-app]')){const app=appById(button.dataset.app);if(app)button.lastElementChild.textContent=app.name;}});

    // Achar o backend antes de medir: servido por ele, é a própria origem;
    // vindo de um servidor de arquivos, ele está noutra porta.
    if (location.protocol !== 'https:') discoverApi().then(() => {
      monitor.start();
      // O agente adota o modelo escolhido no painel de controle.
      if (configured('services')) agent.syncFromCatalog();

      // Os programas da máquina entram no menu assim que o backend os lista.
      if (configured('native')) loadNative().then(lista => {
        if (lista.length) globalEventBus.emit('paje:nativos', { total: lista.length });
      });
    });
    setInterval(() => globalEventBus.emit('paje:context-changed'), CONTEXT_MS);
  }

  /* -------------------------------- aparência -------------------------------- */

  appOrigin() {
    return getAppOrigin();
  }

  postWallpaperMessage(payload) {
    const frame = document.querySelector('#paje-surface > .paje-live-wallpaper');
    if (!frame?.contentWindow) return;
    postToFrame(frame, payload);
  }

  syncWallpaperState() {
    this.postWallpaperMessage({
      type: 'tribo:wallpaper:config',
      theme: desktopState.get('theme'),
      mode: desktopState.get('mode')
    });
    this.postWallpaperMessage({
      type: 'tribo:wallpaper:state',
      active: !document.hidden
    });
  }

  stopWallpaperIdleWatcher() {
    clearTimeout(this._wpIdleTimer);
    this._wpIdleTimer = null;
    if (this._wpIdleHandler) {
      for (const ev of ['pointermove', 'mousedown', 'keydown', 'wheel', 'touchstart']) {
        window.removeEventListener(ev, this._wpIdleHandler, true);
      }
      this._wpIdleHandler = null;
    }
  }

  async mountLiveWallpaper(surface, animId) {
    const existing = surface.querySelector(':scope > .paje-live-wallpaper');
    const origin = this.appOrigin();
    let entry = 'index.html';
    let query = '?mode=wallpaper';
    let hash = '';
    try {
      const res = await fetch(`/api/paje/wallpapers/animated/${encodeURIComponent(animId)}`, { cache: 'no-store' });
      if (res.ok) {
        const meta = await res.json();
        if (typeof meta.entrada === 'string' && !meta.entrada.includes('..')) entry = meta.entrada;
        if (typeof meta.query === 'string') query = meta.query;
        if (typeof meta.hash === 'string') hash = meta.hash;
      }
    } catch { /* usa entrada padrão do protocolo desktop.wallpaper */ }
    if (desktopState.get('animatedWallpaper') !== animId) return;
    const url = `${origin}/app/${encodeURIComponent(animId)}/${entry}${query}${hash}`;
    if (existing && existing.dataset.app === animId && existing.src === url) {
      existing.style.opacity = '1';
      this.syncWallpaperState();
      return;
    }
    existing?.remove();
    const frame = document.createElement('iframe');
    frame.className = 'paje-live-wallpaper';
    frame.dataset.app = animId;
    frame.title = 'Papel de parede animado';
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('tabindex', '-1');
    frame.sandbox = 'allow-scripts allow-same-origin';
    frame.referrerPolicy = 'no-referrer';
    frame.style.transition = 'opacity .75s ease';
    frame.style.opacity = '0';
    frame.onload = () => {
      this.syncWallpaperState();
      requestAnimationFrame(() => { frame.style.opacity = '1'; });
    };
    frame.src = url;
    surface.prepend(frame);
  }

  async applyWallpaper() {
    document.body.style.setProperty('--paje-wallpaper', `url('${desktopState.wallpaperUrl}')`);
    const surface = document.querySelector('#paje-surface');
    if (!surface) return;
    this.stopWallpaperIdleWatcher();

    const animId = desktopState.get('animatedWallpaper') || '';
    const mode = desktopState.get('animatedWallpaperMode') || (animId ? 'always' : 'off');
    const existing = surface.querySelector(':scope > .paje-live-wallpaper');

    if (!animId || mode === 'off') {
      existing?.remove();
      return;
    }

    if (mode === 'always') {
      await this.mountLiveWallpaper(surface, animId);
      return;
    }

    // Modo por ociosidade: mantém papel de parede estático enquanto o usuário mexe;
    // ativa o animado somente após N segundos sem atividade.
    existing?.remove();
    const idleMs = Math.max(10, Number(desktopState.get('animatedWallpaperIdleSec') || 60)) * 1000;
    const armIdle = () => {
      clearTimeout(this._wpIdleTimer);
      const cur = surface.querySelector(':scope > .paje-live-wallpaper');
      if (cur) cur.remove();
      this._wpIdleTimer = setTimeout(() => {
        if (desktopState.get('animatedWallpaper') === animId && desktopState.get('animatedWallpaperMode') === 'idle') {
          this.mountLiveWallpaper(surface, animId);
        }
      }, idleMs);
    };
    this._wpIdleHandler = armIdle;
    for (const ev of ['pointermove', 'mousedown', 'keydown', 'wheel', 'touchstart']) {
      window.addEventListener(ev, this._wpIdleHandler, { capture: true, passive: true });
    }
    armIdle();
  }

  applyTheme() {
    document.documentElement.setAttribute('data-theme', desktopState.get('theme'));
    this.syncWallpaperState();
  }

  applyMode() {
    const mode = desktopState.get('mode');
    if (!this.root) return;

    this.root.dataset.mode = mode;
    // A troca de modo é um gesto: a classe dispara a animação de entrada.
    this.root.classList.add('is-switching');
    setTimeout(() => this.root.classList.remove('is-switching'), 700);
  }

  bindState() {
    desktopState.subscribe('theme', () => this.applyTheme());
    desktopState.subscribe('wallpaper', () => this.applyWallpaper());
    desktopState.subscribe('animatedWallpaper', () => this.applyWallpaper());
    desktopState.subscribe('animatedWallpaperMode', () => this.applyWallpaper());
    desktopState.subscribe('animatedWallpaperIdleSec', () => this.applyWallpaper());

    // Hot-reload de tokens.css no desktop quando o usuário compila o Design System
    window.addEventListener('message', (evt) => {
      if (evt.data?.type === 'tribo:ds-compiled') {
        const ts = Date.now();
        document.querySelectorAll('link[rel="stylesheet"]').forEach((lnk) => {
          if (lnk.href && (lnk.href.includes('tokens.css') || lnk.href.includes('paje.css'))) {
            const base = lnk.href.split('?')[0];
            lnk.href = `${base}?t=${ts}`;
          }
        });
      }
    });

    desktopState.subscribe('mode', () => {
      this.applyMode();
      this.guardNative();
      this.syncWallpaperState();
    });
    document.addEventListener('visibilitychange', () => this.syncWallpaperState());

    // O HUD e os menus ficam embaixo de qualquer janela X — não há ordem de
    // empilhamento entre o navegador e o resto do sistema. Então, quando um
    // deles abre, as janelas nativas saem de cena até ele fechar.
    desktopState.subscribe('launcherOpen', () => this.guardNative());

  }

  guardNative() {
    const cobrindo = desktopState.get('mode') === 'futurista'
      || desktopState.get('launcherOpen');

    windows.hideNative(cobrindo);
  }

  /* ------------------------- ícones da área de trabalho ------------------------- */

  bindDesktopIcons() {
    const host = document.querySelector('#paje-desktop-icons');
    if (!host) return;

    globalEventBus.on('paje:trash-changed', () => this.refreshTrashCount());
    globalEventBus.on('paje:trash-view-ready', () => this.paintTrashCount());
    window.addEventListener('message', event => {
      if (event.data?.type === 'paje:drag-start' && Array.isArray(event.data.paths)) {
        window.__pajeDraggedPaths = event.data.paths;
      } else if (event.data?.type === 'paje:drag-end') {
        setTimeout(() => { window.__pajeDraggedPaths = []; }, 250);
      }
    });
    this.renderIcons();
    document.querySelector('#paje-surface')?.addEventListener('contextmenu', event => {
      if (event.target.closest('.paje-desk-icon')) return;
      event.preventDefault();
      this.showDesktopContextMenu(event.clientX, event.clientY);
    });
  }

  async refreshTrashCount() {
    const revision = this.trashRevision = (this.trashRevision || 0) + 1;
    try {
      const response = await fetch('/api/apps/service-workspace.files/pastas?path=.Trash', {
        credentials: 'include', cache: 'no-store'
      });
      if (!response.ok) return;
      const items = await response.json();
      if (!Array.isArray(items) || revision !== this.trashRevision) return;
      this.trashCount = items.length;
      this.paintTrashCount();
    } catch {}
  }

  paintTrashCount() {
    const count = this.trashCount;
    if (count === undefined) return;
    const label = count ? `Lixeira (${count} ${count === 1 ? 'item' : 'itens'})` : 'Lixeira (vazia)';
    for (const button of document.querySelectorAll('#paje-desktop-trash, .paje-dock-shortcut[data-library=".Trash"]')) {
      const badge = button.querySelector('.paje-trash-badge');
      if (badge) {
        badge.textContent = String(count);
        badge.hidden = count === 0;
      }
      button.classList.toggle('is-full', count > 0);
      button.title = label;
      button.setAttribute('aria-label', label);
    }
  }

  renderIcons() {
    const host = document.querySelector('#paje-desktop-icons');
    if (!host) return;
    host.innerHTML = `
      <button type="button" class="paje-desk-icon is-trash" id="paje-desktop-trash" data-trash="true" style="--accent: #ef4444" title="Arraste arquivos aqui para excluir ou dê duplo clique para abrir a Lixeira">
        <span class="paje-desk-icon-art">
          <img src="/app/paje/icons/system/places/trash.png" alt="Lixeira" class="paje-trash-img" />
          <span class="paje-trash-badge" id="paje-trash-badge" hidden>0</span>
        </span>
        <span id="paje-trash-label">Lixeira</span>
      </button>
    `;

    const trashBtn = host.querySelector('#paje-desktop-trash');
    if (!trashBtn) return;

    const openTrash = () => {
      const saciApp = APPS.find(a => a.id === 'web-saci' || a.id === 'saci');
      if (saciApp) {
        const win = windows.open(saciApp.id);
        const reqId = Date.now();
        const sendNav = () => {
          const frame = document.querySelector(`[data-window-id="${win?.id}"] iframe, iframe[src*="/saci/"]`);
          frame?.contentWindow?.postMessage({ type: 'paje:open-library', path: '.Trash', request: reqId }, '*');
        };
        setTimeout(sendNav, 250);
        setTimeout(sendNav, 800);
      }
    };

    const emptyTrash = async () => {
      try {
        const res = await fetch('/api/apps/service-workspace.files/operacoes', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'empty' })
        });
        if (res.ok) {
          globalEventBus.emit('paje:trash-changed');
          document.querySelectorAll('iframe[src*="/saci/"]').forEach(f => {
            f.contentWindow?.postMessage({ type: 'saci:refresh' }, '*');
          });
        }
      } catch {}
    };

    trashBtn.addEventListener('dblclick', openTrash);
    trashBtn.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') openTrash();
    });

    trashBtn.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      let menu = document.getElementById('paje-desk-ctx');
      if (menu) menu.remove();
      menu = document.createElement('div');
      menu.id = 'paje-desk-ctx';
      menu.setAttribute('role', 'menu');
      menu.style.cssText = 'position:fixed;z-index:2147483000;min-width:190px;padding:6px;border-radius:12px;background:var(--paje-color-surface,#141923);color:var(--paje-color-text,#f0f6fc);border:1px solid var(--paje-color-border,rgba(255,255,255,.16));box-shadow:0 18px 48px rgba(0,0,0,.6);display:grid;gap:2px;font-size:13px;';
      const actions = [
        { label: 'Abrir Lixeira', run: openTrash },
        { label: 'Esvaziar Lixeira', run: emptyTrash }
      ];
      for (const act of actions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = act.label;
        b.style.cssText = 'padding:8px 10px;border:0;border-radius:8px;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit;';
        b.onmouseenter = () => { b.style.background = 'rgba(255,255,255,.08)'; };
        b.onmouseleave = () => { b.style.background = 'transparent'; };
        b.onclick = () => { menu.remove(); act.run(); };
        menu.appendChild(b);
      }
      menu.style.left = Math.min(event.clientX, window.innerWidth - 210) + 'px';
      menu.style.top = Math.min(event.clientY, window.innerHeight - 100) + 'px';
      document.body.appendChild(menu);
      const dismiss = e => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('pointerdown', dismiss, true); } };
      document.addEventListener('pointerdown', dismiss, true);
    });

    // Drag & Drop de arquivos/pastas (do Saci) direto para a Lixeira do Desktop
    trashBtn.addEventListener('dragover', (event) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      trashBtn.classList.add('is-drop-target');
    });
    trashBtn.addEventListener('dragleave', () => {
      trashBtn.classList.remove('is-drop-target');
    });
    trashBtn.addEventListener('drop', async (event) => {
      event.preventDefault();
      trashBtn.classList.remove('is-drop-target');
      let paths = [];
      try {
        const raw = event.dataTransfer?.getData('application/x-saci-items');
        if (raw) paths = JSON.parse(raw);
      } catch {}
      if (!paths.length) {
        const txt = (event.dataTransfer?.getData('text/plain') || '').trim();
        if (txt) {
          paths = txt.split('\n').map(line => line.trim().replace(/^\/?Workspace\/?/i, '')).filter(Boolean);
        }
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
            await fetch('/api/apps/service-workspace.files/operacoes', {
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

    this.paintTrashCount();
    this.refreshTrashCount();
  }

  showDesktopContextMenu(x, y) {
    let menu = document.getElementById('paje-desk-ctx');
    if (menu) menu.remove();
    menu = document.createElement('div');
    menu.id = 'paje-desk-ctx';
    menu.setAttribute('role', 'menu');
    menu.style.cssText = 'position:fixed;z-index:2147483000;min-width:230px;padding:6px;border-radius:12px;background:var(--paje-color-surface,#141923);color:var(--paje-color-text,#f0f6fc);border:1px solid var(--paje-color-border,rgba(255,255,255,.16));box-shadow:0 18px 48px rgba(0,0,0,.6);display:grid;gap:2px;font-size:13px;';
    const items = [
      {
        label: 'Atualizar área de trabalho (F5)',
        svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>',
        run: () => location.reload()
      },
      {
        label: 'Alterar papel de parede',
        svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
        run: () => window.dispatchEvent(new CustomEvent('paje:open-settings', { detail: { section: 'wallpaper' } }))
      },
      {
        label: 'Resolução de tela e monitores',
        svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>',
        run: () => window.dispatchEvent(new CustomEvent('paje:open-settings', { detail: { section: 'display' } }))
      },
      {
        label: 'Cores, Temas & Dock 3D',
        svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
        run: () => window.dispatchEvent(new CustomEvent('paje:open-settings', { detail: { section: 'themes' } }))
      }
    ];
    for (const it of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'menuitem');
      btn.style.cssText = 'display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:inherit;cursor:pointer;text-align:left;font-size:13px;';
      btn.innerHTML = `${it.svg}<span>${it.label}</span>`;
      btn.onmouseenter = () => { btn.style.background = 'rgba(255,255,255,.08)'; };
      btn.onmouseleave = () => { btn.style.background = 'transparent'; };
      btn.onclick = () => {
        menu.remove();
        if (it.label.includes('Atualizar')) {
          if (location.hash.startsWith('#paje-assistente=')) {
            history.replaceState(null, '', location.pathname + location.search);
          }
          location.reload();
          return;
        }
        const sec = it.label.includes('papel') ? 'wallpaper' : it.label.includes('tela') ? 'display' : 'themes';
        const cfgApp = apps().find(a =>
          a.id === 'configuracoes' ||
          a.id === 'tribo-os--8e6f7fc32da7419b9ee162a591b4b1b6' ||
          String(a.name || '').toLowerCase().includes('configura')
        );
        if (cfgApp) {
          windows.open(cfgApp.id);
        } else {
          window.dispatchEvent(new CustomEvent('paje:dock-customize'));
        }
      };
      menu.appendChild(btn);
    }
    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 10)}px`;
    menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 10)}px`;
    const dismiss = (e) => {
      if (!menu.contains(e.target)) {
        menu.remove();
        document.removeEventListener('pointerdown', dismiss, true);
      }
    };
    setTimeout(() => document.addEventListener('pointerdown', dismiss, true), 10);
  }

  cycleWallpaper() {
    const current = WALLPAPERS.findIndex(item => item.id === desktopState.get('wallpaper'));
    const next = WALLPAPERS[(current + 1) % WALLPAPERS.length];

    desktopState.set('wallpaper', next.id);
    PajeToast.show({ type: 'info', title: 'Papel de parede', message: next.label });
  }

  /* -------------------------------- atalhos -------------------------------- */

  bindShortcuts() {
    bindArrows(document,windows,null,()=>{
      if(desktopState.get('dockCompact'))window.dispatchEvent(new Event('paje:search-toggle'));
      else desktopState.toggle('launcherOpen');
    });
    window.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement
        && (target.matches('input, textarea, select') || target.isContentEditable);

      if ((event.ctrlKey || event.metaKey) && event.code==='Space') {
        event.preventDefault();return window.dispatchEvent(new Event('paje:search-toggle'));
      }
      if (event.key === 'F12') {
        event.preventDefault();
        if (!event.repeat) void openRecorder();
        return;
      }

      if (event.altKey && event.key === 'Tab') {
        event.preventDefault();
        return this.cycleWindows(event.shiftKey ? -1 : 1);
      }

      if (typing) return;

      if (event.key === 'Escape') {
        if (desktopState.get('launcherOpen')) return desktopState.set('launcherOpen', false);
        if (desktopState.get('mode') === 'futurista') return desktopState.set('mode', 'desktop');
      }

      if (event.ctrlKey && event.altKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        windows.minimizeAll();
      }

      // Ctrl+vírgula abre a administração, como em qualquer sistema.
      if (event.ctrlKey && event.key === ',') {
        event.preventDefault();
        window.dispatchEvent(new Event('tribo:settings'));
      }
    });
  }

  cycleWindows(step) {
    const open = windows.windows.filter(w=>w.space===windows.space);
    if (open.length < 2) return;

    const index = open.findIndex(win => win.id === windows.activeId);
    const next = (index + step + open.length) % open.length;
    windows.focus(open[next].id);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if(location.protocol==='https:'){
    const store=appById('loja');
    store.openOnDevice=()=>openOnDevice('loja',store.name);
  }
  window.pajeDesktop = new PajeDesktop();
  startDockIntro(document.querySelector('paje-panel .paje-panel'), () => desktopState.get('mode') === 'desktop');

  // Signal only after the first desktop frame is actually drawn.
  const ready = () => location.protocol !== 'https:' && requestAnimationFrame(() => requestAnimationFrame(() =>
    fetch('/api/boot/ready',{method:'POST',headers:{'X-Tribo-Boot':'ready'}}).catch(()=>{})));
  const wallpaper = new Image();
  wallpaper.onload = ready;
  wallpaper.onerror = ready;
  wallpaper.src = desktopState.wallpaperUrl;
  if(wallpaper.complete) ready();


  // Abrir uma aplicação por endereço: ?app=saci
  const requested = new URLSearchParams(location.search).get('app');
  if (requested && appById(requested)) windows.open(requested);
  registerWebApps().then(()=>import('./services/WindowSync.js')).then(m=>m.connect(windows,registerWebApps)).catch(console.warn);
  if(location.protocol==='http:' && location.port==='8000')listenForLaunch();
  setInterval(()=>{
    if(!document.hidden){
      registerWebApps().catch(console.warn);
      if(windows.windows.some(win=>win.appId==='loja'))graphicApps().catch(console.warn);
    }
  },5000);
  const refreshList=()=>Promise.all([registerWebApps(),graphicApps()]).catch(console.warn);
  window.addEventListener('tribo:refresh-apps',refreshList);
  desktopState.subscribe('launcherOpen',({value})=>{if(value)refreshList()});
  window.addEventListener("tribo:graphics-changed" ,()=>window.pajeDesktop.renderIcons());
  graphicApps().then(() => {
    if ((requested === 'terminal' || requested?.startsWith('externo-')) && appById(requested) && !windows.windows.some(w => w.appId === requested)) windows.open(requested);
  }).catch(console.warn);
});

window.addEventListener('message', async event => {
  if(event.data?.type==='paje:search-toggle'){
    const frame=[...document.querySelectorAll('.paje-windows iframe')].find(item=>item.contentWindow===event.source);
    if(frame&&new URL(frame.src,location.href).origin===event.origin)window.dispatchEvent(new Event('paje:search-toggle'));
    return;
  }
  const store = document.querySelector('iframe[src^="/loja/"]');
  if(await handleGraphicAction(event))return;
  if(event.data?.type==='paje:abrir-discos'){
    const frame=[...document.querySelectorAll('.paje-windows iframe')].find(f=>f.contentWindow===event.source);
    if(!frame)return;
    const url=new URL(frame.src,location.href);
    if(url.origin!==event.origin || !/^\/(?:live\/)?app\/saci\/index\.html$/.test(url.pathname) || event.origin!==getAppOrigin())return;
    await registerWebApps();
    if(appById('web-discos'))windows.open('web-discos');
    return;
  }
  if (store && event.source===store.contentWindow && event.origin===location.origin && event.data?.type==='tribo:catalog-changed') {
    await Promise.all([registerWebApps(),graphicApps()]);
    globalEventBus.emit('tribo:catalog-changed',event.data);
    return;
  }
  if (store && event.source===store.contentWindow && event.origin===location.origin
      && event.data?.type==='tribo:reload-desktop') {
    location.reload();
    return;
  }
  if (!store || event.source !== store.contentWindow || event.origin !== location.origin || event.data?.type !== 'saci:abrir-web') return;
  if (event.data.id==='tribo-os--46e84829dab14474aef30cfd8e479756') {
    await graphicApps();
    if (appById('terminal')) windows.open('terminal');
    return;
  }
  await registerWebApps();
  const entry=appById('web-'+event.data.id);
  if(entry) windows.open(entry.id);
});

let currentCatalog='', pendingCatalog;
function registerWebApps(){
  return pendingCatalog ??= refreshApps().finally(()=>{pendingCatalog=null;});
}
async function refreshApps() {
  const response=await fetch('/api/loja/apps');
  if(!response.ok)return;
  const {apps}=await response.json();
  const installed=apps.filter(app=>app.modo);
  const fingerprint=JSON.stringify(installed.map(a=>[a.id,a.nome,a.modo,a.git_instalado?.commit]));
  const ids=new Set(installed.map(app=>'web-'+app.id));
  for(const win of [...windows.windows]){
    if(win.appId.startsWith('web-') && !ids.has(win.appId))windows.removeWindow(win.id);
  }
  if(currentCatalog===fingerprint)return;
  for(let i=APPS.length-1;i>=0;i--){
    if(APPS[i].id.startsWith('web-')&&!installed.some(a=>'web-'+a.id===APPS[i].id))APPS.splice(i,1);
  }
  const NATIVE_OVERRIDE_IDS = new Set([
    'tribo-os--46e84829dab14474aef30cfd8e479756', // Terminal (servido nativamente em /terminal/)
    'tribo-os--7a3c9e12b4f05d81a2c6e8f0914b3d22', // Tribo Desktop (servido nativamente em /app/paje/)
  ]);
  const prefix=getAppOrigin();
  for(const app of apps.filter(item=>item.modo && /^[a-z][a-z0-9-]*$/.test(item.id) && !NATIVE_OVERRIDE_IDS.has(item.id))) {
    const id='web-'+app.id;
    const url=prefix+(app.modo==='desenvolvimento'?'/live':'')+'/app/'+app.id+'/index.html';
    let entry=appById(id);
    if(!entry) {
      entry={id,multiWindow:app.id==='saci',name:app.id==='saci'?'Saci':app.id==='discos'?'Discos':app.nome,category:app.id==='discos'?'sistema':'ferramentas',icon:app.id==='saci'?'folder':app.id==='discos'?'disk':'package',accent:'#34776b',logo:app.id==='discos'?'/app/paje/icons/discos.svg':null,width:980,height:720};
      APPS.push(entry);
    }
    if(location.protocol==='https:'){
      entry.url=prefix+'/app/'+app.id+'/index.html';
      entry.openOnDevice=()=>openOnDevice(app.id,app.nome);
    }else entry.url=url;
    const officialPages={"tribo-os--95a37114e4a640cb86b18c6c4b0c9aac":"logs","tribo-os--8e6f7fc32da7419b9ee162a591b4b1b6": "configuracoes", "tribo-os--a20bfd7463a04d7eae27f99e0e46a611": "ide", "tribo-os--f52ad22f99aa4c2f8925fe9708d228cc": "chat"};
    const page=officialPages[app.id];
    if(page && app.git_instalado?.publicador==='tribo-os'){
      entry.url='/app/paje/'+page+'/index.html';
    }
    // Keep the kiosk window identity when a catalog refresh changes its entry point.
    for(const win of windows.windows.filter(win=>win.appId===id && win.url!==entry.url)){
      win.url=entry.url;
      windows.emit();
    }
    const meta=app.git_instalado||app.git||{};
    entry.category=({'Sistema':'sistema','Desenvolvimento':'dev','Internet':'rede','Criação':'criacao','Multimídia':'midia'})[meta.categoria]||'ferramentas';
    entry.subtitle=meta.descricao||app.nome;
    entry.tags=[meta.categoria,...(meta.servicos||[])].filter(Boolean);
    entry.logo=page==='logs' && app.git_instalado?.publicador==='tribo-os' ? '/app/paje/logs/icon.svg' : appIcon(app)||art(id,app.nome,meta.servicos);
    entry.name=app.nome;
  }
  currentCatalog=fingerprint;
  window.pajeDesktop?.renderIcons();
  globalEventBus.emit('paje:nativos',{});
}

async function openOnDevice(id,name){
  try{
    const response=await fetch('/api/loja/apps/'+encodeURIComponent(id)+'/abrir',{method:'POST'});
    const result=await response.json();
    if(!response.ok||!result.opened)throw Error(result.detail||'Falha ao abrir a janela.');
    PajeToast.show({type:'info',title:'Tribo',message:name+' aberto.'});
  }catch(error){
    PajeToast.show({type:'error',title:'Tribo',message:error.message});
  }
}

async function listenForLaunch(){
  let delay=1250;
  try{
    const response=await fetch('/api/loja/apps/totem/receber',{method:'POST'});
    if(!response.ok){delay=5000;return;}
    const {ticket,id}=await response.json();
    if(!ticket)return;
    let opened=false;
    try{
      const native=id.startsWith('externo-');
      if(native)await graphicApps();
      else await registerWebApps();
      const target=id==='tribo-os--46e84829dab14474aef30cfd8e479756'?'terminal':id;
      const app=appById(native || target==='loja' || target==='terminal' ? target : 'web-'+target);
      if(app && !document.querySelector('dialog[open] iframe[title="Tribo OS"]')){
        const win=windows.open(app.id);
        await new Promise(resolve=>requestAnimationFrame(resolve));
        opened=!!win && !win.minimized && !!document.querySelector('.paje-window[data-window="'+win.id+'"] iframe');
      }
    }finally{
      await fetch('/api/loja/apps/totem/confirmar/'+ticket+'?opened='+opened,{method:'POST'});
    }
  }catch{delay=5000;}
  finally{setTimeout(listenForLaunch,delay);}
}

import {bindFiles} from './services/FileHandlers.js';
bindFiles(windows,registerWebApps,globalEventBus);
import {startNotifications} from './services/Notifications.js';
startNotifications(windows);

// Apenas a sessão física inicia programas. O abridor normal sincroniza as janelas.
async function startSelectedApps() {
  const path='/api/settings/panel/profiles/startup';
  const response=await fetch(path+'/claim',{method:'POST'});
  if(!response.ok){
    if(![401,403,404].includes(response.status))console.warn('Inicialização',response.status);
    return;
  }
  const {items}=await response.json();
  if(!items.length)return;
  await Promise.all([registerWebApps(),graphicApps()]);
  const open=id=>windows.windows.some(win=>win.appId===id);
  for(const {id,delay} of items){
    if(open(id))continue;
    setTimeout(async()=>{
      try{
        if(delay){
          const check=await fetch(path,{cache:'no-store'});
          if(!check.ok)return;
          const config=await check.json();
          if(!config.apps[id]||!config.items.some(a=>a.id===id&&a.active))return;
        }
        if(!open(id)&&appById(id))windows.open(id);
      }catch(error){console.warn('Inicialização',id,error.message)}
    },delay*1000);
  }
}
if(location.origin==='http://127.0.0.1:8000'){
  globalEventBus.on('tribo:session-restored',()=>startSelectedApps().catch(console.warn));
}
