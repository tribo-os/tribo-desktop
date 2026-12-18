const I18N = {
  pt: {
    legend: 'Tela e Monitores',
    svgHint: 'Clique em uma tela para selecioná-la ou arraste para organizar a posição dos monitores.',
    svgSingleHint: 'Monitor ativo detectado. Conecte um segundo monitor para organizar múltiplas telas.',
    primaryBadge: 'Principal',
    display: 'Monitor selecionado',
    primary: 'Monitor principal',
    layout: 'Disposição rápida',
    layouts: {
      right: 'Estender à direita',
      left: 'Estender à esquerda',
      above: 'Estender acima',
      below: 'Estender abaixo',
      mirror: 'Espelhar telas',
      custom: 'Posição personalizada (SVG)'
    },
    resolution: 'Resolução',
    orientation: 'Orientação',
    refreshRate: 'Taxa de atualização',
    rotations: ['Normal (Paisagem)', 'Esquerda · 90° (Retrato)', 'Direita · 90° (Retrato)', 'Invertida · 180°'],
    driverDefault: 'Padrão do driver',
    detect: '↻ Detectar telas',
    apply: 'Aplicar',
    keep: 'Manter alteração',
    confirmNote: 'Confirme em até 20 segundos ou a resolução anterior será restaurada.',
    rotDriverNote: 'A rotação depende do driver deste monitor.',
    waiting: 'Aguardando detecção de monitor…',
    marginsTitle: 'Ajuste de bordas (Overscan / TV)',
    marginsDesc: 'Use apenas se a imagem estiver cortada nas extremidades de uma TV ou projetor.',
    marginsH: 'Bordas esquerda e direita',
    marginsV: 'Bordas superior e inferior',
    marginsReset: 'Restaurar bordas (0 px)',
    fwCurrent: 'Resolução atual',
    fwBoot: 'Modo de vídeo no boot UEFI',
    fwMax: 'Resolução máxima ao iniciar',
    fwAuto: 'Automático (melhor resolução)',
    fwSave: 'Salvar para o próximo boot',
    fwKms: 'Ativar driver de vídeo (KMS) agora',
    fwDesc: 'O modo básico UEFI (SCFB) depende do firmware GOP. Ative o driver KMS para trocar resoluções (incluindo 4K) e usar múltiplos monitores em tempo real.',
    fwSaved: 'Salvo. Reinicie para aplicar.',
    fwPending: 'Reinicialização pendente',
    fwMismatch: 'O firmware selecionou outra resolução. Confira as opções de vídeo no UEFI.'
  },
  en: {
    legend: 'Display & Monitors',
    svgHint: 'Click a display to select it or drag to arrange multi-monitor positions.',
    svgSingleHint: 'Active display detected. Connect a second display to arrange multiple screens.',
    primaryBadge: 'Primary',
    display: 'Selected display',
    primary: 'Primary display',
    layout: 'Quick layout',
    layouts: {
      right: 'Extend right',
      left: 'Extend left',
      above: 'Extend above',
      below: 'Extend below',
      mirror: 'Mirror displays',
      custom: 'Custom position (SVG)'
    },
    resolution: 'Resolution',
    orientation: 'Orientation',
    refreshRate: 'Refresh rate',
    rotations: ['Normal (Landscape)', 'Left · 90° (Portrait)', 'Right · 90° (Portrait)', 'Inverted · 180°'],
    driverDefault: 'Driver default',
    detect: 'Refresh displays',
    apply: 'Apply & test',
    keep: 'Keep changes',
    confirmNote: 'Confirm within 20 seconds or previous settings will be restored.',
    rotDriverNote: 'Rotation depends on the display driver.',
    waiting: 'Waiting for display…',
    marginsTitle: 'Screen edge adjustment (Overscan / TV)',
    marginsDesc: 'Use only if image edges are cut off on a TV or projector.',
    marginsH: 'Left & right edges',
    marginsV: 'Top & bottom edges',
    marginsReset: 'Reset edges (0 px)',
    fwCurrent: 'Current resolution',
    fwBoot: 'UEFI startup mode',
    fwMax: 'Maximum resolution at startup',
    fwAuto: 'Automatic (best resolution)',
    fwSave: 'Save for next boot',
    fwKms: 'Activate video driver (KMS) now',
    fwDesc: 'Basic UEFI mode (SCFB) depends on GOP firmware. Activate the KMS driver for instant resolution switching (including 4K) and multi-monitor support.',
    fwSaved: 'Saved. Restart to apply.',
    fwPending: 'Pending restart',
    fwMismatch: 'The firmware selected a different resolution. Check UEFI display settings.'
  },
  es: {
    legend: 'Pantalla y Monitores',
    svgHint: 'Haz clic en una pantalla para seleccionarla o arrastra para organizar la posición.',
    svgSingleHint: 'Pantalla activa detectada. Conecta un segundo monitor para organizar varias pantallas.',
    primaryBadge: 'Principal',
    display: 'Monitor seleccionado',
    primary: 'Monitor principal',
    layout: 'Disposición rápida',
    layouts: {
      right: 'Extender a la derecha',
      left: 'Extender a la izquierda',
      above: 'Extender arriba',
      below: 'Extender abajo',
      mirror: 'Duplicar pantallas',
      custom: 'Posición personalizada (SVG)'
    },
    resolution: 'Resolución',
    orientation: 'Orientación',
    refreshRate: 'Frecuencia',
    rotations: ['Normal (Horizontal)', 'Izquierda · 90° (Vertical)', 'Derecha · 90° (Vertical)', 'Invertida · 180°'],
    driverDefault: 'Predeterminada',
    detect: 'Actualizar monitores',
    apply: 'Aplicar y probar',
    keep: 'Confirmar cambios',
    confirmNote: 'Confirma en 20 segundos o se restaurará la configuración anterior.',
    rotDriverNote: 'La rotación depende del controlador.',
    waiting: 'Esperando monitor…',
    marginsTitle: 'Ajuste de bordes (Overscan / TV)',
    marginsDesc: 'Úsalo solo si los bordes se recortan en un televisor o proyector.',
    marginsH: 'Bordes izquierdo y derecho',
    marginsV: 'Bordes superior e inferior',
    marginsReset: 'Restablecer bordes (0 px)',
    fwCurrent: 'Resolución actual',
    fwBoot: 'Modo de inicio UEFI',
    fwMax: 'Resolución máxima al iniciar',
    fwAuto: 'Automático (mejor resolución)',
    fwSave: 'Guardar para el próximo inicio',
    fwKms: 'Activar controlador de vídeo (KMS) ahora',
    fwDesc: 'El modo básico UEFI (SCFB) depende del firmware GOP. Activa el controlador KMS para cambiar resoluciones al instante.',
    fwSaved: 'Guardado. Reinicia para aplicar.',
    fwPending: 'Reinicio pendiente',
    fwMismatch: 'El firmware eligió otra resolución. Revisa la configuración UEFI.'
  }
};

