/**
 * Pajé Desktop — <paje-top-fan>
 *
 * Menu radial semicircular invertido colado na barra superior:
 *  - Botão central: Tesseract 4D animado (projeção + sombra real, sem cortes).
 *  - Anéis pontilhados giratórios (sem sonar/radar).
 *  - Camada 1 fixa: Sistema · Desenvolvimento · Criação · Rede · Utilitários
 *    com ícone vetorial parado e Tesseract 4D orbital passando atrás e na frente.
 *  - Camada 2 direcional: parte do ângulo da categoria escolhida para o lado oposto.
 *  - Camada 3: todos os aplicativos da subcategoria no arco externo.
 */

import { APPS, NATIVE, appById } from '../services/AppRegistry.js';
import { windows } from '../services/WindowManager.js';
import { desktopState } from '../services/DesktopState.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { escapeHtml } from '../../../../paje-ui/js/core/format.js';

// --- Matemática 4D do Tesseract (16 vértices, 32 arestas) ---
const VERTS_4D = Array.from({ length: 16 }, (_, i) => [
  (i & 1) ? 1 : -1,
  (i & 2) ? 1 : -1,
  (i & 4) ? 1 : -1,
  (i & 8) ? 1 : -1,
]);
const EDGES_4D = [];
for (let i = 0; i < 16; i++) {
  for (let b = 0; b < 4; b++) {
    const j = i ^ (1 << b);
    if (i < j) EDGES_4D.push([i, j]);
  }
}

export function setupTesseractCanvas(canvas, cssSize) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function projectTesseract(cssSize, t, scaleFactor = 0.175) {
  const cx = cssSize / 2;
  const cy = cssSize / 2;
  const scale = cssSize * scaleFactor;
  const cosXW = Math.cos(t * 0.78), sinXW = Math.sin(t * 0.78);
  const cosYZ = Math.cos(t * 0.52), sinYZ = Math.sin(t * 0.52);
  const cosXZ = Math.cos(t * 0.34), sinXZ = Math.sin(t * 0.34);

  return VERTS_4D.map(([x, y, z, w]) => {
    const x1 = x * cosXW - w * sinXW;
    const w1 = x * sinXW + w * cosXW;
    const y1 = y * cosYZ - z * sinYZ;
    const z1 = y * sinYZ + z * cosYZ;
    const x2 = x1 * cosXZ - z1 * sinXZ;
    const z2 = x1 * sinXZ + z1 * cosXZ;
    const d4 = 3.2 / (3.2 - w1);
    const x3 = x2 * d4, y3 = y1 * d4, z3 = z2 * d4;
    const d3 = 3.8 / (3.8 - z3 * 0.45);
    return [cx + x3 * d3 * scale, cy + y3 * d3 * scale, z3, w1];
  });
}

