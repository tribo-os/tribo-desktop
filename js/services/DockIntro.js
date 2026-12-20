const endpoint = '/api/apps/service-workspace.files/desktop-dock/intro';

async function preference(path = '', body) {
  const response = await fetch(endpoint + path, {
    cache: 'no-store', signal: AbortSignal.timeout(path ? 1600 : 5000),
    ...(body === undefined ? {} : {method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)})
  });
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.json();
}
export async function readDockIntro() { return (await preference()).enabled; }
export async function writeDockIntro(enabled) { return preference('', { enabled }); }
export function canAnimateDock() { return !matchMedia('(prefers-reduced-motion: reduce)').matches; }

const clamp = value => Math.min(1, Math.max(0, value));

export function animateDockIntro(panel, preview) {
  if (!panel?.isConnected || !canAnimateDock()) return;
  const doc = panel.ownerDocument;
  const view = doc.defaultView;
  const rect = panel.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const vertical = rect.height > rect.width;
  const parent = preview || doc.body;
  const frame = preview ? preview.getBoundingClientRect() : { left: 0, top: 0 };
  const canvas = doc.createElement('canvas');
  canvas.className = 'dock-intro-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: preview ? 'absolute' : 'fixed', left: `${rect.left - frame.left}px`,
    top: `${rect.top - frame.top}px`, width: `${rect.width}px`, height: `${rect.height}px`
  });
  const scale = Math.min(view.devicePixelRatio || 1, 2);
  canvas.width = Math.ceil(rect.width * scale);
  canvas.height = Math.ceil(rect.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  parent.append(canvas);
  const duration = 1200;
  const delay = preview ? 70 : 240;
  const fade = panel.animate([{opacity: 0}, {offset: .65, opacity: 0}, {opacity: 1}], {delay, duration, fill: 'both'});
  let frameId;
  const start = view.performance.now() + delay;
  const length = vertical ? rect.height : rect.width;
  const width = vertical ? rect.width : rect.height;

  function cleanup() {
    view.cancelAnimationFrame(frameId);
    canvas.remove();
    fade.cancel();
  }

  function draw(now) {
    if (!panel.isConnected || now >= start + duration) return cleanup();
    frameId = view.requestAnimationFrame(draw);
    if (now < start) return;
    const progress = (now - start) / duration;
    const unfold = clamp((progress - .50) / .40);
    const head = length * (.04 + .92 * clamp(progress / .76));
    const tail = Math.max(0, head - length * (.31 + .69 * unfold));
    const y = width * .64;
    const amplitude = Math.min(width * .24, 17) * (1 - unfold);
    const leadingOpacity = clamp(progress / .15) * (1 - clamp((progress - .72) / .28));
    const pathY = x => y + amplitude * Math.sin((x / length) * 21 - progress * 13);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    if (vertical) {
      ctx.translate(rect.width,0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.globalAlpha = leadingOpacity;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tail, pathY(tail));
    for (let x = tail + 3; x < head; x += 3) ctx.lineTo(x, pathY(x));
    ctx.lineTo(head, pathY(head));
    const thickness = Math.max(5, Math.min(width * .15, 12));
    ctx.strokeStyle = '#303841';
    ctx.lineWidth = thickness + 2;
    ctx.stroke();
    ctx.strokeStyle = '#a0aab0';
    ctx.lineWidth = thickness;
    ctx.stroke();
    ctx.strokeStyle = '#eff5f6';
    ctx.lineWidth = thickness * .33;
    ctx.save();
    ctx.translate(0,-thickness * .12);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(head, pathY(head));
    ctx.rotate(Math.atan2(pathY(head + 3) - pathY(head - 3), 6));
    const metal = ctx.createLinearGradient(0, -thickness, 0, thickness);
    metal.addColorStop(0,'#f7fbfc');
    metal.addColorStop(.45,'#bfc8cc');
    metal.addColorStop(1,'#515d64');
    ctx.fillStyle = metal;
    ctx.beginPath();
    ctx.ellipse(0,0,thickness*.86,thickness*.58,0,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#26343d';
    ctx.beginPath();
    ctx.arc(thickness*.30,-thickness*.17,Math.max(1,thickness*.11),0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }
  frameId = view.requestAnimationFrame(draw);
  fade.finished.then(cleanup, () => {});
  return cleanup;
}

export async function startDockIntro(panel, isVisible) {
  if (!panel || !canAnimateDock() || location.protocol !== 'http:' || location.port !== '8000' || !isVisible()) return;
  panel.classList.add('dock-intro-awaiting');
  try {
    const { play } = await preference('/start', {});
    if (play && isVisible()) animateDockIntro(panel);
  } catch {
    // An unavailable customization must never delay desktop access.
  } finally {
    panel.classList.remove('dock-intro-awaiting');
  }
}
