// A janela pertence ao aplicativo da Loja. O desktop fornece só os controles da sessão.
import { windows } from '../services/WindowManager.js';
import { appById } from '../services/AppRegistry.js';
import { desktopState, WALLPAPERS } from '../services/DesktopState.js';
import { getLocale, locales, setLocale } from '../services/PajeLocale.js';
import { appOrigin } from '/paje-ui/js/core/TriboOrigin.js';

const id = 'web-tribo-os--8e6f7fc32da7419b9ee162a591b4b1b6';
const path = '/app/paje/configuracoes/index.html';
let pending = null;
let dock;

function settingsFrame() {
  return [...document.querySelectorAll('.paje-windows iframe')].find(frame => {
    const url = new URL(frame.src);
    return url.origin === location.origin && url.pathname === path;
  });
}

function openSettings(section) {
  if (!appById(id)) return windows.open('loja');
  pending = section;
  const existing = windows.windows.find(win => win.appId === id);
  if (existing) windows.focus(existing.id);
  else windows.open(id);
  const frame = settingsFrame();
  if (frame && section && frame.contentDocument?.readyState === 'complete' &&
      frame.contentDocument.querySelector('#content')) {
    frame.contentWindow.postMessage(sectionMessage(section),location.origin);
    pending = null;
  }
}

window.addEventListener('tribo:settings', () => openSettings(null));
window.addEventListener('paje:dock-customize', () => openSettings('dock'));

async function installedWallpaper(app) {
  if (!app.copia_instalada) return null;
  const manifest = app.git_instalado || app.git;
  const declared = manifest?.servicos?.some(service =>
    service === 'desktop.wallpaper' || service.startsWith('desktop.wallpaper.'));
  if (manifest && !declared) return null;

  let metadata;
  try {
    const response = await fetch(`/api/paje/wallpapers/animated/${encodeURIComponent(app.id)}`, { cache: 'no-store' });
    if (response.ok) metadata = await response.json();
  } catch { /* O manifesto da Loja continua válido sem metadados opcionais. */ }

  if (!declared && metadata?.protocolo !== 1) return null;
  return { id: app.id, name: metadata?.nome || app.nome || app.id, metadata };
}