export function drawTesseractEdges(ctx, cssSize, proj, color, mode = 'all', lineWidth = 1.2) {
  ctx.clearRect(0, 0, cssSize, cssSize);
  ctx.save();
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = mode === 'front' || mode === 'all' ? 6 : 3;

  for (const [a, b] of EDGES_4D) {
    const [x1, y1, z1, w1] = proj[a];
    const [x2, y2, z2, w2] = proj[b];
    const avgZ = (z1 + z2) * 0.5;
    if (mode === 'back' && avgZ >= 0) continue;
    if (mode === 'front' && avgZ < 0) continue;

    const wFactor = (w1 + w2) * 0.22 + 0.65;
    ctx.strokeStyle = color;
    ctx.globalAlpha = mode === 'back'
      ? Math.max(0.18, Math.min(0.45, 0.36 * wFactor))
      : Math.max(0.55, Math.min(0.98, 0.86 * wFactor));
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

// --- Ícones vetoriais HUD para Subcategorias (Camada 2) ---
const SUB_ICONS = {
  cfg: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
  dsk: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg>`,
  mon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
  ide: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  db:  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
  ctr: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  cli: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
  vec: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/></svg>`,
  img: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
  aud: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
  brw: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  com: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  doc: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  sec: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  nat: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
};

// --- Taxonomia fixa (Camada 1) + Subcategorias (Camada 2) ---
const ROOT_CATEGORIES = [
  {
    id: 'sistema', label: 'Sistema', angle: -60, accent: '#f59e0b',
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    subs: [
      { id: 'cfg', label: 'Configurações' },
      { id: 'dsk', label: 'Armazenamento' },
      { id: 'mon', label: 'Monitor & Logs' },
    ],
  },
  {
    id: 'dev', label: 'Desenvolvimento', angle: -30, accent: '#38bdf8',
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg>`,
    subs: [
      { id: 'ide', label: 'Código & IDE' },
      { id: 'db',  label: 'Banco de Dados' },
      { id: 'ctr', label: 'Containers' },
      { id: 'cli', label: 'Terminal' },
    ],
  },
  {
    id: 'criacao', label: 'Criação', angle: 0, accent: '#c084fc',
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/></svg>`,
    subs: [
      { id: 'vec', label: 'Design & Vetor' },
      { id: 'img', label: 'Imagem' },
      { id: 'aud', label: 'Áudio & Música' },
    ],
  },
  {
    id: 'rede', label: 'Redes', angle: 30, accent: '#34d399',
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="3.6" y1="9" x2="20.4" y2="9"/><line x1="3.6" y1="15" x2="20.4" y2="15"/><path d="M12 3a14 14 0 0 0 0 18M12 3a14 14 0 0 1 0 18"/></svg>`,
    subs: [
      { id: 'brw', label: 'Navegação' },
      { id: 'com', label: 'Comunicação' },
    ],
  },
  {
    id: 'ferramentas', label: 'Utilitários', angle: 60, accent: '#fb7185',
    icon: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
    subs: [
      { id: 'doc', label: 'Documentos' },
      { id: 'sec', label: 'Segurança' },
      { id: 'nat', label: 'Programas' },
    ],
  },
];

function classifyApp(app) {
  const hay = `${app.id || ''} ${app.name || ''} ${app.subtitle || ''} ${app.systemCategory || ''}`.toLowerCase();

  // Sistema
  if (/(configur|loja|suporte|ajust|settings|store)/.test(hay)) return ['sistema', 'cfg'];
  if (/(saci|disco|partic|storage|file)/.test(hay)) return ['sistema', 'dsk'];
  if (/(log|process|monitor|diagnost)/.test(hay)) return ['sistema', 'mon'];

  // Desenvolvimento
  if (/(dbgate|tribo-db|tribo db|postgres|mysql|sqlite|banco|database|sql)/.test(hay)) return ['dev', 'db'];
  if (/(podman|docker|container|kube)/.test(hay)) return ['dev', 'ctr'];
  if (/(terminal|console|shell|ssh|tmux)/.test(hay)) return ['dev', 'cli'];
  if (/(code|ide|estúdio|studio|git-apps|apps git|dev|editor de c)/.test(hay)) return ['dev', 'ide'];

  // Criação
  if (/(designcraft|stencilcraft|inkscape|svg|vetor|vector|cad|draw\.io|diagram)/.test(hay)) return ['criacao', 'vec'];
  if (/(iara|galeria|imagem|image|photo|foto|gimp|blender|3d)/.test(hay)) return ['criacao', 'img'];
  if (/(beethoven|jurupari|audio|áudio|música|music|sound|som|video|vídeo)/.test(hay)) return ['criacao', 'aud'];

  // Rede
  if (/(firefox|chrom|browser|naveg)/.test(hay)) return ['rede', 'brw'];
  if (/(snappymail|mail|email|e-mail|chat|boitat|mensag|irc|matrix)/.test(hay)) return ['rede', 'com'];

  // Utilitários
  if (/(keep|senha|password|vault|chave|key)/.test(hay)) return ['ferramentas', 'sec'];
  if (/(texto|pdf|gridcraft|planilha|sheet|calc|doc|writer|markdown|nota)/.test(hay)) return ['ferramentas', 'doc'];

  if (app.category === 'sistema') return ['sistema', 'cfg'];
  if (app.category === 'dev') return ['dev', 'ide'];
  if (app.category === 'criacao' || app.category === 'midia') return ['criacao', 'vec'];
  if (app.category === 'rede') return ['rede', 'com'];
  return ['ferramentas', 'nat'];
}

function directionalAngles(originDeg, count, stepDeg, minDeg = -76, maxDeg = 76) {
  if (count <= 0) return [];
  if (count === 1) return [Math.max(minDeg, Math.min(maxDeg, originDeg))];
  // Se estiver no centro (0°), espalha simetricamente
  if (Math.abs(originDeg) < 6) {
    const step = Math.min(stepDeg, (maxDeg - minDeg) / Math.max(1, count - 1));
    const total = step * (count - 1);
    return Array.from({ length: count }, (_, i) => -total / 2 + i * step);
  }
  // Esquerda (<0) expande para a direita (+1); Direita (>0) expande para a esquerda (-1)
  const dir = originDeg < 0 ? 1 : -1;
  const available = dir > 0 ? (maxDeg - originDeg) : (originDeg - minDeg);
  const step = Math.min(stepDeg, available / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, i) => originDeg + dir * i * step);
}

class PajeTopFan extends HTMLElement {
  connectedCallback() {
    this.hidden = true;
    this.isOpen = false;
    this.selectedCat = null;
    this.selectedSub = null;
    this.orbitPairs = [];
    this.rafId = 0;

    this.innerHTML = `
      <div class="paje-topfan-backdrop" data-close></div>
      <div class="paje-topfan-stage" id="paje-topfan-stage">
        <svg class="paje-topfan-rings" viewBox="0 0 760 410" aria-hidden="true">
          <circle cx="380" cy="0" r="118" fill="none" stroke="rgba(243,181,63,0.34)" stroke-width="1.2" stroke-dasharray="3 7" class="paje-topfan-ring-1" />
          <circle cx="380" cy="0" r="220" fill="none" stroke="rgba(56,189,248,0.28)" stroke-width="1.2" stroke-dasharray="2 9" class="paje-topfan-ring-2" />
          <circle cx="380" cy="0" r="322" fill="none" stroke="rgba(243,181,63,0.22)" stroke-width="1" stroke-dasharray="5 10" class="paje-topfan-ring-3" />
        </svg>
        <div class="paje-topfan-nodes" id="paje-topfan-nodes"></div>
      </div>
    `;

    this.querySelector('[data-close]').addEventListener('pointerdown', () => this.close());
    window.addEventListener('paje:top-fan-toggle', () => this.toggle());
    window.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && this.isOpen) {
        ev.preventDefault();
        this.close();
      }
    });
    window.addEventListener('resize', () => {
      if (this.isOpen) this.renderNodes();
    });
    globalEventBus.on('tribo:catalog-changed', () => {
      if (this.isOpen) this.renderNodes();
    });
    globalEventBus.on('paje:nativos', () => {
      if (this.isOpen) this.renderNodes();
    });
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    window.dispatchEvent(new Event('tribo:refresh-apps'));
    desktopState.set('launcherOpen', false);
    this.isOpen = true;
    this.hidden = false;
    this.selectedCat = null;
    this.selectedSub = null;
    this.renderNodes();
    requestAnimationFrame(() => this.classList.add('is-open'));
    this.startLoop();
  }

  close() {
    this.isOpen = false;
    this.classList.remove('is-open');
    this.stopLoop();
    setTimeout(() => {
      if (!this.isOpen) this.hidden = true;
    }, 200);
  }

  buildBuckets() {
    const map = new Map();
    for (const cat of ROOT_CATEGORIES) {
      const subMap = new Map();
      for (const s of cat.subs) subMap.set(s.id, []);
      map.set(cat.id, subMap);
    }
    const seen = new Set();
    for (const app of [...APPS, ...NATIVE]) {
      if (!app?.id || seen.has(app.id)) continue;
      seen.add(app.id);
      const [catId, subId] = classifyApp(app);
      const subMap = map.get(catId);
      if (subMap?.has(subId)) subMap.get(subId).push(app);
    }
    return map;
  }

  polar(radius, degFromBottom, width) {
    const rad = (degFromBottom * Math.PI) / 180;
    return {
      x: width / 2 + Math.sin(rad) * radius,
      y: Math.cos(rad) * radius,
    };
  }

  launch(app) {
    this.close();
    if (app.id === 'externo-firefox' && !appById(app.id)) {
      document.querySelector('paje-panel')?.openDockApp(app.id);
      return;
    }
    windows.open(app.id);
  }

  renderNodes() {
    const stage = this.querySelector('#paje-topfan-stage');
    const host = this.querySelector('#paje-topfan-nodes');
    if (!stage || !host) return;
    const width = stage.clientWidth || 760;
    const buckets = this.buildBuckets();
    this.orbitPairs = [];

    const html = [];

    // 1. CAMADA 1 FIXA — 5 categorias raiz nunca mudam de posição
    for (const cat of ROOT_CATEGORIES) {
      const pos = this.polar(118, cat.angle, width);
      const selected = this.selectedCat === cat.id;
      html.push(`
        <button type="button" class="paje-topfan-node paje-topfan-cat ${selected ? 'is-selected' : ''}"
                data-cat="${cat.id}"
                style="left:${pos.x}px; top:${pos.y}px; --cat-accent:${cat.accent}">
          <span class="paje-topfan-orbit" data-orbit-accent="${cat.accent}">
            <canvas class="paje-topfan-orbit-back"></canvas>
            <span class="paje-topfan-orbit-core">${cat.icon}</span>
            <canvas class="paje-topfan-orbit-front"></canvas>
          </span>
          <span class="paje-topfan-cat-label">${escapeHtml(cat.label)}</span>
        </button>
      `);
    }

    // 2. CAMADA 2 DIRECIONAL — parte do ângulo da categoria para o lado oposto
    const catObj = ROOT_CATEGORIES.find(c => c.id === this.selectedCat);
    if (catObj) {
      const subMap = buckets.get(catObj.id);
      const populatedSubs = catObj.subs.filter(s => (subMap?.get(s.id)?.length || 0) > 0);
      const subsToShow = populatedSubs.length ? populatedSubs : catObj.subs;
      const subAngles = directionalAngles(catObj.angle, subsToShow.length, 28, -74, 74);

      if (!this.selectedSub || !subsToShow.some(s => s.id === this.selectedSub)) {
        this.selectedSub = subsToShow[0]?.id || null;
      }

      let activeSubAngle = catObj.angle;
      subsToShow.forEach((sub, idx) => {
        const angle = subAngles[idx];
        const pos = this.polar(220, angle, width);
        const selected = this.selectedSub === sub.id;
        if (selected) activeSubAngle = angle;
        const count = subMap?.get(sub.id)?.length || 0;
        html.push(`
          <button type="button" class="paje-topfan-node paje-topfan-sub ${selected ? 'is-selected' : ''}"
                  data-sub="${sub.id}"
                  title="${escapeHtml(sub.label)} (${count})"
                  style="left:${pos.x}px; top:${pos.y}px; --cat-accent:${catObj.accent}">
            <span class="paje-topfan-sub-icon">${SUB_ICONS[sub.id] || SUB_ICONS.nat}</span>
            <span class="paje-topfan-sub-label">${escapeHtml(sub.label)}</span>
          </button>
        `);
      });

      // 3. CAMADA 3 — Todos os aplicativos da subcategoria no arco externo
      const apps = (subMap?.get(this.selectedSub) || []).slice(0, 12);
      if (apps.length) {
        const appAngles = directionalAngles(activeSubAngle, apps.length, 20, -76, 76);
        apps.forEach((app, idx) => {
          const pos = this.polar(322, appAngles[idx], width);
          const iconHtml = app.logo
            ? `<img src="${escapeHtml(app.logo)}" alt="">`
            : `<paje-symbol name="${escapeHtml(app.icon || 'package')}" size="20"></paje-symbol>`;
          html.push(`
            <button type="button" class="paje-topfan-node paje-topfan-app"
                    data-app-id="${escapeHtml(app.id)}"
                    title="${escapeHtml(app.name)}"
                    style="left:${pos.x}px; top:${pos.y}px; --cat-accent:${catObj.accent}">
              <span class="paje-topfan-app-icon">${iconHtml}</span>
              <span class="paje-topfan-app-name">${escapeHtml(app.name)}</span>
            </button>
          `);
        });
      }
    }

    host.innerHTML = html.join('');

    // Inicializa os pares de canvas HiDPI (trás + frente) de cada categoria
    host.querySelectorAll('.paje-topfan-orbit').forEach(wrap => {
      const backEl = wrap.querySelector('.paje-topfan-orbit-back');
      const frontEl = wrap.querySelector('.paje-topfan-orbit-front');
      const color = wrap.dataset.orbitAccent || '#f3b53f';
      this.orbitPairs.push({
        back: setupTesseractCanvas(backEl, 72),
        front: setupTesseractCanvas(frontEl, 72),
        color,
        size: 72,
      });
    });

    host.querySelectorAll('[data-cat]').forEach(btn => {
      btn.onclick = () => {
        if (this.selectedCat === btn.dataset.cat) {
          this.selectedCat = null;
          this.selectedSub = null;
        } else {
          this.selectedCat = btn.dataset.cat;
          this.selectedSub = null;
        }
        this.renderNodes();
      };
    });

    host.querySelectorAll('[data-sub]').forEach(btn => {
      btn.onclick = () => {
        this.selectedSub = btn.dataset.sub;
        this.renderNodes();
      };
    });

    host.querySelectorAll('[data-app-id]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.appId;
        const app = APPS.find(a => a.id === id) || NATIVE.find(a => a.id === id);
        if (app) this.launch(app);
      };
    });
  }

  startLoop() {
    if (this.rafId) return;
    const tick = now => {
      if (!this.isOpen) {
        this.rafId = 0;
        return;
      }
      const t = now * 0.001;
      for (const pair of this.orbitPairs) {
        const proj = projectTesseract(pair.size, -t * 1.1, 0.18);
        drawTesseractEdges(pair.back, pair.size, proj, pair.color, 'back', 1.0);
        drawTesseractEdges(pair.front, pair.size, proj, pair.color, 'front', 1.25);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }
}

if (!customElements.get('paje-top-fan')) {
  customElements.define('paje-top-fan', PajeTopFan);
}
