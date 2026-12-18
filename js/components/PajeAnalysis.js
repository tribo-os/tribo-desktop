/**
 * Pajé Desktop — <paje-analysis>
 *
 * A faixa de análise do HUD: uma linha do tempo com uma trilha por assunto —
 * disco, tarefas, e-mails, arquivos, gerações e músicas —, no espírito do
 * editor de curvas do After Effects: grade fina, uma curva por propriedade,
 * o valor de agora em destaque e a cabeça de leitura na borda direita.
 *
 * Duas escolhas importam aqui:
 *
 * • **A curva começa vazia e cresce.** Nada de preencher o passado com o valor
 *   de agora só para a faixa parecer cheia: o que se vê é o que foi medido
 *   desde que o sistema subiu.
 *
 * • **Cada trilha é um atalho.** Clicar em "e-mails" abre o Tupã, em "disco"
 *   abre o Saci. O gráfico é referência visual e porta de entrada ao mesmo
 *   tempo — é para isso que ele fica à mão.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { monitor } from '../services/SystemMonitor.js';
import { context } from '../services/ContextFeed.js';
import { windows } from '../services/WindowManager.js';
import { appById } from '../services/AppRegistry.js';
import { desktopState } from '../services/DesktopState.js';

/** Uma leitura a cada três segundos, oitenta leituras: quatro minutos à vista. */
const SAMPLE_MS = 3000;
const POINTS = 80;

const WIDTH = 240;
const HEIGHT = 26;