async function mountWallpaper(host, lang) {
  const labels = [
    ['Papel de parede estático', 'Papel de parede animado', 'Desativado (usar imagem estática)', 'Créditos:', 'Nenhum papel de parede animado instalado. Instale um aplicativo compatível com o protocolo desktop.wallpaper pela Loja.'],
    ['Static wallpaper', 'Animated wallpaper', 'Disabled (use static image)', 'Credits:', 'No animated wallpaper installed. Install an app compatible with the desktop.wallpaper protocol from the Store.'],
    ['Fondo estático', 'Fondo animado', 'Desactivado (usar imagen estática)', 'Créditos:', 'Ningún fondo animado instalado. Instala una aplicación compatible con el protocolo desktop.wallpaper desde la Tienda.']
  ][lang];

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:grid;gap:16px;max-width:760px';

  // Galeria de Papéis de Parede Estáticos (Busca + Upload + Miniaturas + Paginação)
  const galleryBox = document.createElement('div');
  galleryBox.style.cssText = 'display:grid;gap:10px';
  galleryBox.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <strong>${labels[0]}</strong>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <input type="search" data-wp-search class="paje-input" placeholder="Buscar papel de parede…" style="width:210px;min-height:34px;padding:4px 10px;font-size:13px;">
        <label class="paje-btn paje-btn-primary" style="min-height:34px;padding:4px 12px;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
          <span>Adicionar imagem</span>
          <input type="file" data-wp-upload accept="image/*" hidden>
        </label>
      </div>
    </div>
    <div data-wp-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:10px;"></div>
    <div data-wp-pager style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--paje-color-text-muted);">
      <button type="button" class="paje-btn" data-wp-prev style="min-height:30px;padding:3px 10px;font-size:12px;">← Anterior</button>
      <span data-wp-page-info>Página 1 de 1</span>
      <button type="button" class="paje-btn" data-wp-next style="min-height:30px;padding:3px 10px;font-size:12px;">Próxima →</button>
    </div>
  `;

  const wpSearch = galleryBox.querySelector('[data-wp-search]');
  const wpUpload = galleryBox.querySelector('[data-wp-upload]');
  const wpGrid = galleryBox.querySelector('[data-wp-grid]');
  const wpPrev = galleryBox.querySelector('[data-wp-prev]');
  const wpNext = galleryBox.querySelector('[data-wp-next]');
  const wpPageInfo = galleryBox.querySelector('[data-wp-page-info]');
  let wpPage = 1;
  let wpPages = 1;

  const fallbackBuiltins = () => WALLPAPERS.map(w => ({
    id: w.id,
    label: w.label,
    url: w.id === 'saci' ? '/desktop/wallpaper.png' : `/paje-branding/output/wallpapers/master/${w.file}`,
    custom: false
  }));

  const loadWallpaperGallery = async (page = 1) => {
    wpPage = page;
    const q = (wpSearch.value || '').trim();
    let data;
    try {
      const r = await fetch(`/api/paje/wallpapers?` + new URLSearchParams({ q, page: String(page), per_page: '12' }), { cache: 'no-store' });
      if (!r.ok) throw Error();
      data = await r.json();
    } catch {
      const all = fallbackBuiltins().filter(it => !q || it.label.toLowerCase().includes(q.toLowerCase()));
      data = { items: all, total: all.length, page: 1, pages: 1 };
    }
    wpPage = data.page || 1;
    wpPages = data.pages || 1;
    wpPrev.disabled = wpPage <= 1;
    wpNext.disabled = wpPage >= wpPages;
    wpPageInfo.textContent = `Página ${wpPage} de ${wpPages} · ${data.total} imagem(ns)`;

    const activeId = desktopState.get('wallpaper');
    wpGrid.innerHTML = '';
    if (!data.items?.length) {
      wpGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--paje-color-text-muted);font-size:13px;">Nenhum papel de parede encontrado.</div>';
      return;
    }
    for (const item of data.items) {
      const card = document.createElement('div');
      const isAct = activeId === item.id;
      card.style.cssText = `position:relative;border-radius:10px;overflow:hidden;border:2px solid ${isAct ? 'var(--paje-color-primary,#e67e22)' : 'var(--paje-color-border,rgba(255,255,255,.14))'};background:var(--paje-color-surface-alt,#181d29);cursor:pointer;transition:transform .12s,border-color .12s;`;
      card.innerHTML = `
        <div style="aspect-ratio:16/10;background:#0d1117;overflow:hidden;">
          <img src="${item.url}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;">
        </div>
        <div style="padding:6px 8px;display:flex;align-items:center;justify-content:space-between;gap:4px;">
          <span style="font-size:12px;font-weight:${isAct ? '700' : '500'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>
          ${item.custom ? '<button type="button" data-del title="Remover" style="border:0;background:transparent;color:#f87171;cursor:pointer;padding:2px;display:grid;place-items:center;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2m1 0v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6"/></svg></button>' : ''}
        </div>
      `;
      card.querySelector('span').textContent = item.label;
      card.onclick = (e) => {
        if (e.target.closest('[data-del]')) return;
        desktopState.set('wallpaper', item.id);
        loadWallpaperGallery(wpPage);
      };
      const delBtn = card.querySelector('[data-del]');
      if (delBtn) {
        delBtn.onclick = async (e) => {
          e.stopPropagation();
          await fetch(`/api/paje/wallpapers/${encodeURIComponent(item.filename)}`, { method: 'DELETE' });
          if (desktopState.get('wallpaper') === item.id) desktopState.set('wallpaper', 'saci');
          loadWallpaperGallery(wpPage);
        };
      }
      wpGrid.appendChild(card);
    }
  };

  let searchDebounce = null;
  wpSearch.oninput = () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => loadWallpaperGallery(1), 180);
  };
  wpPrev.onclick = () => { if (wpPage > 1) loadWallpaperGallery(wpPage - 1); };
  wpNext.onclick = () => { if (wpPage < wpPages) loadWallpaperGallery(wpPage + 1); };
  wpUpload.onchange = async () => {
    const f = wpUpload.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('file', f);
    try {
      const r = await fetch('/api/paje/wallpapers', { method: 'POST', body: fd });
      if (r.ok) {
        const d = await r.json();
        if (d.item?.id) desktopState.set('wallpaper', d.item.id);
        loadWallpaperGallery(1);
      }
    } catch {}
    wpUpload.value = '';
  };
  loadWallpaperGallery(1);

  const staticField = galleryBox;

  const animField = document.createElement('label');
  animField.style.cssText = 'display:grid;gap:6px';
  const animTitle = document.createElement('strong');
  animTitle.textContent = labels[1];
  const animSelect = document.createElement('select');
  animSelect.className = 'paje-input';
  animSelect.add(new Option(labels[2], ''));
  const creditsBox = document.createElement('small');
  creditsBox.style.cssText = 'opacity:.85;line-height:1.45';
  animField.append(animTitle, animSelect, creditsBox);

  const modeField = document.createElement('label');
  modeField.style.cssText = 'display:grid;gap:6px';
  const modeTitle = document.createElement('strong');
  modeTitle.textContent = ['Ativação do papel de parede animado', 'Animated wallpaper activation', 'Activación del fondo animado'][lang];
  const modeSelect = document.createElement('select');
  modeSelect.className = 'paje-input';
  const modeOpts = [
    ['off', ['Desativado (manter estático)', 'Disabled (keep static)', 'Desactivado (mantener estático)'][lang]],
    ['always', ['Sempre ativo (manter rodando)', 'Always active', 'Siempre activo'][lang]],
    ['idle', ['Ativar por ociosidade (trocar ao ficar parado)', 'Activate when idle', 'Activar por inactividad'][lang]],
  ];
  for (const [v, t] of modeOpts) modeSelect.add(new Option(t, v));
  modeSelect.value = desktopState.get('animatedWallpaperMode') || (desktopState.get('animatedWallpaper') ? 'always' : 'off');
  modeField.append(modeTitle, modeSelect);

  const idleField = document.createElement('label');
  idleField.style.cssText = 'display:grid;gap:6px';
  const idleTitle = document.createElement('strong');
  idleTitle.textContent = ['Tempo de ociosidade para ativar', 'Idle time before activation', 'Tiempo de inactividad'][lang];
  const idleSelect = document.createElement('select');
  idleSelect.className = 'paje-input';
  for (const [sec, txt] of [[15, '15 segundos'], [30, '30 segundos'], [60, '1 minuto'], [120, '2 minutos'], [300, '5 minutos']]) {
    idleSelect.add(new Option(txt, String(sec)));
  }
  idleSelect.value = String(desktopState.get('animatedWallpaperIdleSec') || 60);
  idleField.append(idleTitle, idleSelect);

  const syncModeVisibility = () => {
    const hasAnim = !!animSelect.value;
    modeField.hidden = !hasAnim;
    idleField.hidden = !hasAnim || modeSelect.value !== 'idle';
  };

  wrap.append(staticField, animField, modeField, idleField);
  host.replaceChildren(wrap);

  const origin = appOrigin();
  const metaById = new Map();
  const renderCredits = (id) => {
    creditsBox.replaceChildren();
    if (!id) return;
    const meta = metaById.get(id);
    const c = meta?.creditos;
    if (!c) return;
    const text = document.createTextNode(`${labels[3]} ${c.autor || ''}${c.autor && c.projeto ? ' — ' : ''}${c.projeto || ''} `);
    creditsBox.append(text);
    if (c.url && /^https?:\/\//.test(c.url)) {
      const a = document.createElement('a');
      a.href = c.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = c.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      creditsBox.append(a);
    }
  };

  try {
    const res = await fetch('/api/loja/apps', { cache: 'no-store' });
    const data = res.ok ? await res.json() : { apps: [] };
    const animated = (await Promise.all((data.apps || []).map(installedWallpaper))).filter(Boolean);
    if (!animated.length) {
      creditsBox.textContent = labels[4];
    } else {
      for (const app of animated) {
        animSelect.add(new Option(app.name, app.id));
        if (app.metadata) metaById.set(app.id, app.metadata);
      }
      const current = desktopState.get('animatedWallpaper') || '';
      if (animated.some(a => a.id === current)) animSelect.value = current;
      renderCredits(animSelect.value);
      syncModeVisibility();
    }
  } catch { /* mantém opção desativado */ }

  syncModeVisibility();

  animSelect.onchange = () => {
    desktopState.set('animatedWallpaper', animSelect.value);
    if (animSelect.value && (desktopState.get('animatedWallpaperMode') || 'off') === 'off') {
      modeSelect.value = 'always';
      desktopState.set('animatedWallpaperMode', 'always');
    } else if (!animSelect.value) {
      modeSelect.value = 'off';
      desktopState.set('animatedWallpaperMode', 'off');
    }
    renderCredits(animSelect.value);
    syncModeVisibility();
  };
  modeSelect.onchange = () => {
    desktopState.set('animatedWallpaperMode', modeSelect.value);
    syncModeVisibility();
  };
  idleSelect.onchange = () => {
    desktopState.set('animatedWallpaperIdleSec', Number(idleSelect.value) || 60);
  };
}

