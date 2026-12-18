/**
 * Pajé Desktop — DesktopState
 * Modo de exibição e preferências da sessão.
 */

import { Store } from '../../../../paje-ui/js/core/Store.js';

const PREFS_KEY = 'paje_desktop_prefs';
const PERSISTED = ['wallpaper', 'animatedWallpaper', 'animatedWallpaperMode', 'animatedWallpaperIdleSec', 'theme','dockPosition','dockAlign','dockStyle','dockCustom','dockPresets','dockScale','dockCompact','dockAutohide','dockMagnify','dockAnim','dockAnimScale','dockPinned','dockPinnedVersion'];

export const WALLPAPERS = [
  { id: 'saci', label: 'Tribo OS', file: 'wallpaper.png' },
  { id: 'tribal', label: 'Tribal escuro', file: 'paje_dark_tribal.png' },
  { id: 'floresta', label: 'Cyber floresta', file: 'cyber_forest.png' },
  { id: 'matriz', label: 'Matriz amazônica', file: 'amazon_matrix.png' },
  { id: 'constelacao', label: 'Constelação', file: 'shamanic_constellation.png' },
  { id: 'padrao', label: 'Padrão', file: 'paje_default.png' }
];

const DEFAULTS = {
  /** 'desktop' | 'futurista' */
  mode: 'desktop',
  wallpaper: 'saci',
  animatedWallpaper: '',
  animatedWallpaperMode: 'off',
  animatedWallpaperIdleSec: 60,
  theme: 'dark',
  dockPosition:'bottom', dockAlign:'center', dockStyle:'glass',
  dockCustom: { gradType: 'linear', c1: '#1e2433', c2: '#2a3347', c3: '', angle: 135, opacity: 0.78, blur: 18, radius: 18, tilt: 0, thickness: 6, bgImage: '' },
  dockPresets: [],
  dockScale:48, dockCompact:true, dockAutohide:false, dockMagnify:true, dockAnim:'wave', dockAnimScale:1.32,
  dockPinned:['web-saci','terminal','externo-firefox','web-discos','loja'], dockPinnedVersion:1,
  launcherOpen: false,
  settingsOpen: false,
  /** Categoria selecionada no anel do modo futurista. */
  ring: null
};

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    const merged = { ...DEFAULTS };
    PERSISTED.forEach(key => {
      if (saved[key] !== undefined) merged[key] = saved[key];
    });
    if(!['bottom','top','left','right'].includes(merged.dockPosition))merged.dockPosition='bottom';
    if(!['start','center','end'].includes(merged.dockAlign))merged.dockAlign='center';
    if(!['glass','shelf','flat','metal','custom'].includes(merged.dockStyle))merged.dockStyle='glass';
    if(!['wave','bounce','zoom','tilt','none'].includes(merged.dockAnim))merged.dockAnim='wave';
    merged.dockAnimScale=Math.min(1.65,Math.max(1.05,Number(merged.dockAnimScale)||1.32));
    merged.dockScale=Math.min(72,Math.max(32,Number(merged.dockScale)||48));
    if(!Array.isArray(merged.dockPinned))merged.dockPinned=[...DEFAULTS.dockPinned];
    if(saved.dockPinnedVersion!==1){merged.dockPinned=[...new Set(['web-saci','terminal','externo-firefox',...merged.dockPinned])];merged.dockPinnedVersion=1;}
    return merged;
  } catch {
    return { ...DEFAULTS };
  }
}

class DesktopStateStore extends Store {
  constructor() {
    super(loadPrefs());
    this.subscribe(() => this.persist());
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (evt) => {
        if (evt.key !== PREFS_KEY || !evt.newValue) return;
        const fresh = loadPrefs();
        for (const key of PERSISTED) {
          if (JSON.stringify(this.state[key]) !== JSON.stringify(fresh[key])) {
            this.state[key] = fresh[key];
          }
        }
      });
    }
  }

  get(key) {
    return this.state[key];
  }

  set(key, value) {
    this.state[key] = value;
    return value;
  }

  toggle(key) {
    return this.set(key, !this.state[key]);
  }

  toggleMode() {
    return this.set('mode', this.state.mode === 'desktop' ? 'futurista' : 'desktop');
  }

  get wallpaperUrl() {
    const raw = String(this.state.wallpaper || '');
    if (raw.startsWith('custom:')) {
      const fname = raw.slice('custom:'.length);
      return new URL(`/api/paje/wallpapers/file/${encodeURIComponent(fname)}`, document.baseURI).href;
    }
    const chosen = WALLPAPERS.find(item => item.id === raw) || WALLPAPERS[0];
    if (chosen.id === "saci") return new URL("/desktop/wallpaper.png", document.baseURI).href;
    const path = `../../paje-branding/output/wallpapers/master/${chosen.file}`;

    // A URL sai daqui absoluta de propósito. Ela viaja dentro de uma variável
    // CSS, e um caminho relativo numa variável é resolvido contra a folha de
    // estilo que a consome — não contra esta página. Como quem a consome é
    // css/desktop.css, o `../` cairia uma pasta acima do lugar certo.
    return new URL(path, document.baseURI).href;
  }

  persist() {
    const payload = {};
    PERSISTED.forEach(key => { payload[key] = this.state[key]; });
    localStorage.setItem(PREFS_KEY, JSON.stringify(payload));
  }
}

export const desktopState = new DesktopStateStore();
