import { desktopState } from '../services/DesktopState.js';
import { applyDockAppearance, DEFAULT_DOCK_CUSTOM, dockGradient } from '../services/DockAppearance.js';
import { animateDockIntro, canAnimateDock, readDockIntro, writeDockIntro } from '../services/DockIntro.js';
import { appById, nativeById, APPS, NATIVE } from '../services/AppRegistry.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';

const BUILTIN_STYLES = [
  ['glass', 'Vidro arredondado'],
  ['shelf', 'Base em perspectiva'],
  ['flat', 'Plano escuro'],
  ['metal', 'Metálico clássico'],
  ['custom', 'Personalizado (3D / Degradê)']
];
const POSITIONS = [['bottom', 'Inferior'], ['top', 'Superior'], ['left', 'Esquerda'], ['right', 'Direita']];
const ALIGNS = [['start', 'Início'], ['center', 'Centro'], ['end', 'Final']];
const DEFAULT_PINS = ['web-saci', 'terminal', 'externo-firefox', 'web-discos', 'loja'];
const NAMES = { 'web-saci': 'Saci', terminal: 'Terminal', 'externo-firefox': 'Firefox', 'web-discos': 'Discos', loja: 'Loja' };
const ICONS = { 'web-saci': 'files.svg', terminal: 'terminal.svg', 'externo-firefox': 'firefox.png', 'web-discos': 'discos.svg', loja: 'store.svg' };

const COLOR_SWATCHES = [
  '#0f172a', '#1e2433', '#2a3347', '#18181b', '#090d16', '#334155',
  '#e67e22', '#f59e0b', '#ef4444', '#ec4899', '#a855f7', '#6366f1',
  '#3b82f6', '#0ea5e9', '#06b6d4', '#14b8a6', '#22c55e', '#f8fafc'
];

