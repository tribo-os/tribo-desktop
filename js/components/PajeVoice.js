/**
 * Pajé Desktop — <paje-voice>
 *
 * O console do agente: ouvir, falar e escrever.
 *
 * O osciloscópio continua sendo um analisador de verdade — a diferença é que
 * agora ele tem duas fontes reais: o microfone enquanto o agente escuta e a
 * própria voz do agente enquanto ele responde. Sem nenhuma das duas, ele diz
 * que não há sinal, em vez de desenhar uma onda inventada.
 *
 * Escrever funciona sempre. Ouvir e falar precisam de um gesto — é o navegador
 * que exige isso para abrir o áudio —, e é esse o papel do botão "ativar".
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { escapeHtml } from '../../../../paje-ui/js/core/format.js';
import { agent } from '../services/Agent.js';

/** Quantas falas ficam à vista no console. */
const TURNS = 8;

export class PajeVoice extends PajeElement {
  constructor() {
    super();
    this.raf = null;
    this.turns = [];
  }

  render() {
    this.innerHTML = `
      <article class="paje-card is-voice">
        <header class="paje-card-head">
          <h3>Voz</h3>
          <select class="paje-voice-model" data-model title="Modelo do Ollama"></select>
        </header>

        <canvas class="paje-voice-scope" data-scope width="520" height="40"></canvas>

        <!-- O portão de voz: a barra é o nível do microfone, o traço é o
             limiar a partir do qual isso conta como fala. Ver os dois juntos
             explica sozinho por que o agente respondeu (ou não). -->
        <span class="paje-gate" data-gate hidden>
          <i data-gate-fill></i>
          <b data-gate-mark></b>
        </span>

        <span class="paje-scope-label" data-label>sem sinal</span>

        <div class="paje-voice-log" data-log>
          <p class="paje-voice-turn is-system">pergunte ao Tribo sobre a máquina.</p>
        </div>

        <form class="paje-voice-bar" data-form>
          <button type="button" class="paje-hud-btn" data-enable>ativar áudio</button>
          <button type="button" class="paje-voice-mic" data-mic title="Conversar" disabled>
            <paje-symbol name="waveform" size="14"></paje-symbol>
          </button>
          <input type="text" data-input placeholder="escrever ao agente…"
                 autocomplete="off" spellcheck="false" aria-label="Escrever ao agente" />
          <button type="submit" class="paje-voice-send" data-send title="Enviar">
            <paje-symbol name="send" size="14"></paje-symbol>
          </button>
        </form>
      </article>
    `;
  }

  /* --------------------------------- console --------------------------------- */

  push(role, text) {
    this.turns.push({ role, text });
    if (this.turns.length > TURNS) this.turns = this.turns.slice(-TURNS);
    this.paintLog();
  }

  paintLog(pending = null) {
    const log = this.querySelector('[data-log]');
    if (!log) return;

    const classe = { user: 'is-user', assistant: 'is-agent', erro: 'is-error', system: 'is-system' };

    log.innerHTML = this.turns.map(turn => `
      <p class="paje-voice-turn ${classe[turn.role] || ''}">${escapeHtml(turn.text)}</p>
    `).join('') + (pending ? `<p class="paje-voice-turn is-pending">${escapeHtml(pending)}</p>` : '');

    log.scrollTop = log.scrollHeight;
  }

  /* ------------------------------ osciloscópio ------------------------------ */

  drawScope() {
    const canvas = this.querySelector('[data-scope]');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const middle = height / 2;
    const vivo = Boolean(agent.analyser);

    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = vivo ? '#F3B53F' : 'rgba(230, 126, 34, 0.35)';
    ctx.beginPath();

    if (vivo) {
      const data = new Uint8Array(agent.analyser.frequencyBinCount);
      agent.analyser.getByteTimeDomainData(data);
      const step = width / data.length;

      data.forEach((value, index) => {
        const y = (value / 128) * middle;
        index === 0 ? ctx.moveTo(0, y) : ctx.lineTo(index * step, y);
      });
    } else {
      ctx.moveTo(0, middle);
      ctx.lineTo(width, middle);
    }

    ctx.stroke();

    if (!vivo) {
      const x = (Date.now() / 12) % width;
      ctx.fillStyle = 'rgba(243, 181, 63, 0.8)';
      ctx.fillRect(x, middle - 3, 2, 6);
    }

    this.raf = requestAnimationFrame(() => this.drawScope());
  }

  label() {
    const node = this.querySelector('[data-label]');
    if (!node) return;

    if (agent.conversation) {
      node.textContent = {
        ouvindo: 'conversa aberta — falando fecha o turno na pausa',
        transcrevendo: 'transcrevendo o que foi dito…',
        pensando: 'pensando…',
        falando: 'respondendo — o microfone volta em seguida'
      }[agent.state] || 'conversa aberta';
      return;
    }

    node.textContent = {
      microfone: 'entrada de áudio',
      fala: 'a voz do agente'
    }[agent.source] || 'sem sinal';
  }