const SVG_NS = 'http://www.w3.org/2000/svg';

class TriboMonitor extends HTMLElement {
  connectedCallback() {
    this.lang = (document.documentElement.lang || 'pt').slice(0, 2);
    this.t = I18N[this.lang] || I18N.pt;
    this.screens = [];
    this.draftPos = {};
    this.selectedOutput = '';
    this.dragState = null;
    this.scale = 0.08;

    this.innerHTML = `
      <style>
        tribo-monitor { display: block; width: 100%; max-width: 820px; }
        tribo-monitor [hidden] { display: none !important; }
        tribo-monitor .tm-shell { display: grid; gap: 1rem; }
        tribo-monitor .tm-stage-card {
          background: var(--paje-color-surface-alt, #181c24);
          border: 1px solid var(--paje-color-border, rgba(255,255,255,.12));
          border-radius: var(--paje-radius-lg, 14px);
          padding: 1rem;
          display: grid;
          gap: .75rem;
        }
        tribo-monitor .tm-stage-head {
          display: flex; align-items: center; justify-content: space-between; gap: .75rem; flex-wrap: wrap;
        }
        tribo-monitor .tm-stage-head small {
          color: var(--paje-color-text-muted, #9aa4b2); font-size: .82rem;
        }
        tribo-monitor .tm-svg-wrap {
          width: 100%;
          height: 230px;
          border-radius: var(--paje-radius-md, 10px);
          background:
            radial-gradient(circle at 50% 0%, rgba(56,189,248,.08), transparent 65%),
            linear-gradient(to right, rgba(255,255,255,.03) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,.03) 1px, transparent 1px),
            var(--paje-color-bg, #0d1117);
          background-size: 100% 100%, 24px 24px, 24px 24px, 100% 100%;
          border: 1px solid var(--paje-color-border, rgba(255,255,255,.1));
          overflow: hidden;
          touch-action: none;
          user-select: none;
        }
        tribo-monitor svg.tm-svg { width: 100%; height: 100%; display: block; }
        tribo-monitor .tm-screen { cursor: pointer; transition: filter .15s ease; }
        tribo-monitor .tm-screen.draggable { cursor: grab; }
        tribo-monitor .tm-screen.dragging { cursor: grabbing; filter: drop-shadow(0 8px 18px rgba(0,0,0,.45)); }
        tribo-monitor .tm-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: .85rem 1rem;
        }
        tribo-monitor .tm-field {
          display: grid;
          gap: .35rem;
          background: transparent;
          border: 0;
          padding: 0;
          margin: 0;
          cursor: default;
        }
        tribo-monitor .tm-field > span {
          font-size: .74rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: .04em;
          color: var(--paje-color-text-muted, #9aa4b2);
          background: transparent;
          border: 0;
          padding: 0;
          user-select: none;
        }
        tribo-monitor .tm-field select {
          width: 100%;
          max-width: 100%;
          min-height: 38px;
          background-color: var(--paje-color-surface, #141923);
          color: var(--paje-color-text, #f0f6fc);
          border: 1px solid var(--paje-color-border, rgba(255,255,255,.16));
          border-radius: var(--paje-radius-md, 10px);
          padding: .48rem 2.2rem .48rem .75rem;
          font-size: .9rem;
        }
        tribo-monitor .tm-field select:disabled {
          opacity: .72;
          background-color: var(--paje-color-surface-alt, #181c24);
          cursor: not-allowed;
        }
        tribo-monitor .tm-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: .75rem;
          flex-wrap: wrap;
          padding-top: .5rem;
          border-top: 1px solid var(--paje-color-border, rgba(255,255,255,.1));
        }
        tribo-monitor .tm-btn-group {
          display: flex;
          align-items: center;
          gap: .6rem;
          flex-wrap: wrap;
        }
        tribo-monitor .tm-status {
          display: block;
          font-size: .82rem;
          color: var(--paje-color-text-muted, #9aa4b2);
          min-height: 1.2em;
        }
        tribo-monitor .tm-details {
          border: 1px solid var(--paje-color-border, rgba(255,255,255,.1));
          border-radius: var(--paje-radius-md, 10px);
          padding: .75rem 1rem;
          background: var(--paje-color-surface-alt, rgba(255,255,255,.02));
        }
        tribo-monitor .tm-details summary {
          cursor: pointer;
          font-weight: 600;
          font-size: .88rem;
          color: var(--paje-color-text);
        }
        tribo-monitor .tm-margins-body {
          display: grid;
          gap: .75rem;
          margin-top: .8rem;
        }
        tribo-monitor .tm-slider-row {
          display: grid;
          grid-template-columns: 150px 1fr 56px;
          align-items: center;
          gap: .75rem;
          font-size: .84rem;
        }
        tribo-monitor .tm-firmware {
          display: grid;
          gap: .85rem;
          padding: 1rem;
          border-radius: var(--paje-radius-md, 10px);
          border: 1px solid var(--paje-color-border);
          background: var(--paje-color-surface-alt);
        }
        tribo-monitor .tm-efi-options {
          display: grid;
          gap: .45rem;
          grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
        }
        tribo-monitor .tm-confirm-backdrop {
          position: fixed; inset: 0; z-index: 9999;
          background: rgba(5, 8, 15, .74); backdrop-filter: blur(6px);
          display: flex; align-items: center; justify-content: center; padding: 1rem;
        }
        tribo-monitor .tm-confirm-modal {
          width: min(460px, 100%);
          background: var(--paje-color-surface, #141923);
          border: 1px solid var(--paje-color-border, rgba(255,255,255,.16));
          border-radius: var(--paje-radius-lg, 14px);
          padding: 1.35rem;
          box-shadow: 0 24px 64px rgba(0, 0, 0, .6);
          display: grid; gap: .85rem;
        }
        tribo-monitor .tm-confirm-modal h3 { margin: 0; font-size: 1.05rem; }
        tribo-monitor .tm-confirm-modal p { margin: 0; font-size: .88rem; color: var(--paje-color-text-muted, #94a3b8); line-height: 1.45; }
        tribo-monitor .tm-confirm-countdown {
          font-variant-numeric: tabular-nums; font-weight: 700;
          color: var(--paje-color-primary, #3b82f6); font-size: .92rem;
        }
        tribo-monitor .tm-confirm-actions {
          display: flex; justify-content: flex-end; gap: .6rem; flex-wrap: wrap; margin-top: .25rem;
        }
        @media (max-width: 640px) {
          tribo-monitor .tm-grid { grid-template-columns: 1fr; }
          tribo-monitor .tm-slider-row { grid-template-columns: 1fr 52px; }
          tribo-monitor .tm-slider-row span { grid-column: 1 / -1; }
          tribo-monitor .tm-svg-wrap { height: 190px; }
        }
      </style>
      <div class="tm-shell">
        <section class="tm-stage-card">
          <div class="tm-stage-head">
            <div>
              <strong data-title>${this.t.legend}</strong>
              <small data-svg-hint style="display:block;margin-top:2px;">${this.t.svgSingleHint}</small>
            </div>
            <button type="button" class="paje-btn paje-btn-ghost" data-detect style="font-size:.82rem;">${this.t.detect}</button>
          </div>
          <div class="tm-svg-wrap">
            <svg class="tm-svg" viewBox="0 0 640 230" role="img" aria-label="${this.t.legend}"></svg>
          </div>
        </section>

        <div class="tm-grid" data-multi-grid hidden>
          <label class="tm-field">
            <span>${this.t.display}</span>
            <select name="saida"></select>
          </label>
          <label class="tm-field">
            <span>${this.t.primary}</span>
            <select name="principal"></select>
          </label>
          <label class="tm-field" style="grid-column: 1 / -1">
            <span>${this.t.layout}</span>
            <select name="layout"></select>
          </label>
        </div>

        <div class="tm-grid" data-mode-grid>
          <label class="tm-field">
            <span>${this.t.resolution}</span>
            <select name="modo"></select>
          </label>
          <label class="tm-field">
            <span>${this.t.refreshRate}</span>
            <select name="hz"></select>
          </label>
          <label class="tm-field" style="grid-column: 1 / -1">
            <span>${this.t.orientation}</span>
            <select name="orientacao"></select>
          </label>
        </div>

        <section class="tm-firmware" data-firmware hidden>
          <p style="margin:0;font-size:.86rem;color:var(--paje-color-text-muted)" data-fw-desc>Driver de vídeo acelerado (KMS/NVIDIA) não está ativo. Informe a senha de administrador para ativar e liberar todas as resoluções em tempo real.</p>
          <div style="display:flex;gap:.5rem;align-items:center;flex-wrap:wrap">
            <input type="password" class="paje-input" data-kms-pass placeholder="Senha de administrador" autocomplete="current-password" style="flex:1;min-width:190px">
            <button type="button" class="paje-btn paje-btn-primary" data-activate-kms>${this.t.fwKms}</button>
          </div>
        </section>

        <details class="tm-details" data-margins hidden>
          <summary>${this.t.marginsTitle}</summary>
          <div class="tm-margins-body">
            <p style="margin:0;font-size:.82rem;color:var(--paje-color-text-muted)">${this.t.marginsDesc}</p>
            <label class="tm-slider-row">
              <span>${this.t.marginsH}</span>
              <input type="range" name="margem_h" min="0" max="100" step="1" value="0">
              <strong data-val-h style="text-align:end;font-variant-numeric:tabular-nums">0 px</strong>
            </label>
            <label class="tm-slider-row">
              <span>${this.t.marginsV}</span>
              <input type="range" name="margem_v" min="0" max="100" step="1" value="0">
              <strong data-val-v style="text-align:end;font-variant-numeric:tabular-nums">0 px</strong>
            </label>
            <div>
              <button type="button" class="paje-btn paje-btn-ghost" data-reset-margins>${this.t.marginsReset}</button>
            </div>
          </div>
        </details>

        <div class="tm-actions">
          <div class="tm-btn-group">
            <button type="button" class="paje-btn paje-btn-primary" data-test>${this.t.apply}</button>
            <button type="button" class="paje-btn paje-btn-primary" data-keep hidden>${this.t.keep}</button>
          </div>
          <output class="tm-status" role="status"></output>
        </div>
      </div>

      <div class="tm-confirm-backdrop" data-confirm-modal hidden role="dialog" aria-modal="true" aria-labelledby="tm-confirm-title">
        <div class="tm-confirm-modal">
          <h3 id="tm-confirm-title">Manter esta configuração de tela?</h3>
          <p>Clique no botão <strong>Manter alteração</strong> com o mouse ou toque para confirmar. A tecla <strong>Enter</strong> não confirma esta ação por segurança.</p>
          <div class="tm-confirm-countdown" data-confirm-countdown>Revertendo automaticamente em 20s…</div>
          <div class="tm-confirm-actions">
            <button type="button" class="paje-btn" data-revert-now>Reverter agora</button>
            <button type="button" class="paje-btn paje-btn-primary" data-confirm-click tabindex="-1">${this.t.keep}</button>
          </div>
        </div>
      </div>
    `;

    this.svg = this.querySelector('svg.tm-svg');
    this.svgHint = this.querySelector('[data-svg-hint]');
    this.multiGrid = this.querySelector('[data-multi-grid]');
    this.modeGrid = this.querySelector('[data-mode-grid]');
    this.output = this.querySelector('[name=saida]');
    this.primary = this.querySelector('[name=principal]');
    this.layout = this.querySelector('[name=layout]');
    this.mode = this.querySelector('[name=modo]');
    this.orientation = this.querySelector('[name=orientacao]');
    this.rate = this.querySelector('[name=hz]');
    this.firmware = this.querySelector('[data-firmware]');
    this.optionsBox = this.querySelector('.tm-efi-options');
    this.margins = this.querySelector('[data-margins]');
    this.horizontal = this.querySelector('[name=margem_h]');
    this.vertical = this.querySelector('[name=margem_v]');
    this.detectBtn = this.querySelector('[data-detect]');
    this.test = this.querySelector('[data-test]');
    this.keep = this.querySelector('[data-keep]');
    this.note = this.querySelector('output');
    this.confirmModal = this.querySelector('[data-confirm-modal]');
    this.confirmCountdownEl = this.querySelector('[data-confirm-countdown]');
    this.revertNowBtn = this.querySelector('[data-revert-now]');
    this.confirmClickBtn = this.querySelector('[data-confirm-click]');
    this.confirmDeadline = 0;
    this.countdownTimer = null;

    for (const [k, label] of Object.entries(this.t.layouts)) {
      this.layout.add(new Option(label, k));
    }

    this.output.onchange = () => {
      this.selectedOutput = this.output.value;
      this.showScreen();
    };
    this.primary.onchange = () => this.renderSvg();
    this.layout.onchange = () => {
      this.applyQuickLayoutToDraft(this.layout.value);
      this.renderSvg();
    };
    this.mode.onchange = () => {
      this.rates();
      this.renderSvg();
    };
    this.orientation.onchange = () => this.renderSvg();

    this.horizontal.oninput = () => {
      this.querySelector('[data-val-h]').textContent = `${this.horizontal.value} px`;
    };
    this.vertical.oninput = () => {
      this.querySelector('[data-val-v]').textContent = `${this.vertical.value} px`;
    };
    this.querySelector('[data-reset-margins]').onclick = () => {
      this.horizontal.value = 0;
      this.vertical.value = 0;
      this.horizontal.oninput();
      this.vertical.oninput();
    };

    this.detectBtn.onclick = () => this.change('detectar', {});
    this.test.onclick = () => {
      const payload = {
        saida: this.output.value,
        principal: this.primary.value,
        layout: this.layout.value,
        modo: this.mode.value,
        orientacao: this.orientation.value,
        hz: this.rate.value
      };
      if (this.screens.length > 1 && this.layout.value === 'custom') {
        payload.posicoes = JSON.stringify(this.draftPos);
      }
      if (this.state && this.state.limites) {
        payload.monitor = this.state.id;
        payload.margem_h = this.horizontal.value;
        payload.margem_v = this.vertical.value;
      }
      this.change('testar', payload);
    };
    const blockKeyboardConfirm = (evt) => {
      if (evt.key === 'Enter' || evt.key === ' ') {
        evt.preventDefault();
        evt.stopPropagation();
      }
    };
    this.keep.setAttribute('tabindex', '-1');
    this.keep.addEventListener('keydown', blockKeyboardConfirm);
    this.confirmClickBtn.addEventListener('keydown', blockKeyboardConfirm);

    const handlePointerConfirm = (evt) => {
      // Só confirma por clique real (mouse/toque), nunca por Enter/teclado acidental
      if (evt.detail === 0) {
        evt.preventDefault();
        return;
      }
      if (!this.token) return;
      this.closeConfirmModal();
      this.change('confirmar', { teste: this.token });
    };
    this.keep.onclick = handlePointerConfirm;
    this.confirmClickBtn.onclick = handlePointerConfirm;
    this.revertNowBtn.onclick = () => {
      const tok = this.token || '';
      this.closeConfirmModal();
      this.change('reverter', tok ? { teste: tok } : {});
    };

    this.bindFirmwareButtons();
    this.bindSvgPointerEvents();
    this.test.disabled = true;
  }