function mount(host, section) {
  if (section === 'dock') {
    const doc = host.ownerDocument;
    for (const name of ['panel','dock-settings']) {
      if (doc.querySelector(`link[href="/app/paje/css/${name}.css"]`)) continue;
      const sheet = doc.createElement('link');
      sheet.rel = 'stylesheet';
      sheet.href = `/app/paje/css/${name}.css`;
      doc.head.append(sheet);
    }
    dock ??= document.createElement('paje-dock-settings');
    dock.dataset.embedded = 'true';
    host.replaceChildren(dock);
    return;
  }
  const lang = {'en-US':1,'es-ES':2}[getLocale()] || 0;
  if (section === 'wallpaper') {
    mountWallpaper(host, lang);
    return;
  }
  const choices = {
    region: ['locale', locales],
    themes: ['theme', {dark:['Escuro','Dark','Oscuro'],light:['Claro','Light','Claro'],'high-contrast':['Alto contraste','High contrast','Alto contraste']}],
  };
  if (!Object.hasOwn(choices,section)) return;
  const [key,values] = choices[section];
  const select = document.createElement('select');
  select.className = 'paje-input';
  select.setAttribute('aria-labelledby','desktop-section-title');
  for (const [value,label] of Object.entries(values)) {
    select.add(new Option(Array.isArray(label) ? label[lang] : label,value));
  }
  select.value = key === 'locale' ? getLocale() : desktopState.get(key);
  select.onchange = () => {
    if (!Object.hasOwn(values,select.value)) return;
    if (key === 'locale') setLocale(select.value);
    else desktopState.set(key, select.value);
  };
  host.replaceChildren(select);
}

window.addEventListener('message',event=>{
  if (event.origin !== location.origin || event.data?.type !== 'paje:settings-controls') return;
  const frame = settingsFrame();
  if (!frame || event.source !== frame.contentWindow) return;
  const section = event.data.section;
  if (section === 'ready') {
    if (pending) event.source.postMessage(sectionMessage(pending),location.origin);
    pending = null;
    return;
  }
  const host = frame.contentDocument.querySelector('#desktop-control');
  if (host && host.dataset.section === section) mount(host,section);
});

function sectionMessage(section){
  return typeof section==='string'?{type:'tribo:section',section}:section;
}

window.addEventListener('message',event=>{
  if(event.data?.type!=='tribo:scan'||typeof event.data.path!=='string'||event.data.path.length>1024)return;
  const frame=[...document.querySelectorAll('.paje-windows iframe')].find(f=>f.contentWindow===event.source);
  if(!frame)return;
  const url=new URL(frame.src);
  if(url.origin!==event.origin||!['/app/saci/index.html','/app/tribo-os--8eba6dd7f1bd48818b8fdc5072cee5aa/index.html'].includes(url.pathname))return;
  openSettings({type:'tribo:scan',path:event.data.path});
});
