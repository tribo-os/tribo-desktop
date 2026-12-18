/**
 * Pajé Desktop — <paje-radial>
 *
 * O menu circular do modo futurista.
 *
 * A mecânica: as categorias ficam num anel. Escolher uma gira o anel inteiro
 * até que ela pare no topo — e os rótulos contra-giram para continuarem de pé.
 * Só então as aplicações se abrem num segundo anel, mais largo, escalonadas a
 * partir do ponto onde a categoria parou. A rotação é o gesto principal; a
 * abertura é a consequência dela.
 *
 * Tudo é circular porque tudo precisa crescer: o anel de aplicações abre até
 * quase dar a volta e, quando nem isso basta, afasta-se do centro. Acrescentar
 * aplicações ao registro nunca reaproveita o mesmo espaço duas vezes.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { escapeHtml } from '../../../../paje-ui/js/core/format.js';
import {
  activeCategories, appsOf, recentNative, NATIVE, NATIVE_CATEGORY
} from '../services/AppRegistry.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { desktopState } from '../services/DesktopState.js';
import { windows } from '../services/WindowManager.js';

/** Raio do anel de categorias e do anel de aplicações, em pixels. */
const ORBIT = 188;
const FAN = 320;
/** Distância mínima entre duas aplicações vizinhas, em pixels. */
const FAN_PITCH = 96;
/** Passo confortável entre duas aplicações, em graus. */
const FAN_STEP = 40;
/**
 * Abertura máxima do anel; passando dela, cresce o raio, não o ângulo.
 * O limite é onde a faixa de análise começa: o anel abre até as laterais e
 * deixa o rodapé livre, em vez de largar aplicações atrás dos gráficos.
 */
const FAN_SPAN = 220;

export class PajeRadial extends PajeElement {
  constructor() {
    super();
    this.categories = activeCategories();
    this.selected = null;
  }

  /**
   * O que se assina uma vez só.
   *
   * O anel se redesenha quando os programas da máquina chegam, e redesenhar
   * chama `setupEvents` de novo. Assinatura de estado não morre com o DOM
   * antigo — repetida a cada desenho, ela se acumularia em silêncio.
   */
  bindOnce() {
    if (this.bound) return;
    this.bound = true;

    // Ao entrar no modo, o anel volta ao repouso.
    desktopState.subscribe('mode', ({ value }) => {
      if (value !== 'futurista') this.collapse();
    });

    globalEventBus.on('paje:nativos', () => {
      if (this.categories.some(item => item.id === NATIVE_CATEGORY.id)) return;
      this.categories = [...activeCategories(), NATIVE_CATEGORY];
      this._cleanEvents();
      this.render();
      this.setupEvents();
    });
  }

  /** O que o anel mostra numa categoria — com os programas, só os recentes. */
  fanOf(categoryId) {
    if (categoryId !== NATIVE_CATEGORY.id) return appsOf(categoryId);

    const recentes = recentNative(6);
    if (recentes.length) return recentes;

    // Nada aberto ainda: um atalho só, que leva a quem sabe procurar.
    return [{
      id: '__menu', name: 'Abrir o menu', subtitle: `${NATIVE.length} programas`,
      icon: 'search', logo: null, accent: NATIVE_CATEGORY.accent, kind: 'atalho'
    }];
  }

  render() {
    const step = 360 / this.categories.length;

    this.innerHTML = `
      <div class="paje-radial" id="paje-radial">
        <!-- anéis decorativos, cada um no seu compasso -->
        <span class="paje-ring is-outer"></span>
        <span class="paje-ring is-mid"></span>
        <span class="paje-ring is-inner"></span>
        <span class="paje-ticks" id="paje-ticks"></span>
        <span class="paje-sweep"></span>

        <div class="paje-fan" id="paje-fan"></div>

        <div class="paje-orbit" id="paje-orbit" style="--spin: 0deg">
          ${this.categories.map((category, index) => `
            <button type="button" class="paje-node" data-cat="${category.id}"
                    style="--angle: ${index * step}deg; --radius: ${ORBIT}px; --accent: ${category.accent}">
              <span class="paje-node-inner" style="--angle: ${index * step}deg">
                <span class="paje-node-ring">
                  <paje-symbol name="${category.icon}" size="20"></paje-symbol>
                </span>
                <span class="paje-node-label">${escapeHtml(category.label)}</span>
              </span>
            </button>
          `).join('')}
        </div>

        <button type="button" class="paje-core" id="paje-core" title="Recolher">
          <img src="/marca/logo.png" alt="" />
          <span class="paje-core-label" id="paje-core-label">PAJÉ OS</span>
          <span class="paje-core-sub" id="paje-core-sub">selecione uma categoria</span>
        </button>
      </div>
    `;

    this.drawTicks();
  }

