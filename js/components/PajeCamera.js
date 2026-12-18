/**
 * Pajé Desktop — <paje-camera>
 *
 * A câmera do HUD, com botão para ligar e desligar.
 *
 * Duas regras de honestidade aqui: a imagem nunca é decorativa — ou há um
 * fluxo de vídeo real ou o painel diz o que houve —, e desligar desliga mesmo,
 * encerrando as trilhas do dispositivo em vez de só esconder o quadro. Numa
 * câmera, a luz acesa sem imagem na tela é um defeito grave.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';

export class PajeCamera extends PajeElement {
  constructor() {
    super();
    this.stream = null;
    /** 'desligada' | 'ligando' | 'ativa' | 'recusada' | 'ausente' */
    this.state = 'desligada';
  }

  render() {
    this.innerHTML = `
      <article class="paje-card is-camera">
        <header class="paje-card-head">
          <h3>Câmera</h3>
          <button type="button" class="paje-hud-btn" data-toggle>ligar</button>
        </header>

        <div class="paje-camera-frame">
          <video data-video autoplay muted playsinline></video>
          <span class="paje-camera-state" data-label>câmera desligada</span>
          <span class="paje-camera-live" data-live>● ao vivo</span>
        </div>

        <p class="paje-card-note" data-detail>nenhum dispositivo aberto</p>
      </article>
    `;
  }

  /**
   * O `data-state` do cartão é o gancho do CSS; o rótulo tem gancho próprio.
   * Os dois separados não é preciosismo: quando o cartão também respondia por
   * `[data-state]`, era ele que a busca encontrava — e escrever o texto nele
   * apagava o botão, o quadro e o vídeo de uma vez.
   */
  paint() {
    const card = this.querySelector('.paje-card');
    const label = this.querySelector('[data-label]');
    const toggle = this.querySelector('[data-toggle]');
    if (!card || !label || !toggle) return;

    card.dataset.state = this.state;
    toggle.textContent = this.state === 'ativa' ? 'desligar' : 'ligar';
    toggle.disabled = this.state === 'ligando';

    // Com a câmera ligada o rótulo some — e string vazia é um valor válido
    // aqui, não uma falta. Por isso a checagem é de chave, não de verdade.
    const textos = {
      desligada: 'câmera desligada',
      ligando: 'abrindo o dispositivo…',
      ativa: '',
      recusada: 'permissão recusada',
      ocupada: 'não consegui abrir o dispositivo',
      insegura: 'a câmera exige https ou localhost',
      ausente: 'nenhuma câmera encontrada'
    };
    label.textContent = this.state in textos ? textos[this.state] : this.state;
  }

  detail(text) {
    const node = this.querySelector('[data-detail]');
    if (node) node.textContent = text;
  }

  /** Por que não há imagem — cada motivo tem o seu nome. */
  diagnose(error) {
    const nome = error?.name || '';
    if (['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError'].includes(nome)) return 'ausente';
    if (['NotAllowedError', 'SecurityError', 'PermissionDeniedError'].includes(nome)) return 'recusada';
    if (['NotReadableError', 'TrackStartError', 'AbortError'].includes(nome)) return 'ocupada';
    return 'recusada';
  }

  async start() {
    // Fora de https ou localhost o navegador nem oferece a câmera. Dizer isso
    // é mais útil do que deixar estourar um erro de propriedade indefinida.
    if (!navigator.mediaDevices?.getUserMedia) {
      this.state = 'insegura';
      this.paint();
      this.detail('abra o desktop por localhost ou https');
      return;
    }

    this.state = 'ligando';
    this.paint();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });

      this.stream = stream;
      this.querySelector('[data-video]').srcObject = stream;
      this.state = 'ativa';
      this.paint();

      // O que o dispositivo realmente entregou, não o que foi pedido.
      const settings = stream.getVideoTracks()[0]?.getSettings() || {};
      this.detail(`${settings.width || '?'}×${settings.height || '?'}`
        + `${settings.frameRate ? ` · ${Math.round(settings.frameRate)} q/s` : ''}`);
    } catch (error) {
      this.state = this.diagnose(error);
      this.paint();
      this.detail({
        ausente: 'nenhum dispositivo de vídeo neste computador',
        recusada: 'o navegador negou o acesso',
        ocupada: 'em uso por outro programa, ou sem dispositivo de verdade'
      }[this.state] + ` (${error.name || 'erro'})`);
    }
  }

  stop() {
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;

    const video = this.querySelector('[data-video]');
    if (video) video.srcObject = null;

    this.state = 'desligada';
    this.paint();
    this.detail('nenhum dispositivo aberto');
  }

  setupEvents() {
    this.listen(this.querySelector('[data-toggle]'), 'click', () => {
      if (this.state === 'ativa') return this.stop();
      this.start();
    });

    this.paint();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stop();
  }
}

if (!customElements.get('paje-camera')) {
  customElements.define('paje-camera', PajeCamera);
}
