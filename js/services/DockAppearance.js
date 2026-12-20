export const DEFAULT_DOCK_CUSTOM = {
  gradType: 'linear', c1: '#1e2433', c2: '#2a3347', c3: '', angle: 135,
  opacity: 0.78, blur: 18, radius: 18, tilt: 0, thickness: 6, bgImage: ''
};

export function dockGradient(settings) {
  const dc = { ...DEFAULT_DOCK_CUSTOM, ...settings };
  const rgba = (hex, alpha) => {
    let value = String(hex || '#1e2433').replace(/^#/, '');
    if (value.length === 3) value = [...value].map(char => char + char).join('');
    const rgb = /^[a-f0-9]{6}$/i.test(value) ? parseInt(value, 16) : 0x1e2433;
    return `rgba(${rgb >> 16},${(rgb >> 8) & 255},${rgb & 255},${alpha})`;
  };
  const opacity = Math.max(0.15, Math.min(1, Number(dc.opacity ?? 0.78)));
  const image = typeof dc.bgImage === 'string' && /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(dc.bgImage)
    ? dc.bgImage : '';
  const alpha = image ? Math.min(0.45, opacity * 0.45) : opacity;
  const stops = [dc.c1, dc.c3, dc.c2].filter(Boolean).map(hex => rgba(hex, alpha)).join(', ');
  const angle = Number(dc.angle ?? 135);
  const gradient = dc.gradType === 'radial'
    ? `radial-gradient(circle at center, ${stops})`
    : dc.gradType === 'conic'
      ? `conic-gradient(from ${angle}deg at 50% 50%, ${stops}, ${rgba(dc.c1, alpha)})`
      : `linear-gradient(${angle}deg, ${stops})`;
  return image ? `${gradient}, url("${image}") center/cover no-repeat` : gradient;
}

export function applyDockAppearance(root, state, size = state.get('dockScale')) {
  for (const key of ['dockPosition', 'dockAlign', 'dockStyle', 'dockCompact', 'dockMagnify']) {
    root.dataset[key] = String(state.get(key));
  }
  root.style.setProperty('--dock-size', size + 'px');
  const custom = { ...DEFAULT_DOCK_CUSTOM, ...state.get('dockCustom') };
  const tilt = Math.max(0, Math.min(55, Number(custom.tilt) || 0));
  const inset = (tilt * 0.36).toFixed(2);
  const thickness = Math.max(2, Math.min(20, Number(custom.thickness) || 6));
  root.dataset.dockCustom3d = String(root.dataset.dockStyle === 'custom' && tilt > 0);
  if (root.dataset.dockStyle !== 'custom') return;
  root.style.setProperty('--tribo-dock-custom-bg', dockGradient(custom));
  root.style.setProperty('--tribo-dock-custom-blur', `${custom.blur}px`);
  root.style.setProperty('--tribo-dock-custom-radius', `${custom.radius}px`);
  root.style.setProperty('--tribo-dock-custom-clip', `polygon(${inset}% 0%, ${100 - Number(inset)}% 0%, 100% 100%, 0% 100%)`);
  root.style.setProperty('--tribo-dock-custom-clip-top', `polygon(0% 0%, 100% 0%, ${100 - Number(inset)}% 100%, ${inset}% 100%)`);
  root.style.setProperty('--tribo-dock-custom-shelf-h', `${28 + Math.round(tilt * 0.55)}px`);
  root.style.setProperty('--tribo-dock-custom-thick', `${thickness}px`);
}