  /**
   * O nível e o limiar na mesma barra.
   *
   * A escala é generosa de propósito: fala normal fica na metade da barra, e o
   * traço do limiar logo acima do ruído do cômodo. Quem vê a barra passar do
   * traço entende, sem explicação, o que o agente considera fala.
   */
  paintGate({ level, threshold, speaking }) {
    const portao = this.querySelector('[data-gate]');
    if (!portao || portao.hidden) return;

    const escala = valor => `${Math.min(100, Math.round(valor * 260))}%`;
    portao.dataset.speaking = String(Boolean(speaking));
    this.querySelector('[data-gate-fill]').style.width = escala(level);
    this.querySelector('[data-gate-mark]').style.left = escala(threshold);
  }

  /* -------------------------------- ações -------------------------------- */

  async enable() {
    const button = this.querySelector('[data-enable]');
    button.disabled = true;
    button.textContent = 'abrindo…';

    const ok = await agent.enable();

    button.disabled = false;
    button.textContent = ok ? 'áudio ativo' : 'áudio indisponível';
    button.classList.toggle('is-on', ok);

    const mic = this.querySelector('[data-mic]');
    mic.disabled = !(ok && agent.mic && agent.canListen);

    if (ok && !agent.mic) this.push('system', 'sem microfone — dá para escrever e ouvir a resposta.');
    if (ok && agent.mic && !agent.canListen) {
      this.push('system', 'nenhum serviço de escuta e nenhum reconhecimento no navegador; escreva.');
    }
    if (ok && agent.mic && agent.listener) {
      this.push('system', `escuta pelo ${agent.listener}, no servidor da casa.`);
    }

    this.label();
  }

  send(text) {
    const question = String(text || '').trim();
    if (!question) return;

    this.querySelector('[data-input]').value = '';
    agent.ask(question);
  }

  async fillModels() {
    const select = this.querySelector('[data-model]');
    const modelos = await agent.models();

    if (!modelos.length) {
      select.innerHTML = `<option>Ollama indisponível ou não configurado</option>`;
      select.disabled = true;
      return;
    }

    if (!modelos.includes(agent.model)) modelos.unshift(agent.model);
    select.innerHTML = modelos.map(nome => `
      <option value="${escapeHtml(nome)}" ${nome === agent.model ? 'selected' : ''}>${escapeHtml(nome)}</option>
    `).join('');
  }

  setupEvents() {
    this.listen(this.querySelector('[data-enable]'), 'click', () => this.enable());

    this.listen(this.querySelector('[data-mic]'), 'click', () => {
      // Com serviço de escuta, o botão abre a conversa e não volta a ser
      // necessário: quem fecha o turno é a pausa.
      if (agent.conversation) return agent.hush();
      if (agent.canConverse) {
        if (agent.converse()) return;
      }

      if (agent.listening) return agent.stopListening();
      if (!agent.listen()) this.push('erro', 'a escuta não está disponível neste navegador.');
    });

    this.listen(this.querySelector('[data-form]'), 'submit', (event) => {
      event.preventDefault();
      this.send(this.querySelector('[data-input]').value);
    });

    this.listen(this.querySelector('[data-model]'), 'change', (event) => {
      agent.setModel(event.target.value);
      this.push('system', `modelo: ${event.target.value}`);
    });

    globalEventBus.on('paje:agent', (event) => {
      if (event.type === 'fala') this.push(event.role, event.text);
      if (event.type === 'erro') this.push('erro', event.text);
      if (event.type === 'ouvindo') this.paintLog(`… ${event.text}`);

      if (event.type === 'conversa') {
        const portao = this.querySelector('[data-gate]');
        portao.hidden = !event.on;
        this.querySelector('[data-mic]').classList.toggle('is-on', event.on);
        this.querySelector('[data-mic]').title = event.on ? 'Encerrar a conversa' : 'Conversar';
        this.push('system', event.on
          ? 'conversa aberta — fale à vontade; a pausa fecha cada turno.'
          : 'conversa encerrada.');
        if (!event.on) this.label();
      }

      if (event.type === 'portao') this.paintGate(event);

      if (event.type === 'estado') {
        this.querySelector('.paje-card').dataset.state = event.state;
        this.querySelector('[data-mic]')?.classList.toggle('is-on', event.state === 'ouvindo');
        if (event.state === 'transcrevendo') this.paintLog('transcrevendo…');
        if (event.state === 'pensando') this.paintLog('pensando…');
        if (event.state === 'ocioso') this.paintLog();
        this.label();
      }
    });

    this.fillModels();
    this.drawScope();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.raf) cancelAnimationFrame(this.raf);
  }
}

if (!customElements.get('paje-voice')) {
  customElements.define('paje-voice', PajeVoice);
}