class PajeDockSettings extends HTMLElement {
  connectedCallback() {
    if (this.firstElementChild) {
      this.sync();
      this.drawPins();
      return;
    }
    this.activePresetIdx = -1;
    this.innerHTML = `<section class="dock-settings-card" aria-label="Personalizar Dock">
      <div class="dock-settings-body">
        <fieldset><legend>Formato</legend><div class="dock-settings-format"><button type="button" data-format="true">Compacto</button><button type="button" data-format="false">Painel expandido</button></div></fieldset>
        <fieldset data-dock-preview>
          <legend>Prévia do Dock</legend>
          <div class="dock-live-preview" data-dock-preview-scene>
            <div class="paje-panel" data-dock-preview-panel aria-hidden="true" inert>
              <span class="paje-start"><img class="paje-start-mark" src="/tribo-mark.svg" alt=""></span>
              <div class="paje-tasks" data-dock-preview-icons></div>
            </div>
          </div>
          <div class="dock-preview-actions">
            <button type="button" data-dock-copy>Editar uma cópia</button>
            <button type="button" data-dock-play>Ver animação</button>
          </div>
        </fieldset>
        <fieldset data-styles>
          <legend>Estilo do Dock</legend>
          <div class="dock-style-grid" data-style-grid></div>
        </fieldset>
        <fieldset data-custom-dock-box>
          <legend>Editor Visual do Dock (Tempo Real)</legend>
          <div style="display:grid;gap:10px;">
            <div style="display:grid;gap:8px;padding:10px;border-radius:10px;border:1px solid var(--paje-color-border,rgba(255,255,255,.12));background:rgba(255,255,255,.02);">
              <span style="font-size:12px;font-weight:600;">Tipo de Degradê</span>
              <div data-grad-grid style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                <button type="button" data-grad-btn="linear" style="display:grid;gap:5px;padding:7px 6px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;text-align:center;">
                  <span data-grad-thumb="linear" style="height:28px;border-radius:6px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.18);">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M5 19 19 5M13 5h6v6"/></svg>
                  </span>
                  <small style="font-size:11px;font-weight:600;">Linear</small>
                </button>
                <button type="button" data-grad-btn="radial" style="display:grid;gap:5px;padding:7px 6px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;text-align:center;">
                  <span data-grad-thumb="radial" style="height:28px;border-radius:6px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.18);">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/></svg>
                  </span>
                  <small style="font-size:11px;font-weight:600;">Radial</small>
                </button>
                <button type="button" data-grad-btn="conic" style="display:grid;gap:5px;padding:7px 6px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;text-align:center;">
                  <span data-grad-thumb="conic" style="height:28px;border-radius:6px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.18);">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>
                  </span>
                  <small style="font-size:11px;font-weight:600;">Cônico</small>
                </button>
              </div>
              <label class="dock-settings-slider" data-angle-row><span>Ângulo / Rotação do Degradê <output data-dc-val="angle"></output></span><input type="range" min="0" max="360" step="5" data-dc="angle"></label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
              <div data-color-slot="c1"></div>
              <div data-color-slot="c2"></div>
              <div data-color-slot="c3"></div>
            </div>
            <label class="dock-settings-slider"><span>Perspectiva 3D (Trapézio) <output data-dc-val="tilt"></output></span><input type="range" min="0" max="55" step="1" data-dc="tilt"></label>
            <label class="dock-settings-slider"><span>Espessura 3D <output data-dc-val="thickness"></output></span><input type="range" min="2" max="20" step="1" data-dc="thickness"></label>
            <label class="dock-settings-slider"><span>Opacidade <output data-dc-val="opacity"></output></span><input type="range" min="15" max="100" step="1" data-dc="opacity"></label>
            <label class="dock-settings-slider"><span>Blur (Vidro) <output data-dc-val="blur"></output></span><input type="range" min="0" max="32" step="1" data-dc="blur"></label>
            <label class="dock-settings-slider"><span>Raio das Bordas <output data-dc-val="radius"></output></span><input type="range" min="0" max="28" step="1" data-dc="radius"></label>
            <div style="display:flex;gap:8px;align-items:center;">
              <label class="paje-btn" style="flex:1;cursor:pointer;text-align:center;font-size:12px;">Imagem de Fundo (Workspace)<input type="file" accept="image/*" data-dc-bg hidden></label>
              <button type="button" class="paje-btn" data-dc-bg-clear style="font-size:12px;">Limpar</button>
            </div>
            <div style="display:flex;gap:8px;align-items:center;padding-top:8px;border-top:1px solid var(--paje-color-border,rgba(255,255,255,.1));">
              <input type="text" class="paje-input" data-dc-preset-name placeholder="Nome do estilo de Dock…" style="flex:1;min-height:34px;font-size:12.5px;">
              <button type="button" class="paje-btn paje-btn-primary" data-dc-save-preset style="min-height:34px;font-size:12px;">+ Salvar estilo</button>
            </div>
          </div>
        </fieldset>
        <fieldset><legend>Posição</legend><div class="dock-settings-segment">${POSITIONS.map(([id, label]) => `<button type="button" data-position="${id}">${label}</button>`).join('')}</div></fieldset>
        <fieldset data-align-group><legend>Alinhamento</legend><div class="dock-settings-segment">${ALIGNS.map(([id, label]) => `<button type="button" data-align="${id}">${label}</button>`).join('')}</div></fieldset>
        <fieldset><legend>Tamanho e animações</legend>
          <label class="dock-settings-toggle">Serpente prateada ao abrir o desktop<input type="checkbox" role="switch" data-dock-intro disabled></label>
          <small class="dock-settings-note" data-dock-intro-status role="status" hidden></small>
          <label class="dock-settings-slider"><span>Escala dos ícones <output data-scale-value></output></span><input type="range" min="32" max="72" step="4" data-scale></label>
          <div style="display:grid;gap:6px;margin:8px 0;">
            <span style="font-size:12px;font-weight:600;">Animação ao passar o mouse</span>
            <div data-anim-grid style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;">
              <button type="button" data-dock-anim-btn="wave" style="display:grid;gap:4px;padding:7px 4px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;place-items:center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="13" width="4" height="6" rx="1"/><rect x="10" y="6" width="4" height="13" rx="1"/><rect x="17" y="13" width="4" height="6" rx="1"/></svg>
                <small style="font-size:10.5px;">Onda</small>
              </button>
              <button type="button" data-dock-anim-btn="bounce" style="display:grid;gap:4px;padding:7px 4px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;place-items:center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 19V5m0 0-4 4m4-4 4 4"/><path d="M5 20h14"/></svg>
                <small style="font-size:10.5px;">Salto</small>
              </button>
              <button type="button" data-dock-anim-btn="zoom" style="display:grid;gap:4px;padding:7px 4px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;place-items:center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M11 8v6M8 11h6M21 21l-4.3-4.3"/></svg>
                <small style="font-size:10.5px;">Zoom</small>
              </button>
              <button type="button" data-dock-anim-btn="tilt" style="display:grid;gap:4px;padding:7px 4px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;place-items:center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 17 8 7h12l-4 10H4Z"/></svg>
                <small style="font-size:10.5px;">3D</small>
              </button>
              <button type="button" data-dock-anim-btn="none" style="display:grid;gap:4px;padding:7px 4px;border-radius:9px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;place-items:center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M6 18 18 6"/></svg>
                <small style="font-size:10.5px;">Off</small>
              </button>
            </div>
          </div>
          <label class="dock-settings-slider" data-anim-scale-row><span>Intensidade da animação <output data-anim-scale-value></output></span><input type="range" min="105" max="165" step="5" data-anim-scale></label>
          <label class="dock-settings-toggle">Ocultar automaticamente<input type="checkbox" role="switch" data-toggle="dockAutohide"></label>
          <label class="dock-settings-toggle">Ampliar ao passar o mouse<input type="checkbox" role="switch" data-toggle="dockMagnify"></label>
        </fieldset>
        <fieldset>
          <legend>Aplicativos fixados no Dock</legend>
          <div data-pins></div>
          <div style="display:flex;gap:8px;align-items:center;margin-top:10px;padding-top:8px;border-top:1px solid var(--paje-color-border,rgba(255,255,255,.1));">
            <select class="paje-input" data-add-pin-select data-tribo-picker="1" data-picker-title="Escolher aplicativo para fixar no Dock" style="flex:1;min-height:34px;font-size:12.5px;"></select>
            <button type="button" class="paje-btn paje-btn-primary" data-add-pin-btn style="min-height:34px;font-size:12px;">+ Fixar no Dock</button>
          </div>
          <small class="dock-settings-note">Clique na lista para buscar qualquer aplicativo com ícones e fixar no Dock.</small>
        </fieldset>
      </div><footer><button type="button" data-reset>Restaurar padrão</button></footer></section>`;

    const preview = this.querySelector('[data-dock-preview-scene]');
    this.querySelector('[data-dock-play]').onclick = () => {
      this.stopPreview?.();
      this.stopPreview = animateDockIntro(this.querySelector('[data-dock-preview-panel]'), preview);
    };
    this.querySelector('[data-dock-copy]').onclick = () => this.editCopy();
    this.bindIntroPreference();

    // Monta seletores de cor inline (nunca abre janela GTK em tela cheia!)
    this.mountInlineColorPicker('c1', 'Cor 1', false);
    this.mountInlineColorPicker('c2', 'Cor 2', false);
    this.mountInlineColorPicker('c3', 'Cor 3', true);

    for (const [attr, key, convert] of [['format', 'dockCompact', v => v === 'true'], ['position', 'dockPosition', v => v], ['align', 'dockAlign', v => v]]) {
      for (const el of this.querySelectorAll('[data-' + attr + ']')) el.onclick = () => desktopState.set(key, convert(el.dataset[attr]));
      desktopState.subscribe(key, () => this.sync());
    }
    const scale = this.querySelector('[data-scale]');
    scale.oninput = () => desktopState.set('dockScale', Number(scale.value));
    desktopState.subscribe('dockScale', () => this.sync());
    for (const btn of this.querySelectorAll('[data-dock-anim-btn]')) {
      btn.onclick = () => {
        const mode = btn.dataset.dockAnimBtn;
        desktopState.set('dockAnim', mode);
        desktopState.set('dockMagnify', mode !== 'none');
      };
    }
    const animScale = this.querySelector('[data-anim-scale]');
    if (animScale) animScale.oninput = () => desktopState.set('dockAnimScale', Number(animScale.value) / 100);
    desktopState.subscribe('dockAnim', () => this.sync());
    desktopState.subscribe('dockAnimScale', () => this.sync());
    for (const el of this.querySelectorAll('[data-toggle]')) {
      el.onchange = () => desktopState.set(el.dataset.toggle, el.checked);
      desktopState.subscribe(el.dataset.toggle, () => this.sync());
    }

    // Botões visuais de tipo de degradê (Linear / Radial / Cônico)
    for (const btn of this.querySelectorAll('[data-grad-btn]')) {
      btn.onclick = () => this.updateCustom({ gradType: btn.dataset.gradBtn });
    }

    for (const el of this.querySelectorAll('[data-dc]')) {
      const k = el.dataset.dc;
      const ev = el.tagName === 'SELECT' ? 'onchange' : 'oninput';
      el[ev] = () => {
        if (k === 'opacity') this.updateCustom({ opacity: Number(el.value) / 100 });
        else if (['angle', 'blur', 'radius', 'tilt', 'thickness'].includes(k)) this.updateCustom({ [k]: Number(el.value) });
        else this.updateCustom({ [k]: el.value });
      };
    }

    const bgFile = this.querySelector('[data-dc-bg]');
    if (bgFile) bgFile.onchange = () => {
      const f = bgFile.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => this.updateCustom({ bgImage: String(r.result || '') });
      r.readAsDataURL(f);
    };
    const bgClr = this.querySelector('[data-dc-bg-clear]');
    if (bgClr) bgClr.onclick = () => this.updateCustom({ bgImage: '' });

    const savePresetBtn = this.querySelector('[data-dc-save-preset]');
    const presetNameInput = this.querySelector('[data-dc-preset-name]');
    if (savePresetBtn) {
      savePresetBtn.onclick = () => {
        const list = Array.isArray(desktopState.get('dockPresets')) ? [...desktopState.get('dockPresets')] : [];
        const cur = { ...(desktopState.get('dockCustom') || {}) };
        const name = (presetNameInput?.value || '').trim();
        if (this.activePresetIdx >= 0 && this.activePresetIdx < list.length && (!name || name === list[this.activePresetIdx].name)) {
          list[this.activePresetIdx] = { name: name || list[this.activePresetIdx].name, config: cur };
        } else {
          list.push({ name: name || `Meu Dock ${list.length + 1}`, config: cur });
          this.activePresetIdx = list.length - 1;
        }
        desktopState.set('dockCompact', true);
        desktopState.set('dockStyle', 'custom');
        desktopState.set('dockPresets', list);
        if (presetNameInput) presetNameInput.value = '';
        this.renderStyleGrid();
      };
    }

    const addPinBtn = this.querySelector('[data-add-pin-btn]');
    const addPinSel = this.querySelector('[data-add-pin-select]');
    if (addPinBtn && addPinSel) {
      addPinBtn.onclick = () => {
        const id = addPinSel.value;
        if (!id) return;
        const pins = [...desktopState.get('dockPinned')];
        if (!pins.includes(id)) desktopState.set('dockPinned', [...pins, id]);
      };
    }

    desktopState.subscribe('dockStyle', () => this.sync());
    desktopState.subscribe('dockCustom', () => this.sync());
    desktopState.subscribe('dockPresets', () => this.renderStyleGrid());
    desktopState.subscribe('dockPinned', () => this.drawPins());
    globalEventBus.on('paje:nativos', () => this.drawPins());
    window.addEventListener('paje:locale-change', () => this.drawPins());

    this.querySelector('[data-reset]').onclick = () => {
      this.activePresetIdx = -1;
      for (const [key, val] of Object.entries({
        dockCompact: true, dockStyle: 'glass',
        dockCustom: { ...DEFAULT_DOCK_CUSTOM },
        dockPosition: 'bottom', dockAlign: 'center', dockScale: 48, dockAutohide: false, dockMagnify: true, dockPinned: [...DEFAULT_PINS]
      })) desktopState.set(key, val);
    };

    this.renderStyleGrid();
    this.sync();
    this.drawPins();
  }

