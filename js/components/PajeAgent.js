/**
 * Pajé Desktop — <paje-agent>
 *
 * A cara do agente: um avatar VRM desenhado com three.js.
 *
 * Três cuidados definem este componente:
 *
 * • **Só acorda no modo futurista.** O avatar tem 13 MB e um laço de
 *   renderização; carregá-lo com a área de trabalho seria cobrar de todo mundo
 *   um custo que só o HUD usa. Ao sair do modo, o laço para — GPU parada é GPU
 *   disponível para as aplicações abertas.
 *
 * • **A boca não é animação, é medida.** O nível que abre a boca vem do áudio
 *   que está tocando de fato, quadro a quadro (ver services/Agent.js). Quando o
 *   agente se cala, a boca fecha porque o nível caiu, não porque acabou um
 *   tempo combinado.
 *
 * • **Sem avatar, ele diz que não tem.** Se o arquivo não estiver lá, o painel
 *   oferece carregar um `.vrm` do disco em vez de desenhar um boneco qualquer.
 */

import { PajeElement } from '../../../../paje-ui/js/core/PajeElement.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { desktopState } from '../services/DesktopState.js';

/** O avatar que veio com o sistema. Trocar é copiar outro arquivo por cima. */
const AVATAR = new URL('../../agent/avatar.vrm', import.meta.url);

export class PajeAgent extends PajeElement {
  constructor() {
    super();
    this.booted = false;
    this.running = false;
    this.raf = null;

    this.three = null;
    this.vrm = null;
    this.gazeBase = 1.35;
    this.mouth = 0;
    this.blink = { next: 1.4, closing: 0 };
    this.gaze = { x: 0, y: 0 };
  }

  render() {
    this.innerHTML = `
      <article class="paje-card is-agent">
        <header class="paje-card-head">
          <h3>Agente</h3>
          <span data-status>adormecido</span>
        </header>

        <div class="paje-agent-stage" data-stage>
          <canvas data-canvas></canvas>
          <div class="paje-agent-idle" data-idle>
            <span data-message>o agente acorda no modo futurista</span>
            <label class="paje-hud-btn" data-pick hidden>
              carregar .vrm
              <input type="file" accept=".vrm,.glb" hidden data-file />
            </label>
          </div>
        </div>
      </article>
    `;
  }

  /* ------------------------------- estados ------------------------------- */

  status(text) {
    const node = this.querySelector('[data-status]');
    if (node) node.textContent = text;
  }

  message(text, { pick = false } = {}) {
    const idle = this.querySelector('[data-idle]');
    const node = this.querySelector('[data-message]');
    const label = this.querySelector('[data-pick]');

    if (node) node.textContent = text;
    if (label) label.hidden = !pick;
    if (idle) idle.hidden = false;
  }

  /* -------------------------------- cena -------------------------------- */

