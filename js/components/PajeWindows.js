import {mediaPolicy} from '../services/PanelPolicy.js';
import {bindArrows} from '../services/WindowKeys.js';
import {prefs,edge,preview} from '../services/WindowLayout.js';
import "./BeethovenRecorder.js";
import {notify} from '../services/PajeLocale.js';
/**
 * Pajé Desktop — <paje-windows>
 *
 * As janelas do modo desktop.
 *
 * Um cuidado que define o componente: as janelas nunca são redesenhadas em
 * bloco. Cada uma carrega uma aplicação num quadro, e recriar o quadro
 * recarregaria o app a cada mudança de estado. Então mantemos um elemento por
 * janela e mexemos só no que mudou — posição, tamanho, ordem, título.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { escapeHtml } from '../../../../paje-ui/js/core/format.js';
import { windows } from '../services/WindowManager.js';
import { storeName } from '../services/AppRegistry.js';
import { authorizeGraphicFrame } from '../services/NativeSessions.js';

/**
 * A folha que veste a aplicação para viver dentro da concha — ver
 * `css/embedded.css`. É lida uma vez e injetada em cada quadro: um `<style>`
 * pronto entra de imediato, enquanto um `<link>` chegaria depois da primeira
 * pintura e a moldura de dentro apareceria por um instante.
 */
const EMBEDDED_STYLE = new URL('../../css/embedded.css', import.meta.url);
let embeddedCss = null;

async function embeddedStyle() {
  if (embeddedCss === null) {
    embeddedCss = await fetch(EMBEDDED_STYLE).then(response => response.text()).catch(() => '');
  }
  return embeddedCss;
}

const resizeEdges = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

function applyBounds(element, win) {
  for (const [style, key] of [['left','x'], ['top','y'], ['width','width'], ['height','height']]) {
    element.style[style] = `${win[key]}px`;
  }
}

export class PajeWindows extends PajeElement {
  constructor() {
    super();
    /** @type {Map<string, HTMLElement>} */
    this.elements = new Map();
    window.addEventListener('paje:locale-change',()=>{for(const [id,element] of this.elements){const frame=element.querySelector('iframe');if(frame)this.dressStore(frame,id);}});
    this.lastFocusedFrame=null;
    setInterval(()=>{const current=document.activeElement;if(current===this.lastFocusedFrame)return;this.lastFocusedFrame=current;if(current?.matches('.paje-window iframe')){const id=current.closest('.paje-window')?.dataset.window;if(id&&windows.activeId!==id)windows.focus(id);}},180);
  }

  render() {
    this.innerHTML = '<div class="paje-windows" id="paje-windows"></div>';
  }

  sync() {
    const host = this.querySelector('#paje-windows');
    if (!host) return;

    const seen = new Set();

    windows.windows.forEach(win => {
      seen.add(win.id);
      let element = this.elements.get(win.id);

      if (!element) {
        element = this.create(win);
        host.appendChild(element);
        this.elements.set(win.id, element);
      }

      this.update(element, win);
    });

    // Janelas fechadas saem do DOM.
    this.elements.forEach((element, id) => {
      if (seen.has(id)) return;
      element.remove();
      this.elements.delete(id);
    });
  }

  /** O corpo de uma janela: o quadro da aplicação web, ou o buraco da nativa. */
  body(win) {
    if (win.kind !== 'native') {
      return `
        <iframe src="${escapeHtml(win.url)}" title="${escapeHtml(win.title)}"
                allow="${escapeHtml(mediaPolicy(win.url))}"
                sandbox="allow-same-origin allow-scripts allow-forms allow-modals allow-downloads"></iframe>
        <div class="paje-window-veil" data-veil></div>
      `;
    }

    // O buraco é onde o i3 encaixa a janela de verdade. O que se desenha aqui
    // só aparece quando ela não está no lugar — abrindo, escondida ou falhou.
    return `
      <div class="paje-native-hole" data-hole>
        <span class="paje-native-state" data-native-state hidden>janela do sistema</span>
      </div>
      <div class="paje-window-veil" data-veil></div>
    `;
  }

