/**
 * Pajé Desktop — <paje-hud>
 *
 * A leitura do sistema no modo futurista, em três regiões:
 *
 * • **À esquerda, a máquina** — processador, memória, rede e a fila de
 *   processamento. Tudo vem de `/api/system` (psutil no backend) e da fila real
 *   do ComfyUI; o navegador não enxerga nada disso sozinho.
 * • **À direita, quem opera** — a câmera, o agente em VRM e o console de voz.
 * • **Embaixo, a análise** — uma linha do tempo por assunto, que também é o
 *   caminho mais curto para a aplicação de cada um.
 *
 * Este componente desenha a coluna da máquina e hospeda os outros; cada peça
 * da direita e da faixa de baixo é um componente com vida própria.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { escapeHtml, formatDuration } from '../../../../paje-ui/js/core/format.js';
import { monitor } from '../services/SystemMonitor.js';
import { live } from '../../../../paje-ui/js/core/Events.js';

import './PajeCamera.js';
import './PajeAgent.js';
import './PajeVoice.js';
import './PajeAnalysis.js';

function formatBytes(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = Number(bytes) || 0;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 1).replace('.', ',')} ${units[unit]}`;
}

/** Série temporal como um caminho SVG. */
function sparkline(values, width = 150, height = 34, max = null) {
  if (!values.length) return '';

  const peak = max ?? Math.max(1, ...values);
  const step = width / Math.max(1, values.length - 1);

  const points = values.map((value, index) =>
    `${(index * step).toFixed(1)},${(height - (value / peak) * height).toFixed(1)}`);

  return `M0,${height} L${points.join(' L')} L${width},${height} Z`;
}

export class PajeHud extends PajeElement {
  constructor() {
    super();
    /**
     * O que o ComfyUI está fazendo agora, vindo pelo canal ao vivo.
     *
     * A sondagem de quatro em quatro segundos dizia "há algo na fila"; isto
     * diz "passo 6 de 8, no nó 7", no instante em que acontece. Um painel de
     * processamento que atualiza a cada quatro segundos mostra sempre o
     * passado recente.
     */
    this.live = { queue: null, progress: null, channel: 'desligado' };
  }

  render() {
    this.innerHTML = `
      <div class="paje-hud" id="paje-hud">
        <span class="paje-hud-corner is-tl"></span>
        <span class="paje-hud-corner is-tr"></span>
        <span class="paje-hud-corner is-bl"></span>
        <span class="paje-hud-corner is-br"></span>
        <span class="paje-hud-scan"></span>

        <header class="paje-hud-head" id="paje-hud-head"></header>

        <section class="paje-hud-dock is-left">
          <article class="paje-card" id="paje-card-cpu"></article>
          <article class="paje-card" id="paje-card-mem"></article>
          <article class="paje-card" id="paje-card-net"></article>
          <article class="paje-card" id="paje-card-queue"></article>
        </section>

        <section class="paje-hud-dock is-right">
          <paje-camera></paje-camera>
          <paje-agent></paje-agent>
          <paje-voice></paje-voice>
        </section>

        <section class="paje-hud-strip">
          <paje-analysis></paje-analysis>
        </section>
      </div>
    `;
  }

  /* -------------------------------- painéis -------------------------------- */

  draw() {
    const snapshot = monitor.snapshot;

    this.querySelector('#paje-hud-head').innerHTML = snapshot
      ? `
        <span class="paje-hud-id">
          <strong>${escapeHtml(snapshot.host)}</strong>
          <span>Tribo OS · ativo há ${formatDuration(snapshot.uptime)}</span>
        </span>
        <span class="paje-hud-badge ${monitor.online ? 'is-on' : 'is-off'}">
          ${monitor.online ? 'telemetria ativa' : 'sem telemetria'}
        </span>
      `
      : `<span class="paje-hud-id"><strong>Tribo OS</strong><span>aguardando o backend…</span></span>`;

    this.drawCpu(snapshot);
    this.drawMemory(snapshot);
    this.drawNetwork(snapshot);
    this.drawQueue();
  }

  card(id, title, meta, body) {
    const host = this.querySelector(id);
    if (!host) return;

    host.innerHTML = `
      <header class="paje-card-head">
        <h3>${title}</h3>
        ${meta ? `<span>${meta}</span>` : ''}
      </header>
      ${body}
    `;
  }

  drawCpu(snapshot) {
    if (!Array.isArray(snapshot?.cpu?.cores)) return this.card('#paje-card-cpu', 'Processador', '', '<p class="paje-card-idle">—</p>');

    const { cpu } = snapshot;
    const cores = cpu.cores.map((value, index) => `
      <span class="paje-core-bar" title="núcleo ${index}: ${value.toFixed(0)}%">
        <i style="height: ${Math.max(3, value)}%"></i>
      </span>
    `).join('');

    this.card('#paje-card-cpu', 'Processador', `${cpu.count} núcleos`, `
      <div class="paje-big">${cpu.percent.toFixed(0)}<small>%</small></div>
      <div class="paje-cores">${cores}</div>
      <svg class="paje-spark" viewBox="0 0 150 34" preserveAspectRatio="none">
        <path d="${sparkline(monitor.history.cpu, 150, 34, 100)}" />
      </svg>
      ${cpu.temperature ? `<p class="paje-card-note">${cpu.temperature.toFixed(0)} °C</p>` : ''}
    `);
  }