  openConfirmModal() {
    if (!this.confirmModal) return;
    if (this.confirmModal.hidden) {
      this.confirmDeadline = Date.now() + 20000;
      this.confirmModal.hidden = false;
      // Foca em "Reverter agora" por segurança: se o usuário apertar Enter no escuro, reverte!
      setTimeout(() => this.revertNowBtn?.focus(), 20);
    }
    clearInterval(this.countdownTimer);
    const tick = () => {
      const left = Math.max(0, Math.ceil((this.confirmDeadline - Date.now()) / 1000));
      if (this.confirmCountdownEl) {
        this.confirmCountdownEl.textContent = left > 0
          ? `Revertendo automaticamente em ${left}s…`
          : 'Restaurando configuração anterior…';
      }
      if (left <= 0) clearInterval(this.countdownTimer);
    };
    tick();
    this.countdownTimer = setInterval(tick, 500);
  }

  closeConfirmModal() {
    clearInterval(this.countdownTimer);
    this.countdownTimer = null;
    if (this.confirmModal) this.confirmModal.hidden = true;
  }

  disconnectedCallback() {
    clearTimeout(this.timer);
    clearInterval(this.countdownTimer);
  }

  bindFirmwareButtons() {
    const kmsBtn = this.querySelector('[data-activate-kms]');
    const kmsPass = this.querySelector('[data-kms-pass]');
    if (!kmsBtn) return;
    kmsBtn.onclick = async () => {
      const senha = (kmsPass?.value || '').trim();
      if (!senha) {
        this.note.textContent = 'Digite a senha de administrador para instalar/ativar o driver de vídeo.';
        kmsPass?.focus();
        return;
      }
      kmsBtn.disabled = true;
      try {
        const res = await fetch('/api/paje/tela/ativar-driver', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ senha })
        });
        if (!res.ok) throw Error((await res.json()).detail);
        const out = await res.json();
        if (kmsPass) kmsPass.value = '';
        this.note.textContent = out.recarregando
          ? 'Testando driver de vídeo (KMS)… Se não confirmar, voltará automaticamente.'
          : 'Driver de vídeo atualizado.';
      } catch (err) {
        this.note.textContent = err.message;
      } finally {
        kmsBtn.disabled = false;
      }
    };
  }

  renderLimits(fw) {
    this.limit = fw.selecionado;
    this.optionsBox.replaceChildren();
    for (const mode of [...fw.limites, 'auto']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.mode = mode;
      btn.textContent = mode === 'auto' ? this.t.fwAuto : mode.replace('x', ' × ');
      if (mode === 'auto') btn.style.gridColumn = '1 / -1';
      btn.onclick = () => {
        this.limit = mode;
        this.note.textContent = btn.textContent;
        this.highlightLimit();
      };
      this.optionsBox.append(btn);
    }
    this.highlightLimit();
  }

  highlightLimit() {
    for (const btn of this.optionsBox.children) {
      const selected = btn.dataset.mode === this.limit;
      btn.setAttribute('aria-pressed', String(selected));
      btn.className = 'paje-btn ' + (selected ? 'paje-btn-primary' : 'paje-btn-secondary');
    }
  }

  showBoot({ modo_boot, limite_boot, selecionado }) {
    const row = this.querySelector('[data-fw-boot]');
    row.hidden = !modo_boot;
    row.querySelector('strong').textContent = modo_boot?.replace('x', ' × ') || '';
    const note = this.querySelector('[data-fw-note]');
    note.textContent = !modo_boot || selecionado === 'auto' ? ''
      : limite_boot !== selecionado ? this.t.fwPending
      : modo_boot !== selecionado ? this.t.fwMismatch : '';
    note.hidden = !note.textContent;
  }

  getScreenDims(scr) {
    const modo = scr.saida === this.output.value && this.mode.value ? this.mode.value : (scr.atual || scr.geometria || '1920x1080');
    const rot = scr.saida === this.output.value && this.orientation.value ? this.orientation.value : (scr.orientacao || 'normal');
    let [w, h] = modo.split('x').map(Number);
    if (!w || !h) { w = 1920; h = 1080; }
    if (rot === 'left' || rot === 'right') return { w: h, h: w, modo, rot };
    return { w, h, modo, rot };
  }

  applyQuickLayoutToDraft(layout) {
    if (this.screens.length < 2 || layout === 'custom') return;
    const prim = this.primary.value || this.screens[0].saida;
    const ordered = [...this.screens].sort((a, b) => (a.saida === prim ? -1 : b.saida === prim ? 1 : 0));
    if (layout === 'left' || layout === 'above') ordered.reverse();
    let x = 0, y = 0;
    for (const scr of ordered) {
      const { w, h } = this.getScreenDims(scr);
      if (layout === 'mirror') {
        this.draftPos[scr.saida] = [0, 0];
      } else {
        this.draftPos[scr.saida] = [x, y];
        if (layout === 'right' || layout === 'left') x += w;
        if (layout === 'below' || layout === 'above') y += h;
      }
    }
  }

  normalizeDraftPos() {
    const entries = Object.entries(this.draftPos);
    if (!entries.length) return;
    const minX = Math.min(...entries.map(([, p]) => p[0]));
    const minY = Math.min(...entries.map(([, p]) => p[1]));
    for (const [k, p] of entries) {
      this.draftPos[k] = [Math.round(p[0] - minX), Math.round(p[1] - minY)];
    }
  }

  renderSvg() {
    this.svg.replaceChildren();
    if (!this.screens.length) return;

    const boxes = this.screens.map(scr => {
      const { w, h, modo } = this.getScreenDims(scr);
      const pos = this.draftPos[scr.saida] || [Number(scr.pos?.[0] || 0), Number(scr.pos?.[1] || 0)];
      return { scr, x: pos[0], y: pos[1], w, h, modo };
    });

    const minX = Math.min(...boxes.map(b => b.x));
    const minY = Math.min(...boxes.map(b => b.y));
    const maxX = Math.max(...boxes.map(b => b.x + b.w));
    const maxY = Math.max(...boxes.map(b => b.y + b.h));
    const spanW = Math.max(maxX - minX, 1280);
    const spanH = Math.max(maxY - minY, 720);

    const viewW = 640, viewH = 230, pad = 34;
    this.scale = Math.min((viewW - pad * 2) / spanW, (viewH - pad * 2 - 18) / spanH, 0.085);
    const totalW = spanW * this.scale;
    const totalH = spanH * this.scale;
    const offsetX = (viewW - totalW) / 2 - minX * this.scale;
    const offsetY = (viewH - totalH - 12) / 2 - minY * this.scale;
    this.svgOrigin = { offsetX, offsetY };

    const prim = this.primary.value || this.screens[0].saida;
    const multi = this.screens.length > 1;

    for (const b of boxes) {
      const sx = offsetX + b.x * this.scale;
      const sy = offsetY + b.y * this.scale;
      const sw = Math.max(b.w * this.scale, 86);
      const sh = Math.max(b.h * this.scale, 56);
      const isSel = b.scr.saida === this.output.value;
      const isPrim = b.scr.saida === prim;

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', `tm-screen${multi ? ' draggable' : ''}${this.dragState?.saida === b.scr.saida ? ' dragging' : ''}`);
      g.dataset.saida = b.scr.saida;

      // Pedestal / base do monitor
      const neck = document.createElementNS(SVG_NS, 'rect');
      neck.setAttribute('x', sx + sw / 2 - 8);
      neck.setAttribute('y', sy + sh);
      neck.setAttribute('width', 16);
      neck.setAttribute('height', 10);
      neck.setAttribute('fill', isSel ? '#38bdf8' : '#475569');
      neck.setAttribute('opacity', '0.55');
      g.append(neck);

      const base = document.createElementNS(SVG_NS, 'rect');
      base.setAttribute('x', sx + sw / 2 - 24);
      base.setAttribute('y', sy + sh + 9);
      base.setAttribute('width', 48);
      base.setAttribute('height', 4);
      base.setAttribute('rx', 2);
      base.setAttribute('fill', isSel ? '#38bdf8' : '#475569');
      base.setAttribute('opacity', '0.7');
      g.append(base);

      // Moldura da tela
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', sx);
      rect.setAttribute('y', sy);
      rect.setAttribute('width', sw);
      rect.setAttribute('height', sh);
      rect.setAttribute('rx', 8);
      rect.setAttribute('fill', isSel ? 'rgba(14, 165, 233, 0.22)' : 'rgba(30, 41, 59, 0.85)');
      rect.setAttribute('stroke', isSel ? '#38bdf8' : '#64748b');
      rect.setAttribute('stroke-width', isSel ? 2.5 : 1.5);
      g.append(rect);

      // Nome da saída
      const title = document.createElementNS(SVG_NS, 'text');
      title.setAttribute('x', sx + sw / 2);
      title.setAttribute('y', sy + sh / 2 - 6);
      title.setAttribute('text-anchor', 'middle');
      title.setAttribute('fill', '#f8fafc');
      title.setAttribute('font-size', '13');
      title.setAttribute('font-weight', '700');
      title.textContent = b.scr.saida;
      g.append(title);

      // Resolução
      const sub = document.createElementNS(SVG_NS, 'text');
      sub.setAttribute('x', sx + sw / 2);
      sub.setAttribute('y', sy + sh / 2 + 12);
      sub.setAttribute('text-anchor', 'middle');
      sub.setAttribute('fill', '#cbd5e1');
      sub.setAttribute('font-size', '10.5');
      sub.textContent = b.modo.replace('x', ' × ');
      g.append(sub);

      // Coordenadas (se múltiplas telas)
      if (multi) {
        const coord = document.createElementNS(SVG_NS, 'text');
        coord.setAttribute('x', sx + sw / 2);
        coord.setAttribute('y', sy + sh - 7);
        coord.setAttribute('text-anchor', 'middle');
        coord.setAttribute('fill', '#94a3b8');
        coord.setAttribute('font-size', '9');
        coord.textContent = `${Math.round(b.x)}, ${Math.round(b.y)}`;
        g.append(coord);
      }

      // Badge Principal
      if (isPrim) {
        const badge = document.createElementNS(SVG_NS, 'rect');
        badge.setAttribute('x', sx + 7);
        badge.setAttribute('y', sy + 7);
        badge.setAttribute('width', 62);
        badge.setAttribute('height', 16);
        badge.setAttribute('rx', 8);
        badge.setAttribute('fill', '#0284c7');
        g.append(badge);

        const btxt = document.createElementNS(SVG_NS, 'text');
        btxt.setAttribute('x', sx + 38);
        btxt.setAttribute('y', sy + 18);
        btxt.setAttribute('text-anchor', 'middle');
        btxt.setAttribute('fill', '#ffffff');
        btxt.setAttribute('font-size', '9');
        btxt.setAttribute('font-weight', '700');
        btxt.textContent = '★ ' + this.t.primaryBadge;
        g.append(btxt);
      }

      this.svg.append(g);
    }
  }

  bindSvgPointerEvents() {
    const svgPoint = (evt) => {
      const pt = this.svg.createSVGPoint();
      pt.x = evt.clientX;
      pt.y = evt.clientY;
      return pt.matrixTransform(this.svg.getScreenCTM().inverse());
    };

    this.svg.addEventListener('pointerdown', (evt) => {
      const target = evt.target.closest('.tm-screen');
      if (!target) return;
      const saida = target.dataset.saida;
      if (saida && saida !== this.output.value) {
        this.output.value = saida;
        this.selectedOutput = saida;
        this.showScreen();
      }
      if (this.screens.length < 2) return;
      const p = svgPoint(evt);
      const startPos = this.draftPos[saida] || [0, 0];
      this.dragState = { saida, startX: p.x, startY: p.y, origX: startPos[0], origY: startPos[1], moved: false };
      this.svg.setPointerCapture(evt.pointerId);
      this.renderSvg();
    });

    this.svg.addEventListener('pointermove', (evt) => {
      if (!this.dragState) return;
      const p = svgPoint(evt);
      const dx = (p.x - this.dragState.startX) / this.scale;
      const dy = (p.y - this.dragState.startY) / this.scale;
      if (Math.abs(dx) > 15 || Math.abs(dy) > 15) this.dragState.moved = true;
      let nx = Math.round((this.dragState.origX + dx) / 20) * 20;
      let ny = Math.round((this.dragState.origY + dy) / 20) * 20;

      // Snap inteligente às bordas dos outros monitores
      const curScr = this.screens.find(s => s.saida === this.dragState.saida);
      const curDim = this.getScreenDims(curScr);
      const snapDist = 140;
      for (const other of this.screens) {
        if (other.saida === this.dragState.saida) continue;
        const oPos = this.draftPos[other.saida] || [0, 0];
        const oDim = this.getScreenDims(other);
        if (Math.abs(nx - (oPos[0] + oDim.w)) < snapDist) nx = oPos[0] + oDim.w;
        else if (Math.abs((nx + curDim.w) - oPos[0]) < snapDist) nx = oPos[0] - curDim.w;
        else if (Math.abs(nx - oPos[0]) < snapDist) nx = oPos[0];

        if (Math.abs(ny - (oPos[1] + oDim.h)) < snapDist) ny = oPos[1] + oDim.h;
        else if (Math.abs((ny + curDim.h) - oPos[1]) < snapDist) ny = oPos[1] - curDim.h;
        else if (Math.abs(ny - oPos[1]) < snapDist) ny = oPos[1];
      }

      this.draftPos[this.dragState.saida] = [nx, ny];
      this.layout.value = 'custom';
      this.renderSvg();
    });

    const endDrag = () => {
      if (!this.dragState) return;
      if (this.dragState.moved) this.normalizeDraftPos();
      this.dragState = null;
      this.renderSvg();
    };
    this.svg.addEventListener('pointerup', endDrag);
    this.svg.addEventListener('pointercancel', endDrag);
  }

  rates() {
    const freqs = this.state?.frequencias?.[this.mode.value] || [];
    this.rate.replaceChildren(...freqs.map(h => new Option(Number(h) ? `${h} Hz` : this.t.driverDefault, h)));
    this.rate.disabled = this.rate.options.length <= 1;
    if (this.mode.value === this.state.atual && this.state.hz) this.rate.value = this.state.hz;
  }

  async refresh() {
    clearTimeout(this.timer);
    try {
      const res = await fetch('/api/paje/tela', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw Error(data.detail);
      this.screens = data.telas || (data.saida ? [data] : []);
      this.keep.hidden = !data.teste;
      this.multiGrid.hidden = this.screens.length < 2;
      this.svgHint.textContent = this.screens.length > 1 ? this.t.svgHint : this.t.svgSingleHint;

      if (!this.screens.length) {
        this.modeGrid.hidden = this.firmware.hidden = this.margins.hidden = true;
        this.test.disabled = true;
        this.note.textContent = this.t.waiting;
        if (this.isConnected) this.timer = setTimeout(() => this.refresh(), 3000);
        return;
      }

      this.draftPos = {};
      for (const s of this.screens) {
        this.draftPos[s.saida] = [Number(s.pos?.[0] || 0), Number(s.pos?.[1] || 0)];
      }

      const prevSel = this.selectedOutput || this.output.value;
      for (const sel of [this.output, this.primary]) {
        sel.replaceChildren(...this.screens.map(p => new Option(p.saida, p.saida)));
        sel.value = data.saida || this.screens[0].saida;
      }
      if (this.screens.some(p => p.saida === prevSel)) this.output.value = prevSel;
      const primScreen = this.screens.find(p => p.principal) || this.screens[0];
      this.primary.value = primScreen.saida;

      if (this.screens.length > 1) {
        const xs = this.screens.map(p => Number(p.pos?.[0] || 0));
        const ys = this.screens.map(p => Number(p.pos?.[1] || 0));
        if (xs.every(v => v === 0) && ys.every(v => v === 0)) this.layout.value = 'mirror';
        else if (ys.every(v => v === 0)) this.layout.value = 'right';
        else if (xs.every(v => v === 0)) this.layout.value = 'below';
        else this.layout.value = 'custom';
      }

      this.token = data.teste;
      this.vmGuest = data.vm_guest || '';
      const kmsBtn = this.querySelector('[data-activate-kms]');
      if (kmsBtn) kmsBtn.hidden = !!this.vmGuest;
      this.showScreen();
      if (data.teste) {
        this.openConfirmModal();
        if (this.isConnected) this.timer = setTimeout(() => this.refresh(), 1000);
      } else {
        this.closeConfirmModal();
      }
    } catch (err) {
      this.note.textContent = err.message;
      this.test.disabled = true;
      this.keep.hidden = true;
    }
  }

  showScreen() {
    const found = this.screens.find(p => p.saida === this.output.value) || this.screens[0];
    if (!found) return;
    const data = { ...found, teste: this.token };
    this.state = data;
    this.margins.hidden = !data.limites;
    // Nunca esconder os controles de resolução nem mostrar "Salvar para o próximo boot".
    // Em hardware real sem KMS (scfb), exibe apenas o botão para ativar o driver KMS agora.
    this.firmware.hidden = !data.firmware || !!this.vmGuest;
    this.modeGrid.hidden = false;
    this.test.hidden = false;

    if (data.limites) {
      for (const [axis, input] of [['h', this.horizontal], ['v', this.vertical]]) {
        input.max = data.limites[axis];
        input.value = data.margens[axis];
        input.disabled = !!data.teste;
        input.oninput();
      }
      this.querySelector('[data-reset-margins]').disabled = !!data.teste;
    }

    const modos = data.modos || [];
    const orientacoes = data.orientacoes || ['normal'];
    this.mode.replaceChildren(...modos.map(m => new Option(m.replace('x', ' × '), m)));
    this.mode.value = data.atual;
    this.orientation.replaceChildren(...orientacoes.map(o => {
      const idx = ['normal', 'left', 'right', 'inverted'].indexOf(o);
      return new Option(this.t.rotations[idx >= 0 ? idx : 0], o);
    }));
    this.orientation.value = data.orientacao || 'normal';
    this.rates();

    this.mode.disabled = modos.length <= 1;
    this.orientation.disabled = orientacoes.length <= 1;
    this.rate.disabled = this.rate.options.length <= 1;
    this.test.disabled = !!data.teste || (!data.limites && this.screens.length === 1 && this.mode.disabled && this.orientation.disabled && this.rate.disabled);
    this.keep.hidden = !data.teste;

    this.note.textContent = data.teste ? this.t.confirmNote : '';

    this.renderSvg();
  }

  async change(action, params) {
    this.test.disabled = this.keep.disabled = true;
    try {
      const res = await fetch('/api/paje/tela/' + action + '?' + new URLSearchParams(params), { method: 'POST' });
      if (!res.ok) throw Error((await res.json()).detail);
      await this.refresh();
    } catch (err) {
      await this.refresh();
      this.note.textContent = err.message;
    } finally {
      this.keep.disabled = false;
    }
  }
}

customElements.define('tribo-monitor', TriboMonitor);