  create(win) {
    const element = document.createElement('div');
    // O quadro nasce coberto nos dois casos. Na aplicação web, até a folha de
    // estilo entrar — sem isso a moldura própria dela pisca. No programa
    // nativo, até a janela existir e ser encaixada: um hachurado parado com
    // "abrindo…" escrito não diz que algo está acontecendo; um giro diz.
    element.className = 'paje-window is-loading';
    element.dataset.window = win.id;
    element.setAttribute("role", "region");
    element.setAttribute("aria-label", win.title);
    const titleEl = element.querySelector('.paje-window-title');
    if (titleEl && titleEl.textContent !== win.title) titleEl.textContent = win.title;
    element.style.setProperty('--accent', win.accent);

    element.innerHTML = `
      <header class="paje-window-bar" data-drag>
        <div class="paje-window-buttons">
          <button type="button" class="paje-wbtn is-min" data-act="min" title="Minimizar"></button>
          <button type="button" class="paje-wbtn is-max" data-act="max" title="Maximizar"></button>
          <button type="button" class="paje-wbtn is-close" data-act="close" title="Fechar"></button>
        </div>
        <span class="paje-window-title">${escapeHtml(win.title)}</span>
      </header>

      <div class="paje-window-body">${this.body(win)}</div>

      ${resizeEdges.map(edge => `<span class="paje-window-resize" data-resize="${edge}" aria-hidden="true"></span>`).join('')}
    `;

    element.classList.toggle('is-native', win.kind === 'native');
    this.bindWindow(element, win.id);

    if (win.kind === 'native') {
      // O quadro precisa existir na página antes de o programa abrir: é dele
      // que sai a posição de tela onde o i3 vai encaixar a janela.
      requestAnimationFrame(() => windows.attachNative(win.id, element.querySelector('[data-hole]')));
    } else {
      this.dressFrame(element, win.id);
    }

    return element;
  }

  update(element, win) {
    element.classList.toggle('is-opening-graphic',Boolean(win.openingGraphic));
    // Keep the technical renderer entirely out of the visible desktop until
    // readiness, including when the browser has a cached stylesheet.
    if(win.openingGraphic){
      element.style.setProperty('opacity','0','important');
      element.style.setProperty('pointer-events','none','important');
    }else{
      element.style.removeProperty('opacity');
      element.style.removeProperty('pointer-events');
    }
    element.classList.toggle('outside-space',win.space!==windows.space);
    element.inert=windows.overview||win.space!==windows.space;
    element.classList.toggle('is-active', win.id === windows.activeId);
    element.classList.toggle('is-minimized', win.minimized);
    element.classList.toggle('is-maximized', win.maximized);
    element.style.zIndex = String(win.z);

    if (!win.maximized) applyBounds(element, win);

    element.setAttribute("aria-label", win.title);
    const titleEl = element.querySelector('.paje-window-title');
    if (titleEl && titleEl.textContent !== win.title) titleEl.textContent = win.title;

    if (win.kind !== 'native') return;

    // O giro some quando a janela existe; o que fica atrás dela nunca é visto,
    // a não ser que ela esteja escondida ou não tenha aberto.
    element.classList.toggle('is-loading', Boolean(win.opening));

    const estado = element.querySelector('[data-native-state]');
    if (estado) {
      estado.textContent = win.error
        ? `não consegui abrir: ${win.error}`
        : 'janela do sistema';
      estado.classList.toggle('is-error', Boolean(win.error));
      estado.hidden = Boolean(win.opening);
    }

    // Maximizar e restaurar mudam o quadro sem passar pelo arrasto.
    if (win.conId && !win.minimized) {
      windows.placeNative(win.id, element.querySelector('[data-hole]'));
    }
  }

  /**
   * O quadro é da mesma origem, e isso paga duas coisas: dá para ler o título
   * de verdade da aplicação e dá para vesti-la para o lado de dentro — tirando
   * a moldura que ela desenha quando é aberta sozinha.
   */
  dressStore(frame,id){
    const win=windows.find(id);if(win?.appId!=='loja')return;
    try{
      const doc=frame.contentDocument;if(!doc)return;
      const label=storeName(),icon='/app/paje/icons/system/apps/store.svg';
      doc.title=label;
      const brand=doc.querySelector('body > nav > strong');
      if(brand){const image=brand.querySelector('img');if(image)image.src=icon;const name=brand.querySelector('[data-store-name]');if(name)name.textContent=label;else for(const node of brand.childNodes)if(node.nodeType===Node.TEXT_NODE)node.textContent=' '+label;}
      const applyComponents=()=>{const label=storeName();const component=doc.querySelector('#components')?.contentDocument;if(!component)return;component.title=label;const title=component.querySelector('.window-title');if(title)title.textContent=label;const image=component.querySelector('.brand-mark img');if(image)image.src=icon;};
      const components=doc.querySelector('#components');if(components&&!components.dataset.triboBrand){components.dataset.triboBrand='1';components.addEventListener('load',applyComponents);}
      try{applyComponents()}catch{}
      windows.setTitle(id,label);
    }catch{}
  }