  getCustom() {
    return { ...DEFAULT_DOCK_CUSTOM, ...desktopState.get('dockCustom') };
  }

  updateCustom(patch) {
    desktopState.set('dockCompact', true);
    desktopState.set('dockStyle', 'custom');
    desktopState.set('dockCustom', { ...this.getCustom(), ...patch });
  }

  editCopy() {
    const current = desktopState.get('dockStyle');
    this.activePresetIdx = -1;
    this.querySelector('[data-dc-preset-name]').value = '';
    if (current !== 'custom') {
      const theme = this.ownerDocument.defaultView.getComputedStyle(this.ownerDocument.documentElement);
      const color = (token, fallback) => {
        const value = theme.getPropertyValue(token).trim();
        return /^#[a-f0-9]{6}$/i.test(value) ? value : fallback;
      };
      this.updateCustom({
        ...DEFAULT_DOCK_CUSTOM,
        c1: color('--paje-color-surface-elevated', '#363636'),
        c2: color('--paje-color-bg', '#121212'),
        tilt: current === 'shelf' ? 26 : 0,
        thickness: current === 'shelf' ? 5 : 6
      });
    }
    this.sync();
    this.querySelector('[data-dc-preset-name]').focus();
  }

  async bindIntroPreference() {
    const field = this.querySelector('[data-dock-intro]');
    const status = this.querySelector('[data-dock-intro-status]');
    try {
      field.checked = await readDockIntro();
      field.disabled = false;
      field.onchange = async () => {
        field.disabled = true;
        try {
          await writeDockIntro(field.checked);
          status.hidden = true;
        } catch {
          field.checked = !field.checked;
          status.textContent = 'Não foi possível salvar a animação.';
          status.hidden = false;
        } finally {
          field.disabled = false;
        }
      };
    } catch {
      status.textContent = 'Atualize o Saci pela Loja para salvar a animação de entrada.';
      status.hidden = false;
    }
  }