  /** Marcações do anel externo, como numa bússola. */
  drawTicks() {
    const host = this.querySelector('#paje-ticks');
    if (!host) return;

    host.innerHTML = Array.from({ length: 72 }, (_, index) => {
      const major = index % 6 === 0;
      return `<i style="--angle: ${index * 5}deg" class="${major ? 'is-major' : ''}"></i>`;
    }).join('');
  }

  /* ------------------------------- seleção ------------------------------- */

  select(categoryId) {
    const index = this.categories.findIndex(category => category.id === categoryId);
    if (index === -1) return;

    // Alternar: clicar na categoria aberta recolhe o leque.
    if (this.selected === categoryId) return this.collapse();

    this.selected = categoryId;
    desktopState.set('ring', categoryId);

    const step = 360 / this.categories.length;
    const orbit = this.querySelector('#paje-orbit');
    const spin = -(index * step);

    orbit.style.setProperty('--spin', `${spin}deg`);
    // Os rótulos precisam saber do giro para continuarem legíveis.
    orbit.querySelectorAll('.paje-node-inner').forEach(inner => {
      inner.style.setProperty('--spin', `${spin}deg`);
    });

    this.querySelectorAll('[data-cat]').forEach(node => {
      node.classList.toggle('is-selected', node.dataset.cat === categoryId);
    });

    const category = this.categories[index];
    this.querySelector('#paje-radial').style.setProperty('--accent', category.accent);
    this.querySelector('#paje-core-label').textContent = category.label.toUpperCase();

    const apps = this.fanOf(categoryId);
    this.querySelector('#paje-core-sub').textContent =
      `${apps.length} ${apps.length === 1 ? 'aplicação' : 'aplicações'}`;

    this.drawFan(apps);
  }

  /**
   * Raio e passo que acomodam `count` aplicações no anel, em três tempos:
   *
   * 1. até oito, o passo é o confortável (`FAN_STEP`) e o anel vai abrindo;
   * 2. daí em diante a abertura trava em `FAN_SPAN` — quase a volta inteira,
   *    com uma folga embaixo para não cair sobre o painel de áudio — e as
   *    aplicações se aproximam entre si;
   * 3. quando encostam, é o raio que cresce. Duas vizinhas separadas por
   *    `FAN_PITCH` num círculo de raio r formam o ângulo `2·asin(pitch / 2r)`;
   *    abaixo disso o anel se afasta do centro em vez de amontoar ícones.
   *
   * Por isso acrescentar aplicações ao registro não quebra o desenho: ele
   * responde abrindo, depois adensando, depois crescendo.
   */
  geometry(count) {
    const toDegrees = value => value * (180 / Math.PI);
    const toRadians = value => value * (Math.PI / 180);

    let radius = FAN;
    let step = FAN_STEP;

    if (count > 1) {
      step = Math.min(FAN_SPAN, (count - 1) * FAN_STEP) / (count - 1);

      const tightest = toDegrees(2 * Math.asin(Math.min(1, FAN_PITCH / (2 * radius))));
      if (step < tightest) radius = FAN_PITCH / (2 * Math.sin(toRadians(step / 2)));
    }

    return { radius, step };
  }

