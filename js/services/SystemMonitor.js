/**
 * Pajé Desktop — SystemMonitor
 *
 * Telemetria real da máquina, vinda de `/api/system` (contadores do FreeBSD). O
 * navegador não enxerga CPU, memória nem rede sozinho — um HUD com números
 * inventados seria só enfeite, então tudo aqui vem medido.
 */

import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { apiFetch } from '../../../../paje-ui/js/core/Api.js';

const TICK_MS = 1500;
/** Quantas leituras os gráficos guardam. */
const HISTORY = 60;

export class SystemMonitor {
  constructor() {
    this.online = false;
    this.snapshot = null;
    this.processes = [];

    /** Séries temporais para os gráficos do HUD. */
    this.history = {
      cpu: new Array(HISTORY).fill(0),
      memory: new Array(HISTORY).fill(0),
      netRecv: new Array(HISTORY).fill(0),
      netSent: new Array(HISTORY).fill(0),
      disk: new Array(HISTORY).fill(0),
      tasks: new Array(HISTORY).fill(0)
    };

    this.timer = null;
    this.ticks = 0;
  }

  start() {
    if (this.timer) return;
    this.tick();
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    this.ticks += 1;

    try {
      const response = await apiFetch('/api/system');
      if (!response.ok) throw new Error(String(response.status));

      const next = await response.json();
      if (!Array.isArray(next?.cpu?.cores) || !next.cpu.cores.every(Number.isFinite) ||
          ![next.cpu.percent,next.memory?.percent,next.disk?.percent,next.network?.recv,
            next.network?.sent,next.processes].every(Number.isFinite)) {
        throw new Error('Incomplete system metrics');
      }
      this.snapshot = next;
      this.online = true;
      this.push();
    } catch {
      this.online = false;
    }

    // Atualize os processos a cada quatro leituras.
    if (this.ticks % 4 === 1) {
      await this.readProcesses();
    }

    globalEventBus.emit('paje:system', { monitor: this });
  }

  push() {
    const { cpu, memory, network, disk } = this.snapshot;
    const shift = (series, value) => {
      series.push(value);
      if (series.length > HISTORY) series.shift();
    };

    shift(this.history.cpu, cpu.percent);
    shift(this.history.memory, memory.percent);
    shift(this.history.netRecv, network.recv);
    shift(this.history.netSent, network.sent);
    shift(this.history.disk, disk.percent);
    shift(this.history.tasks, this.snapshot.processes);
  }

  async readProcesses() {
    try {
      const response = await apiFetch('/api/system/processes?limit=10');
      this.processes = (await response.json()).processes || [];
    } catch {
      this.processes = [];
    }
  }

  /** Pico da série, para escalar os gráficos de rede. */
  peak(series) {
    return Math.max(1, ...this.history[series]);
  }
}

export const monitor = new SystemMonitor();