  showRedirectAlert(element, reason) {
    const body = element.querySelector('.paje-window-body');
    if (!body) return;
    let bar = body.querySelector('.paje-redirect-alert');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'paje-redirect-alert';
      bar.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:50;max-width:min(520px,92%);padding:10px 14px;border-radius:10px;background:rgba(127,29,29,.95);color:#fef2f2;border:1px solid rgba(248,113,113,.55);box-shadow:0 12px 32px rgba(0,0,0,.45);font-size:12.5px;display:flex;align-items:center;gap:10px;';
      body.appendChild(bar);
    }
    bar.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fca5a5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg><span style="flex:1;line-height:1.35;"></span><button type="button" style="border:0;background:rgba(255,255,255,.15);color:#fff;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:11px;">Fechar</button>`;
    bar.children[1].textContent = reason;
    bar.children[2].onclick = () => bar.remove();
    clearTimeout(bar._t);
    bar._t = setTimeout(() => bar.remove(), 7000);
  }

  dressFrame(element, id) {
    const frame = element.querySelector('iframe');
    const initialModel = windows.find(id);
    const homeUrl = initialModel?.url || frame.getAttribute('src') || '';
    const isLocalHost = (urlStr) => {
      try {
        const u = new URL(urlStr, window.location.origin);
        return u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.origin === window.location.origin || u.protocol === 'about:' || u.protocol === 'blob:';
      } catch {
        return false;
      }
    };
    let sameOriginAsDesktop = false;
    try {
      sameOriginAsDesktop = new URL(homeUrl, window.location.origin).origin === window.location.origin;
    } catch {}
    const isExternalApp = initialModel?.url && !isLocalHost(initialModel.url);
    let redirectBlocks = 0;

    frame.addEventListener('load', async () => {
      notify(frame);
      const model=windows.find(id);
      if(model?.openingGraphic){authorizeGraphicFrame(frame,model);windows.emit();}
      // Apps servidos na media_origin (ex.: 127.0.0.1:8001) são cross-origin por segurança do Tribo OS;
      // nunca recarregar em loop por SecurityError esperado!
      if (!sameOriginAsDesktop) {
        element.classList.remove('is-loading');
        return;
      }
      try {
        const currentHref = frame.contentWindow?.location?.href || '';
        if (!isExternalApp && currentHref && !isLocalHost(currentHref)) {
          if (redirectBlocks < 2) {
            redirectBlocks += 1;
            frame.src = homeUrl;
          }
          this.showRedirectAlert(element, `Redirecionamento indevido bloqueado (${currentHref}). O aplicativo voltou automaticamente para o domínio local.`);
          return;
        }
        const doc = frame.contentDocument;
        if (!doc) throw new Error('documento fora de alcance');

        if (!isExternalApp) {
          doc.addEventListener('click', (evt) => {
            const link = evt.target && evt.target.closest ? evt.target.closest('a[href]') : null;
            if (!link) return;
            const href = link.getAttribute('href') || '';
            if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('blob:') || href.startsWith('data:')) return;
            if (!isLocalHost(link.href)) {
              evt.preventDefault();
              evt.stopImmediatePropagation();
              this.showRedirectAlert(element, `Redirecionamento externo bloqueado: ${link.href}`);
            }
          }, true);
        }

        bindArrows(doc,windows,id);
        doc.addEventListener('pointerdown', () => { if (windows.activeId !== id) windows.focus(id); }, true);
        doc.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.code==='Space'){event.preventDefault();window.dispatchEvent(new Event('paje:search-toggle'));}},true);
        doc.documentElement.dataset.pajeEmbedded = 'true';

        const style = doc.createElement('style');
        style.id = 'paje-embedded';
        style.textContent = await embeddedStyle();
        doc.head.appendChild(style);

        if(windows.find(id)?.appId==='loja')this.dressStore(frame,id);else if (doc.title) windows.setTitle(id, doc.title);
      } catch {
        if (!isExternalApp && sameOriginAsDesktop && homeUrl && redirectBlocks < 2) {
          redirectBlocks += 1;
          frame.src = homeUrl;
          this.showRedirectAlert(element, 'Redirecionamento indevido bloqueado: o aplicativo tentou sair do domínio local e foi restaurado.');
        }
      } finally {
        element.classList.remove('is-loading');
      }
    });
  }

  bindWindow(element, id) {
    element.addEventListener('pointerdown', () => windows.focus(id), { capture: true });

    element.querySelectorAll('[data-act]').forEach(button => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const action = button.dataset.act;
        if (action === 'close') return windows.close(id);
        if (action === 'min') return windows.toggleMinimize(id);
        return windows.toggleMaximize(id);
      });
    });

    element.addEventListener('pointerenter',e=>{
      if(prefs.focus==='hover'&&e.pointerType==='mouse'&&!e.buttons&&windows.activeId!==id)windows.focus(id);
    });
    element.querySelector('[data-drag]').addEventListener('dblclick',e=>{
      if(e.target.closest('button'))return;
      if(prefs.double==='maximize')windows.toggleMaximize(id);
      if(prefs.double==='minimize')windows.toggleMinimize(id);
    });
    this.bindDrag(element, id);
    this.bindResize(element, id);
  }

  /**
   * Arrastar e redimensionar cobrem o quadro com um véu: sem isso o ponteiro
   * entra no documento da aplicação e o gesto morre no meio.
   */
  withVeil(element, handle, pointerId, handler, done) {
    const veil = element.querySelector('[data-veil]');
    const move = event => {
      if (event.pointerId === pointerId) handler(event);
    };
    const finish = event => {
      if (event.type !== 'blur' && event.pointerId !== pointerId) return;
      veil.classList.remove('is-on');
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', finish);
      handle.removeEventListener('lostpointercapture', finish);
      window.removeEventListener('blur', finish);
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      done?.(event.type === 'pointerup', event);
    };

    handle.setPointerCapture(pointerId);
    veil.classList.add('is-on');
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
    handle.addEventListener('lostpointercapture', finish);
    window.addEventListener('blur', finish);
  }

  bindDrag(element, id) {
    const bar = element.querySelector('[data-drag]');

    bar.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || event.target.closest('[data-act]')) return;

      const win = windows.find(id);
      if (!win || win.minimized || win.openingGraphic) return;

      const startsMaximized = win.maximized;
      const box = element.getBoundingClientRect();
      const layer = element.parentElement.getBoundingClientRect();
      const relativeX = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      const titleOffset = event.clientY - box.top;
      let offsetX = event.clientX - win.x;
      let offsetY = event.clientY - win.y;
      if (startsMaximized) {
        offsetX = layer.left + win.width * relativeX;
        offsetY = layer.top + titleOffset;
      }
      let tile = '', dragging = false;
      const hole = element.querySelector('[data-hole]');

      const onMove = (move) => {
        const current = windows.find(id);
        if (!current || current.minimized) return;
        if (!dragging) {
          const dx = move.clientX - event.clientX;
          const dy = move.clientY - event.clientY;
          if (startsMaximized ? dy < 6 : Math.hypot(dx, dy) < 4) return;
        }
        const x = Math.max(-current.width + 120, move.clientX - offsetX);
        const y = Math.max(0, Math.min(window.innerHeight - 60, move.clientY - offsetY));
        if (current.maximized) {
          if (dragging || !startsMaximized || !windows.restoreForDrag(id, x, y)) return;
        } else {
          windows.move(id, x, y);
        }
        dragging = true;
        applyBounds(element, current);
        if (hole) windows.placeNative(id, hole);

        const target = edge(move.clientX, move.clientY);
        if (target !== tile) {
          tile = target;
          preview(tile);
        }
      };

      this.withVeil(element, bar, event.pointerId, onMove, (commit, release) => {
        if (commit) onMove(release);
        preview('');
        if (!dragging || !windows.find(id)) return;
        if (startsMaximized) windows.finishRestoreDrag(id);
        if (!commit) return;
        if (tile === 'max') windows.toggleMaximize(id);
        else if (tile) windows.snap(id, tile);
      });
    });
  }

  bindResize(element, id) {
    for (const handle of element.querySelectorAll('[data-resize]')) {
      handle.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        const win = windows.find(id);
        if (!win || win.maximized || win.minimized || win.openingGraphic) return;

        event.preventDefault();
        event.stopPropagation();
        const direction = handle.dataset.resize;
        const west = direction.includes('w'), north = direction.includes('n');
        const horizontal = west || direction.includes('e');
        const vertical = north || direction.includes('s');
        const start = { x: win.x, y: win.y, width: win.width, height: win.height };
        const anchor = {
          right: west ? start.x + start.width : undefined,
          bottom: north ? start.y + start.height : undefined
        };
        const hole = element.querySelector('[data-hole]');
        let changed = false;

        const onMove = move => {
          const dx = horizontal ? move.clientX - event.clientX : 0;
          const dy = vertical ? move.clientY - event.clientY : 0;
          if (!changed && !dx && !dy) return;
          const current = windows.find(id);
          if (!current || current.maximized || current.minimized) return;

          const width = horizontal ? start.width + (west ? -dx : dx) : undefined;
          const height = vertical ? start.height + (north ? -dy : dy) : undefined;
          if (!windows.resize(id, width, height, anchor)) return;
          changed = true;
          applyBounds(element, current);
          if (hole) windows.placeNative(id, hole);
        };

        element.style.cursor = getComputedStyle(handle).cursor;
        this.withVeil(element, handle, event.pointerId, onMove, (commit, release) => {
          element.style.removeProperty('cursor');
          if (commit) onMove(release);
          if (changed && windows.find(id)) windows.emit();
        });
      });
    }
  }

  setupEvents() {
    globalEventBus.on('paje:windows', () => this.sync());
    this.sync();
  }
}

if (!customElements.get('paje-windows')) {
  customElements.define('paje-windows', PajeWindows);
}
