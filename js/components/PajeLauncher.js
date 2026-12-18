/**
 * Pajé Desktop — <paje-launcher>
 * O menu de aplicações do modo desktop, com categorias à esquerda e busca.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { escapeHtml } from '../../../../paje-ui/js/core/format.js';
import {
  activeCategories, appsOf, search, APPS, NATIVE, NATIVE_CATEGORY
} from '../services/AppRegistry.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { desktopState } from '../services/DesktopState.js';
import { windows } from '../services/WindowManager.js';

export class PajeLauncher extends PajeElement {
  constructor() {
    super();
    this.category = null;
    this.query = '';
  }

  /** As categorias do Pajé, mais a dos programas da máquina quando existirem. */
  categories() {
    const all={id:'all',label:({en:'All',es:'Todos'})[document.documentElement.lang.slice(0,2)]||'Todos',icon:'package',accent:'#da884d'};
    return [all,...activeCategories(),...(NATIVE.length?[NATIVE_CATEGORY]:[])];
  }

  render() {
    const categories = this.categories();
    if(!categories.some(c=>c.id===this.category))this.category='all';

    this.innerHTML = `
      <div class="paje-launcher" id="paje-launcher">
        <header class="paje-launcher-head">
          <paje-symbol name="search" size="15"></paje-symbol>
          <input type="text" id="paje-launcher-search" placeholder="Buscar por nome ou tag…"
                 autocomplete="off" spellcheck="false" aria-label="Buscar aplicações" />
        </header>

        <div class="paje-launcher-body">
          <nav class="paje-launcher-cats" id="paje-launcher-cats">
            ${categories.map(category => `
              <button type="button" class="paje-cat" data-cat="${category.id}" style="--accent: ${category.accent}">
                <paje-symbol name="${category.icon}" size="15"></paje-symbol>
                <span>${escapeHtml(category.label)}</span>
              </button>
            `).join('')}
          </nav>

          <div class="paje-launcher-apps" id="paje-launcher-apps"></div>
        </div>

        <footer class="paje-launcher-foot">
          <span>${APPS.length} aplicações${NATIVE.length ? ` · ${NATIVE.length} programas` : ''}</span>
        </footer>
      </div>
    `;

    this.drawApps();
  }

  drawApps() {
    const host = this.querySelector('#paje-launcher-apps');
    if (!host) return;

    const list = this.query.trim() ? search(this.query) : appsOf(this.category);

    this.querySelectorAll('[data-cat]').forEach(button => {
      button.classList.toggle('is-active', !this.query.trim() && button.dataset.cat === this.category);
    });

    host.innerHTML = list.length ? list.map(app => `
      <button type="button" class="paje-app" data-app="${app.id}" style="--accent: ${app.accent}">
        <span class="paje-app-icon">
          ${app.logo
            ? `<img src="${escapeHtml(app.logo)}" alt="" loading="lazy" />`
            : `<paje-symbol name="${app.icon}" size="22"></paje-symbol>`}
        </span>
        <span class="paje-app-text">
          <strong>${escapeHtml(app.name)}</strong>
          <span>${escapeHtml(app.subtitle||app.name)}</span>
          <small>${(app.tags || []).map(escapeHtml).join(" · ")}</small>
        </span>
      </button>
    `).join('') : '<p class="paje-launcher-empty">Nenhuma aplicação encontrada.</p>';

    host.querySelectorAll('[data-app]').forEach(button => {
      button.addEventListener('click', () => {
        windows.open(button.dataset.app);
        desktopState.set('launcherOpen', false);
      });
    });
  }

  /**
   * O que se assina uma vez só.
   *
   * O menu se redesenha quando o catálogo da máquina chega, e redesenhar
   * significa chamar `setupEvents` de novo. Assinaturas de estado e de
   * barramento não morrem com o DOM antigo — assinadas a cada desenho, elas se
   * acumulariam e o mesmo clique passaria a valer por dois.
   */
  positionMenu(){
    const anchor=document.querySelector('#paje-start');if(!anchor)return;
    const r=anchor.getBoundingClientRect(), dock=anchor.closest('.paje-panel').getBoundingClientRect(), pos=desktopState.get('dockPosition'), gap=10, w=this.offsetWidth,h=this.offsetHeight;
    let x=pos==='left'?dock.right+gap:pos==='right'?dock.left-w-gap:r.left+r.width/2-w/2;
    let y=pos==='top'?dock.bottom+gap:pos==='bottom'?dock.top-h-gap:r.top+r.height/2-h/2;
    this.style.left=Math.max(8,Math.min(innerWidth-w-8,x))+'px';
    this.style.top=Math.max(40,Math.min(innerHeight-h-8,y))+'px';
    this.style.bottom='auto';this.style.right='auto';
  }
  bindOnce() {
    if (this.bound) return;
    this.bound = true;

    globalEventBus.on('paje:nativos', () => {
      this._cleanEvents();
      this.render();
      this.setupEvents();
    });

    window.addEventListener('paje:locale-change',()=>this.drawApps());
    desktopState.subscribe('launcherOpen', ({ value }) => {
      this.classList.toggle('is-open', value);
      if (!value) return;

      const campo = this.querySelector('#paje-launcher-search');
      this.category='all';
      this.query = '';
      if (campo) campo.value = '';
      this.drawApps();
      requestAnimationFrame(() => {this.positionMenu();campo?.focus();});
    });
  }

  setupEvents() {
    this.bindOnce();
    this.listen(window,'resize',()=>{if(desktopState.get('launcherOpen'))this.positionMenu();});

    const input = this.querySelector('#paje-launcher-search');

    this.querySelectorAll('[data-cat]').forEach(button => {
      this.listen(button, 'click', () => {
        this.category = button.dataset.cat;
        this.category='all';
      this.query = '';
        input.value = '';
        this.drawApps();
      });
    });

    this.listen(input, 'input', () => {
      this.query = input.value;
      this.drawApps();
    });

    this.listen(input, 'keydown', (event) => {
      if (event.key === 'Escape') return desktopState.set('launcherOpen', false);
      if (event.key !== 'Enter') return;

      // Enter abre o primeiro resultado — o caminho mais curto do teclado.
      const first = this.querySelector('[data-app]');
      if (first) {
        windows.open(first.dataset.app);
        desktopState.set('launcherOpen', false);
      }
    });

    // Clique fora fecha, como em qualquer menu de sistema.
    this.listen(document, 'pointerdown', (event) => {
      if (!desktopState.get('launcherOpen')) return;
      if (this.contains(event.target) || event.target.closest('#paje-start')) return;
      desktopState.set('launcherOpen', false);
    });

  }
}

if (!customElements.get('paje-launcher')) {
  customElements.define('paje-launcher', PajeLauncher);
}