  drawMemory(snapshot) {
    if (!snapshot?.memory || !snapshot.disk) return this.card('#paje-card-mem', 'Memória', '', '<p class="paje-card-idle">—</p>');

    const { memory, disk } = snapshot;

    this.card('#paje-card-mem', 'Memória', formatBytes(memory.total), `
      <div class="paje-big">${memory.percent.toFixed(0)}<small>%</small></div>
      <p class="paje-card-note">${formatBytes(memory.used)} em uso</p>
      <svg class="paje-spark" viewBox="0 0 150 34" preserveAspectRatio="none">
        <path d="${sparkline(monitor.history.memory, 150, 34, 100)}" />
      </svg>
      <div class="paje-bar" title="disco ${disk.percent}%">
        <i style="width: ${disk.percent}%"></i>
      </div>
      <p class="paje-card-note">disco ${disk.percent.toFixed(0)}% · ${formatBytes(disk.total - disk.used)} livres</p>
    `);
  }

  drawNetwork(snapshot) {
    if (!snapshot?.network) return this.card('#paje-card-net', 'Rede', '', '<p class="paje-card-idle">—</p>');

    const { network } = snapshot;
    const peak = Math.max(monitor.peak('netRecv'), monitor.peak('netSent'));

    this.card('#paje-card-net', 'Rede', 'tráfego', `
      <div class="paje-net-row">
        <span class="paje-net-down">↓ ${formatBytes(network.recv)}/s</span>
        <span class="paje-net-up">↑ ${formatBytes(network.sent)}/s</span>
      </div>
      <svg class="paje-spark is-dual" viewBox="0 0 150 34" preserveAspectRatio="none">
        <path class="is-recv" d="${sparkline(monitor.history.netRecv, 150, 34, peak)}" />
        <path class="is-sent" d="${sparkline(monitor.history.netSent, 150, 34, peak)}" />
      </svg>
      <p class="paje-card-note">
        total ↓ ${formatBytes(network.total_recv)} · ↑ ${formatBytes(network.total_sent)}
      </p>
    `);
  }

  drawQueue() {
    const { progress } = this.live;
    const naFila = this.live.queue;

    const meta = progress ? 'em execução' : (naFila ? `${naFila} na fila` : 'ocioso');
    const percentual = progress && progress.max
      ? Math.round((progress.value / progress.max) * 100)
      : 0;

    this.card('#paje-card-queue', 'Processando', meta, `
      ${progress ? `
        <div class="paje-live">
          <div class="paje-live-head">
            <strong>${progress.value}<small>/${progress.max}</small></strong>
            <span>nó ${escapeHtml(String(progress.node ?? '—'))}</span>
          </div>
          <div class="paje-bar"><i style="width: ${percentual}%"></i></div>
        </div>
      ` : `
        <div class="paje-queue">
          <p class="paje-card-idle">${naFila ? `${naFila} na fila` : "Nenhuma tarefa informada"}</p>
        </div>
      `}
      <p class="paje-card-note paje-live-state" data-on="${this.live.channel === 'ligado'}">
        ${this.live.channel === 'ligado' ? 'ao vivo' : this.live.channel === 'não configurado' ? 'Eventos opcionais não configurados' : 'sem canal ao vivo'}
      </p>
    `);
  }

  /** O que chega do ComfyUI pelo canal do backend. */
  absorb(evento) {
    if (evento.service !== 'comfyui') return;

    if (evento.type === 'status') {
      this.live.queue = evento.data?.status?.exec_info?.queue_remaining ?? null;
      if (!this.live.queue) this.live.progress = null;
    }

    if (evento.type === 'progress') {
      const { value, max, node } = evento.data || {};
      this.live.progress = { value, max, node };
    }

    // Esta versão do ComfyUI manda também o estado nó a nó; dele sai o nome
    // do que está rodando quando o evento simples não vem.
    if (evento.type === 'progress_state') {
      const nos = Object.entries(evento.data?.nodes || {});
      const rodando = nos.find(([, estado]) => estado.state === 'running');
      this.live.progress = rodando
        ? { value: rodando[1].value, max: rodando[1].max, node: rodando[1].node_id ?? rodando[0] }
        : null;
    }

    this.drawQueue();
  }

  setupEvents() {
    globalEventBus.on('paje:system', () => this.draw());

    globalEventBus.on('paje:evento', (evento) => this.absorb(evento));
    globalEventBus.on('paje:ao-vivo', ({ state }) => {
      this.live.channel = state;
      this.drawQueue();
    });

    live.start();
    this.draw();
  }
}

if (!customElements.get('paje-hud')) {
  customElements.define('paje-hud', PajeHud);
}