  syncPreview() {
    this.stopPreview?.();
    this.stopPreview = null;
    const scene = this.querySelector('[data-dock-preview-scene]');
    const icons = this.querySelector('[data-dock-preview-icons]');
    if (!scene || !icons) return;
    applyDockAppearance(scene, desktopState, Math.round(desktopState.get('dockScale') * .55));
    const pinned = desktopState.get('dockPinned').slice(0, 6);
    icons.replaceChildren(...pinned.map(id => {
      const image = appById(id)?.logo || nativeById(id)?.logo ||
        (ICONS[id] && '/app/paje/icons/system/apps/' + ICONS[id]);
      const item = this.ownerDocument.createElement('span');
      item.className = 'dock-item';
      const art = this.ownerDocument.createElement('span');
      art.className = 'dock-art';
      if (image) {
        for (const reflection of [false, true]) {
          const img = this.ownerDocument.createElement('img');
          img.alt = '';
          img.src = image;
          if (reflection) img.className = 'dock-reflection';
          art.append(img);
        }
      } else {
        art.textContent = (NAMES[id] || id).slice(0,1).toUpperCase();
      }
      item.append(art);
      return item;
    }));
    this.querySelector('[data-dock-play]').disabled = !canAnimateDock();
  }

  mountInlineColorPicker(key, label, optional) {
    const host = this.querySelector(`[data-color-slot="${key}"]`);
    if (!host) return;
    host.style.cssText = 'position:relative;display:grid;gap:4px;font-size:12px;';
    host.innerHTML = `
      <span style="display:flex;align-items:center;gap:4px;">
        ${optional ? `<input type="checkbox" data-opt="${key}" style="width:13px;height:13px;">` : ''}
        <span>${label}</span>
      </span>
      <button type="button" data-swatch-btn="${key}" style="display:flex;align-items:center;gap:6px;width:100%;height:32px;padding:3px 7px;border-radius:8px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-surface-alt,#181d29);color:inherit;cursor:pointer;font-size:11.5px;">
        <span data-swatch-dot="${key}" style="width:18px;height:18px;border-radius:5px;border:1px solid rgba(255,255,255,.25);flex-shrink:0;"></span>
        <span data-swatch-hex="${key}" style="font-family:monospace;font-size:11px;opacity:.85;"></span>
      </button>
      <div data-swatch-pop="${key}" hidden style="display:none;position:absolute;top:calc(100% + 4px);left:0;z-index:80;width:210px;padding:8px;border-radius:10px;background:var(--paje-color-surface,#141923);border:1px solid var(--paje-color-border,rgba(255,255,255,.2));box-shadow:0 14px 36px rgba(0,0,0,.6);gap:6px;">
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;" data-palette></div>
        <input type="text" data-hex-in placeholder="#1e2433" maxlength="7" style="width:100%;padding:4px 7px;border-radius:6px;border:1px solid var(--paje-color-border,rgba(255,255,255,.16));background:var(--paje-color-bg,#0d1117);color:inherit;font-family:monospace;font-size:12px;">
      </div>
    `;
    const btn = host.querySelector(`[data-swatch-btn="${key}"]`);
    const pop = host.querySelector(`[data-swatch-pop="${key}"]`);
    const pal = host.querySelector('[data-palette]');
    const hexIn = host.querySelector('[data-hex-in]');
    const optCb = host.querySelector(`[data-opt="${key}"]`);

    const setOpen = (open) => {
      pop.hidden = !open;
      pop.style.display = open ? 'grid' : 'none';
    };

    for (const hex of COLOR_SWATCHES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.cssText = `width:26px;height:22px;border-radius:5px;border:1px solid rgba(255,255,255,.2);background:${hex};cursor:pointer;padding:0;`;
      b.onclick = () => {
        if (optCb) optCb.checked = true;
        this.updateCustom({ [key]: hex });
        setOpen(false);
      };
      pal.appendChild(b);
    }
    hexIn.onchange = () => {
      const v = hexIn.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        if (optCb) optCb.checked = true;
        this.updateCustom({ [key]: v });
        setOpen(false);
      }
    };
    if (optCb) {
      optCb.onchange = () => this.updateCustom({ [key]: optCb.checked ? (this.getCustom()[key] || '#3b82f6') : '' });
    }
    btn.onclick = (e) => {
      e.stopPropagation();
      const willOpen = pop.hidden;
      this.querySelectorAll('[data-swatch-pop]').forEach(p => { p.hidden = true; p.style.display = 'none'; });
      setOpen(willOpen);
      if (willOpen) hexIn.value = this.getCustom()[key] || '#3b82f6';
    };
    this.addEventListener('pointerdown', (e) => { if (!host.contains(e.target)) setOpen(false); });
  }

  renderStyleGrid() {
    const grid = this.querySelector('[data-style-grid]');
    if (!grid) return;
    const currentStyle = desktopState.get('dockStyle');
    const presets = Array.isArray(desktopState.get('dockPresets')) ? desktopState.get('dockPresets') : [];
    grid.innerHTML = '';

    for (const [id, label] of BUILTIN_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.style = id;
      const pressed = desktopState.get('dockCompact') && currentStyle === id && (id !== 'custom' || this.activePresetIdx === -1);
      btn.setAttribute('aria-pressed', String(pressed));
      btn.innerHTML = `<span class="dock-style-preview style-${id}"><i></i><i></i><i></i><i></i></span><small>${label}</small>`;
      btn.onclick = () => {
        this.activePresetIdx = -1;
        desktopState.set('dockCompact', true);
        desktopState.set('dockStyle', id);
        this.renderStyleGrid();
      };
      grid.appendChild(btn);
    }

    presets.forEach((pr, idx) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:relative;display:grid;';
      const btn = document.createElement('button');
      btn.type = 'button';
      const pressed = desktopState.get('dockCompact') && currentStyle === 'custom' && this.activePresetIdx === idx;
      btn.setAttribute('aria-pressed', String(pressed));
      const bg = dockGradient(pr.config || {});
      btn.innerHTML = '<span class="dock-style-preview"><i></i><i></i><i></i><i></i></span><small></small>';
      const preview = btn.firstElementChild;
      preview.style.background = bg;
      preview.style.borderRadius = Math.min(10, Number(pr.config?.radius ?? 10)) + 'px';
      btn.querySelector('small').textContent = pr.name;
      btn.onclick = () => {
        this.activePresetIdx = idx;
        const nameIn = this.querySelector('[data-dc-preset-name]');
        if (nameIn) nameIn.value = pr.name;
        desktopState.set('dockCompact', true);
        desktopState.set('dockStyle', 'custom');
        desktopState.set('dockCustom', { ...pr.config });
        this.renderStyleGrid();
      };
      const del = document.createElement('button');
      del.type = 'button';
      del.title = 'Remover estilo';
      del.textContent = '×';
      del.style.cssText = 'position:absolute;top:4px;right:4px;width:20px;height:20px;min-height:0;padding:0;border-radius:50%;border:0;background:rgba(15,23,42,.85);color:#f87171;cursor:pointer;font-size:13px;line-height:1;';
      del.onclick = (e) => {
        e.stopPropagation();
        const next = presets.filter((_, i) => i !== idx);
        if (this.activePresetIdx === idx) this.activePresetIdx = -1;
        desktopState.set('dockPresets', next);
      };
      wrap.append(btn, del);
      grid.appendChild(wrap);
    });
  }

  sync() {
    const compact = desktopState.get('dockCompact');
    for (const [attr, key] of [['format', 'dockCompact'], ['position', 'dockPosition'], ['align', 'dockAlign']]) {
      for (const el of this.querySelectorAll('[data-' + attr + ']')) {
        el.setAttribute('aria-pressed', String(String(desktopState.get(key)) === el.dataset[attr]));
        el.disabled = !compact && attr === 'align';
      }
    }
    this.querySelector('[data-align-group]').hidden = !compact;
    const size = desktopState.get('dockScale');
    this.querySelector('[data-scale]').value = size;
    this.querySelector('[data-scale-value]').textContent = size + ' px';
    for (const el of this.querySelectorAll('[data-toggle]')) el.checked = desktopState.get(el.dataset.toggle);

    const dc = this.getCustom();
    const setDc = (k, v) => { const e = this.querySelector(`[data-dc="${k}"]`); if (e) e.value = v; };
    const setVal = (k, v) => { const e = this.querySelector(`[data-dc-val="${k}"]`); if (e) e.textContent = v; };
    setDc('angle', dc.angle); setVal('angle', `${dc.angle}°`);
    setDc('tilt', dc.tilt); setVal('tilt', `${dc.tilt}°`);
    setDc('thickness', dc.thickness); setVal('thickness', `${dc.thickness}px`);
    setDc('opacity', Math.round(dc.opacity * 100)); setVal('opacity', `${Math.round(dc.opacity * 100)}%`);
    setDc('blur', dc.blur); setVal('blur', `${dc.blur}px`);
    setDc('radius', dc.radius); setVal('radius', `${dc.radius}px`);

    // Atualiza miniaturas visuais e estado selecionado dos 3 tipos de degradê
    const curType = dc.gradType || 'linear';
    for (const btn of this.querySelectorAll('[data-grad-btn]')) {
      const t = btn.dataset.gradBtn;
      const active = t === curType;
      btn.setAttribute('aria-pressed', String(active));
      btn.style.borderColor = active ? 'var(--paje-color-primary, #3b82f6)' : 'var(--paje-color-border, rgba(255,255,255,.16))';
      btn.style.boxShadow = active ? '0 0 0 1px var(--paje-color-primary, #3b82f6)' : 'none';
      const thumb = btn.querySelector(`[data-grad-thumb="${t}"]`);
      if (thumb) thumb.style.background = dockGradient({ ...dc, gradType: t, opacity: 1 });
    }
    const angleRow = this.querySelector('[data-angle-row]');
    if (angleRow) {
      const isRadial = curType === 'radial';
      angleRow.style.opacity = isRadial ? '0.45' : '1';
      const angInput = angleRow.querySelector('input');
      if (angInput) angInput.disabled = isRadial;
    }

    for (const k of ['c1', 'c2', 'c3']) {
      const dot = this.querySelector(`[data-swatch-dot="${k}"]`);
      const hex = this.querySelector(`[data-swatch-hex="${k}"]`);
      const cb = this.querySelector(`[data-opt="${k}"]`);
      const val = dc[k] || '';
      if (dot) dot.style.background = val || 'transparent';
      if (hex) hex.textContent = val || 'off';
      if (cb) cb.checked = !!val;
    }
    const saveBtn = this.querySelector('[data-dc-save-preset]');
    if (saveBtn) saveBtn.textContent = this.activePresetIdx >= 0 ? 'Salvar alterações' : '+ Salvar estilo';

    // Galeria de animações de hover do Dock + escala
    const curAnim = desktopState.get('dockMagnify') ? (desktopState.get('dockAnim') || 'wave') : 'none';
    for (const btn of this.querySelectorAll('[data-dock-anim-btn]')) {
      const active = btn.dataset.dockAnimBtn === curAnim;
      btn.setAttribute('aria-pressed', String(active));
      btn.style.borderColor = active ? 'var(--paje-color-primary, #3b82f6)' : 'var(--paje-color-border, rgba(255,255,255,.16))';
      btn.style.boxShadow = active ? '0 0 0 1px var(--paje-color-primary, #3b82f6)' : 'none';
    }
    const animScaleVal = Math.min(1.65, Math.max(1.05, Number(desktopState.get('dockAnimScale')) || 1.32));
    const animScaleInput = this.querySelector('[data-anim-scale]');
    const animScaleOut = this.querySelector('[data-anim-scale-value]');
    const animScaleRow = this.querySelector('[data-anim-scale-row]');
    if (animScaleInput) { animScaleInput.value = String(Math.round(animScaleVal * 100)); animScaleInput.disabled = curAnim === 'none'; }
    if (animScaleOut) animScaleOut.textContent = `${animScaleVal.toFixed(2)}×`;
    if (animScaleRow) animScaleRow.style.opacity = curAnim === 'none' ? '0.45' : '1';

    this.renderStyleGrid();
    this.syncPreview();
  }

  async drawPins() {
    this.syncPreview();
    const host = this.querySelector('[data-pins]');
    const sel = this.querySelector('[data-add-pin-select]');
    if (!host) return;
    const pins = [...desktopState.get('dockPinned')];
    host.replaceChildren();
    const btn = (text, title, fn, disabled = false) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; b.disabled = disabled; return b;
    };
    for (const [i, id] of pins.entries()) {
      const app = appById(id) || nativeById(id);
      const row = document.createElement('div');
      row.className = 'dock-settings-pin';
      const icon = app?.logo || (ICONS[id] && '/app/paje/icons/system/apps/' + ICONS[id]);
      if (icon) { const img = document.createElement('img'); img.src = icon; img.alt = ''; row.append(img); }
      const label = document.createElement('span');
      label.textContent = app?.name || NAMES[id] || id;
      row.append(label);
      const move = delta => { const next = [...pins]; [next[i], next[i + delta]] = [next[i + delta], next[i]]; desktopState.set('dockPinned', next); };
      row.append(btn('↑', 'Mover para cima', () => move(-1), i === 0), btn('↓', 'Mover para baixo', () => move(1), i === pins.length - 1), btn('×', 'Desafixar', () => desktopState.set('dockPinned', pins.filter(p => p !== id))));
      host.append(row);
    }

    if (sel) {
      const candidates = new Map();
      const put = (id, name, icon = '', sub = '') => {
        const prev = candidates.get(id);
        candidates.set(id, {
          name: name || prev?.name || id,
          icon: icon || prev?.icon || (ICONS[id] ? '/app/paje/icons/system/apps/' + ICONS[id] : ''),
          sub: sub || prev?.sub || ''
        });
      };
      for (const id of DEFAULT_PINS) put(id, NAMES[id] || id, ICONS[id] ? '/app/paje/icons/system/apps/' + ICONS[id] : '', 'Sistema');
      try {
        for (const a of [...(APPS || []), ...(NATIVE || [])]) {
          if (a?.id) put(a.id, a.name || a.id, a.logo || '', a.category || '');
        }
      } catch {}
      try {
        const r = await fetch('/api/loja/apps', { cache: 'no-store' });
        if (r.ok) {
          const d = await r.json();
          for (const a of (d.apps || [])) {
            if (a.copia_instalada && a.id) {
              const ico = a.icone ? (a.icone.startsWith('/') || a.icone.startsWith('http') ? a.icone : `/api/loja/apps/${encodeURIComponent(a.id)}/icone`) : '';
              put(a.id, a.nome || a.id, ico, a.categoria || 'Instalado');
            }
          }
        }
      } catch {}
      sel.innerHTML = '';
      let added = 0;
      const seenNames = new Set();
      for (const [id, info] of [...candidates.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name))) {
        if (pins.includes(id)) continue;
        const norm = info.name.toLowerCase().trim();
        if (seenNames.has(norm)) continue;
        seenNames.add(norm);
        const opt = new Option(info.name, id);
        if (info.icon) opt.dataset.icon = info.icon;
        if (info.sub) opt.dataset.sub = info.sub;
        sel.add(opt);
        added += 1;
      }
      if (!added) sel.add(new Option('Todos os apps já estão fixados', ''));
    }
  }
}

customElements.define('paje-dock-settings', PajeDockSettings);