  /** O anel de aplicações só entra depois que o anel de categorias para. */
  drawFan(apps) {
    const host = this.querySelector('#paje-fan');
    if (!host) return;

    const { radius, step } = this.geometry(apps.length);
    // A abertura é centrada no topo, onde a categoria escolhida parou.
    const start = -((apps.length - 1) * step) / 2;
    const angleOf = index => start + index * step;

    host.innerHTML = `
      <span class="paje-fan-orbit" style="--radius: ${radius}px"></span>
      ${apps.map((app, index) => `
        <button type="button" class="paje-fan-node" data-app="${app.id}"
                title="${escapeHtml(app.subtitle)}"
                style="--angle: ${angleOf(index)}deg; --radius: ${radius}px;
                       --accent: ${app.accent}; --delay: ${240 + index * 60}ms">
          <span class="paje-fan-inner" style="--angle: ${angleOf(index)}deg">
            <span class="paje-fan-icon">
              ${app.logo
                ? `<img src="${escapeHtml(app.logo)}" alt="" loading="lazy" />`
                : `<paje-symbol name="${app.icon}" size="24"></paje-symbol>`}
            </span>
            <span class="paje-fan-label">${escapeHtml(app.name)}</span>
          </span>
        </button>
      `).join('')}
    `;

    requestAnimationFrame(() => host.classList.add('is-open'));

    host.querySelectorAll('[data-app]').forEach(button => {
      const app = apps.find(item => item.id === button.dataset.app);

      button.addEventListener('click', () => this.launch(button.dataset.app));
      // O rótulo do ícone é só o nome; quem conta o resto é o núcleo.
      button.addEventListener('pointerenter', () => this.describe(app.subtitle));
      button.addEventListener('focus', () => this.describe(app.subtitle));
      button.addEventListener('pointerleave', () => this.describe(null));
      button.addEventListener('blur', () => this.describe(null));
    });
  }

  /** O núcleo fala pela aplicação sob o ponteiro; sem ninguém, volta a contar. */
  describe(text) {
    const sub = this.querySelector('#paje-core-sub');
    if (!sub || !this.selected) return;

    const total = this.fanOf(this.selected).length;
    sub.textContent = text || `${total} ${total === 1 ? 'aplicação' : 'aplicações'}`;
  }

  collapse() {
    this.selected = null;
    desktopState.set('ring', null);

    const orbit = this.querySelector('#paje-orbit');
    orbit.style.setProperty('--spin', '0deg');
    orbit.querySelectorAll('.paje-node-inner').forEach(inner => inner.style.setProperty('--spin', '0deg'));

    this.querySelectorAll('[data-cat]').forEach(node => node.classList.remove('is-selected'));
    this.querySelector('#paje-fan').classList.remove('is-open');
    this.querySelector('#paje-radial').style.removeProperty('--accent');
    this.querySelector('#paje-core-label').textContent = 'PAJÉ OS';
    this.querySelector('#paje-core-sub').textContent = 'selecione uma categoria';
  }

  /** Abrir leva de volta ao modo desktop: a janela vive lá. */
  launch(appId) {
    desktopState.set('mode', 'desktop');

    // O atalho do anel não abre nada: entrega a busca, que é o que serve para
    // 138 programas.
    if (appId === '__menu') {
      desktopState.set('launcherOpen', true);
      return;
    }

    windows.open(appId);
  }

  setupEvents() {
    this.querySelectorAll('[data-cat]').forEach(node => {
      this.listen(node, 'click', () => this.select(node.dataset.cat));
    });

    this.listen(this.querySelector('#paje-core'), 'click', () => this.collapse());

    // Setas percorrem o anel; Escape recolhe.
    this.listen(window, 'keydown', (event) => {
      if (desktopState.get('mode') !== 'futurista') return;

      if (event.key === 'Escape' && this.selected) {
        event.preventDefault();
        // O Escape que recolhe o leque não é o mesmo que sai do modo. Os dois
        // atalhos escutam a mesma janela, então parar a propagação aqui é o
        // que impede um toque só de fazer as duas coisas.
        event.stopImmediatePropagation();
        return this.collapse();
      }
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

      event.preventDefault();
      const current = this.categories.findIndex(category => category.id === this.selected);
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = (current + step + this.categories.length) % this.categories.length;
      // Zerar antes evita que o select() entenda o movimento como um toque
      // repetido na mesma categoria e recolha o leque.
      this.selected = null;
      this.select(this.categories[next].id);
    });

    this.bindOnce();
  }
}

if (!customElements.get('paje-radial')) {
  customElements.define('paje-radial', PajeRadial);
}