function gigabytes(bytes) {
  return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} GB`;
}

/** As trilhas, na ordem em que aparecem. */
const TRACKS = [
  {
    id: 'disco', label: 'Disco', accent: '#E67E22', app: 'saci', ceiling: 100,
    read: () => {
      const disk = monitor.snapshot?.disk;
      if (!disk) return { value: null, text: '—', detail: 'sem telemetria' };
      return {
        value: disk.percent,
        text: `${Math.round(disk.percent)}%`,
        detail: `${gigabytes(disk.total - disk.used)} livres`
      };
    }
  },
  {
    id: 'tarefas', label: 'Tarefas', accent: '#3498DB', app: null,
    read: () => {
      const total = monitor.snapshot?.processes;
      if (total == null) return { value: null, text: '—', detail: 'sem telemetria' };
      const topo = monitor.processes[0];
      return {
        value: total,
        text: String(total),
        detail: topo ? `${topo.name} ${topo.cpu.toFixed(0)}%` : 'processos ativos'
      };
    }
  },
  {
    id: 'emails', label: 'E-mails', accent: '#9B59B6', app: 'tupa',
    read: () => {
      const naoLidas = context.summary().unread;
      const pessoa = context.people(1)[0];
      return {
        value: naoLidas,
        text: String(naoLidas),
        detail: pessoa ? `último: ${pessoa.name}` : 'nenhuma mensagem'
      };
    }
  },
  {
    id: 'arquivos', label: 'Arquivos', accent: '#2ECC71', app: 'saci',
    read: () => {
      const total = context.summary().files;
      const recente = context.files(1)[0];
      return {
        value: total,
        text: String(total),
        detail: recente ? recente.name : 'espaço de trabalho'
      };
    }
  },
  {
    id: 'geracoes', label: 'Gerações', accent: '#E74C3C', app: 'iara',
    read: () => {
      const total = context.summary().generations;
      return { value: total, text: String(total), detail: total ? 'imagens da Iara' : 'nenhuma imagem' };
    }
  },
  {
    id: 'musicas', label: 'Músicas', accent: '#D4A017', app: 'uirapuru',
    read: () => {
      const total = context.summary().tracks;
      return { value: total, text: String(total), detail: total ? 'faixas na biblioteca' : 'biblioteca vazia' };
    }
  }
].filter(track => !track.app || appById(track.app));

export class PajeAnalysis extends PajeElement {
  constructor() {
    super();
    /** Uma série por trilha, crescendo da esquerda para a direita. */
    this.series = new Map(TRACKS.map(track => [track.id, []]));
    this.started = Date.now();
    this.timer = null;
  }

  render() {
    this.innerHTML = `
      <article class="paje-card is-analysis">
        <header class="paje-card-head">
          <h3>Análise</h3>
          <span data-ruler>reunindo leituras…</span>
        </header>

        <div class="paje-tracks">
          ${TRACKS.map(track => `
            <button type="button" class="paje-track" data-track="${track.id}"
                    ${track.app ? `data-app="${track.app}"` : ''} style="--accent: ${track.accent}">
              <span class="paje-track-name">${track.label}</span>

              <svg class="paje-track-curve" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none">
                <path class="is-area" data-area d=""></path>
                <path class="is-line" data-line d=""></path>
              </svg>

              <span class="paje-track-value" data-value>—</span>
              <span class="paje-track-detail" data-detail></span>
              ${track.app ? `<span class="paje-track-open">abrir</span>` : ''}
            </button>
          `).join('')}
        </div>
      </article>
    `;
  }

  /* -------------------------------- leitura -------------------------------- */

  sample() {
    TRACKS.forEach(track => {
      const { value } = track.read();
      if (value == null) return;

      const serie = this.series.get(track.id);
      serie.push(value);
      if (serie.length > POINTS) serie.shift();
    });

    this.paint();
  }

  /**
   * Caminho da curva e da área sob ela, na escala da própria trilha.
   *
   * A janela acompanha o que já foi medido: com dez leituras, a curva ocupa a
   * faixa inteira e a régua diz "últimos 30 s"; quando o buffer enche, a
   * janela para de crescer e passa a correr. Assim o gráfico nunca é um
   * risquinho espremido no canto direito esperando o tempo passar.
   */
  path(values, ceiling) {
    if (values.length < 2) return { line: '', area: '' };

    const peak = ceiling || Math.max(1, ...values);
    const step = WIDTH / (values.length - 1);

    const pontos = values.map((value, index) =>
      `${(index * step).toFixed(1)},${(HEIGHT - (value / peak) * (HEIGHT - 2) - 1).toFixed(1)}`);

    const line = `M${pontos.join(' L')}`;
    return { line, area: `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z` };
  }

  paint() {
    TRACKS.forEach(track => {
      const node = this.querySelector(`[data-track="${track.id}"]`);
      if (!node) return;

      const { text, detail } = track.read();
      const { line, area } = this.path(this.series.get(track.id), track.ceiling);

      node.querySelector('[data-line]').setAttribute('d', line);
      node.querySelector('[data-area]').setAttribute('d', area);
      node.querySelector('[data-value]').textContent = text;
      node.querySelector('[data-detail]').textContent = detail;
    });

    const ruler = this.querySelector('[data-ruler]');
    if (!ruler) return;

    const pontos = (this.series.get('disco')||[]).length;
    const segundos = Math.round((pontos * SAMPLE_MS) / 1000);
    ruler.textContent = pontos < 2
      ? 'reunindo leituras…'
      : `últimos ${segundos < 60 ? `${segundos} s` : `${Math.round(segundos / 60)} min`}`;
  }

  setupEvents() {
    this.querySelectorAll('[data-app]').forEach(button => {
      this.listen(button, 'click', () => {
        windows.open(button.dataset.app);
        // A janela vive na área de trabalho; o HUD cede o lugar.
        desktopState.set('mode', 'desktop');
      });
    });

    // Os valores acompanham a telemetria; a curva anda no seu próprio passo.
    globalEventBus.on('paje:system', () => this.paint());
    globalEventBus.on('paje:context-changed', () => this.paint());

    this.sample();
    this.timer = setInterval(() => this.sample(), SAMPLE_MS);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.timer) clearInterval(this.timer);
  }
}

if (!customElements.get('paje-analysis')) {
  customElements.define('paje-analysis', PajeAnalysis);
}