  async boot(source = AVATAR) {
    if (this.booting) return;
    this.booting = true;
    this.status('acordando');
    this.message('preparando a cena…');

    try {
      const [THREE, { GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([
        import('three'),
        import('three/addons/loaders/GLTFLoader.js'),
        import('@pixiv/three-vrm')
      ]);

      const canvas = this.querySelector('[data-canvas]');
      const stage = this.querySelector('[data-stage]');

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

      // O tamanho da tela é assunto do CSS, nunca do buffer. Fixar isto aqui
      // também protege de uma folha de estilo que chegue atrasada: sem isso,
      // o buffer viraria altura e o palco cresceria a cada quadro.
      Object.assign(canvas.style, {
        position: 'absolute', inset: '0', width: '100%', height: '100%'
      });

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);

      // Luz da frente para o rosto, contraluz laranja para recortá-lo do HUD.
      const key = new THREE.DirectionalLight(0xfff2e0, 2.1);
      key.position.set(0.6, 1.6, 1.4);
      const rim = new THREE.DirectionalLight(0xe67e22, 2.4);
      rim.position.set(-1.2, 1.3, -1.1);
      scene.add(key, rim, new THREE.HemisphereLight(0xcfd8ff, 0x1a1208, 1.1));

      // Alvo do olhar: o avatar acompanha quem está olhando para ele.
      const target = new THREE.Object3D();
      scene.add(target);

      // O relógio é uma subtração: THREE.Clock está depreciado no three 0.185
      // e um avatar respirando não precisa de mais do que isto.
      this.three = { THREE, renderer, scene, camera, stage, target, time: 0, last: performance.now() };

      this.message('carregando o avatar…');
      await this.load(source, { GLTFLoader, VRMLoaderPlugin, VRMUtils });

      this.resize();
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(stage);

      this.booted = true;
      this.querySelector('[data-idle]').hidden = true;
      this.status('ocioso');
    } catch (error) {
      this.status('sem avatar');
      this.message(`não consegui desenhar o agente (${error.message})`, { pick: true });
    } finally {
      this.booting = false;
    }
  }

  async load(source, { GLTFLoader, VRMLoaderPlugin, VRMUtils }) {
    const { THREE, scene } = this.three;
    const loader = new GLTFLoader();
    loader.register(parser => new VRMLoaderPlugin(parser));

    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        typeof source === 'string' ? source : source.href,
        resolve,
        progress => {
          if (!progress.total) return;
          this.message(`carregando o avatar… ${Math.round((progress.loaded / progress.total) * 100)}%`);
        },
        reject
      );
    });

    const vrm = gltf.userData.vrm;
    if (!vrm) throw new Error('o arquivo não é um VRM');

    if (this.vrm) {
      scene.remove(this.vrm.scene);
      VRMUtils.deepDispose(this.vrm.scene);
    }

    // Modelos VRM 0.x nascem de costas para a câmera.
    VRMUtils.rotateVRM0(vrm);
    // O enquadramento é fechado; sem isso, partes somem ao sair da caixa.
    vrm.scene.traverse(object => { object.frustumCulled = false; });

    scene.add(vrm.scene);
    this.vrm = vrm;
    if (vrm.lookAt) vrm.lookAt.target = this.three.target;

    // O enquadramento sai da altura real da cabeça deste avatar.
    const head = vrm.humanoid?.getNormalizedBoneNode('head');
    const alto = new THREE.Vector3();
    head ? head.getWorldPosition(alto) : alto.set(0, 1.35, 0);

    this.three.camera.position.set(0, alto.y - 0.03, 0.95);
    this.three.camera.lookAt(0, alto.y - 0.08, 0);
    this.three.target.position.set(0, alto.y, 1.2);
    // A altura de repouso do olhar: o desvio do quadro parte sempre daqui.
    this.gazeBase = alto.y;
  }

  resize() {
    if (!this.three) return;
    const { renderer, camera, stage } = this.three;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;

    // Medida igual, nada a fazer: um resize que não muda nada não pode
    // realimentar o observador.
    if (width === this.size?.width && height === this.size?.height) return;
    this.size = { width, height };

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  /* ------------------------------- animação ------------------------------- */

  frame() {
    if (!this.running || !this.three) return;

    const { renderer, scene, camera, target } = this.three;

    const now = performance.now();
    // Um salto grande é aba em segundo plano, não tempo vivido.
    const delta = Math.min(0.1, (now - this.three.last) / 1000);
    this.three.last = now;
    this.three.time += delta;
    const time = this.three.time;

    if (this.vrm) {
      const humanoid = this.vrm.humanoid;
      const expressions = this.vrm.expressionManager;

      // Respiração e balanço: o avatar parado ainda está vivo.
      const peito = humanoid?.getNormalizedBoneNode('chest');
      if (peito) peito.rotation.x = Math.sin(time * 1.1) * 0.016;

      const quadril = humanoid?.getNormalizedBoneNode('hips');
      if (quadril) quadril.rotation.y = Math.sin(time * 0.42) * 0.03;

      // Piscar em intervalos irregulares, como gente.
      this.blink.next -= delta;
      if (this.blink.next <= 0) {
        this.blink.closing = 0.16;
        this.blink.next = 1.6 + Math.random() * 3.4;
      }
      if (this.blink.closing > 0) {
        this.blink.closing -= delta;
        expressions?.setValue('blink', Math.max(0, Math.sin((0.16 - this.blink.closing) / 0.16 * Math.PI)));
      } else {
        expressions?.setValue('blink', 0);
      }

      // A boca segue o áudio que está tocando, com queda suave.
      const aberto = Math.max(0, Math.min(1, this.mouth));
      expressions?.setValue('aa', aberto * 0.85);
      expressions?.setValue('ih', aberto * 0.25);
      this.mouth *= 0.82;

      // O olhar acompanha o ponteiro dentro do HUD.
      target.position.x = this.gaze.x * 0.35;
      target.position.y = this.gazeBase + this.gaze.y * 0.2;

      this.vrm.update(delta);
    }

    renderer.render(scene, camera);
    this.raf = requestAnimationFrame(() => this.frame());
  }

  /* ------------------------------ ciclo de vida ------------------------------ */

  async wake() {
    if (!this.booted) await this.boot();
    if (!this.booted || this.running) return;

    this.running = true;
    this.three.last = performance.now();
    this.frame();
  }

  sleep() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.status('adormecido');
  }

  setupEvents() {
    const stage = this.querySelector('[data-stage]');

    desktopState.subscribe('mode', ({ value }) => {
      value === 'futurista' ? this.wake() : this.sleep();
    });

    if (desktopState.get('mode') === 'futurista') this.wake();

    globalEventBus.on('paje:agent', (event) => {
      if (event.type === 'nivel') this.mouth = Math.max(this.mouth, event.level);
      if (event.type === 'estado') {
        this.status({
          ocioso: 'ocioso', ouvindo: 'ouvindo', pensando: 'pensando', falando: 'falando'
        }[event.state] || event.state);
      }
    });

    // O olhar segue o ponteiro pela tela inteira do HUD.
    this.listen(window, 'pointermove', (event) => {
      this.gaze.x = (event.clientX / window.innerWidth) * 2 - 1;
      this.gaze.y = -((event.clientY / window.innerHeight) * 2 - 1);
    });

    // Arrastar um .vrm sobre o palco troca o avatar.
    this.listen(stage, 'dragover', (event) => event.preventDefault());
    this.listen(stage, 'drop', (event) => {
      event.preventDefault();
      const file = event.dataTransfer?.files?.[0];
      if (file) this.swap(file);
    });

    this.listen(this.querySelector('[data-file]'), 'change', (event) => {
      const file = event.target.files?.[0];
      if (file) this.swap(file);
    });
  }

  /** Troca o avatar por um arquivo do disco, só nesta sessão. */
  async swap(file) {
    const url = URL.createObjectURL(file);
    this.booted = false;
    this.sleep();
    await this.boot(url);
    if (this.booted) this.wake();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.sleep();
    this.observer?.disconnect();
  }
}

if (!customElements.get('paje-agent')) {
  customElements.define('paje-agent', PajeAgent);
}
