import {appById} from './AppRegistry.js';
import {windows} from './WindowManager.js';
import {desktopState} from './DesktopState.js';
import {screenRect} from './NativeApps.js';
import {PajeToast} from '../../../../paje-ui/js/components/PajeToast.js';

const recorderId = 'web-tribo-os--aefa4894b34250338d615ea0cf9807d5';
const endpoint = '/api/apps/service-workspace.files/gravacao/';
const local = location.protocol === 'http:' && location.hostname === '127.0.0.1';
const routes = {config: 'config', status: 'estado', preview: 'previa', start: 'iniciar', stop: 'parar', save: 'cena', remove: 'cena/remover', cameraFrame: 'camera'};
let recording = false;
let finishing = false;
let cameraFeed = null;

async function api(action, data) {
  const write = !['config', 'status'].includes(action);
  const response = await fetch(endpoint + routes[action], write ? {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data ?? {})
  } : {cache: 'no-store'});
  const result = await response.json();
  if (!response.ok) {
    const detail = Array.isArray(result.detail) ? result.detail[0]?.msg : result.detail;
    throw Error(typeof detail === 'string' ? detail : 'Não foi possível acessar o gravador.');
  }
  if (result.state) {
    recording = ['recording', 'finishing'].includes(result.state);
    if (result.state !== 'recording') endCamera();
    window.dispatchEvent(new CustomEvent('tribo:recording-state', {detail: result.state}));
  }
  return result;
}

export async function openRecorder() {
  if (finishing) return;
  try {
    if (!local) throw Error('A gravação está disponível no desktop local.');
    if (!appById(recorderId)) throw Error('Instale o Gravador do Tribo pela Loja.');
    if (recording) {
      endCamera();
      const stopped = await api('stop');
      if (stopped.state === 'finishing') {
        finishing = true;
        const wait = setInterval(async () => {
          try {
            if ((await api('status')).state === 'finishing') return;
          } catch {
            // Reopen the panel so the request error is visible there.
          }
          clearInterval(wait);
          finishing = false;
          windows.open(recorderId);
        }, 500);
        return;
      }
    }
    windows.open(recorderId);
  } catch (error) {
    PajeToast.show({type: 'error', title: 'Gravação', message: error.message});
  }
}

function choices() {
  return windows.windows.filter(win => win.appId !== recorderId &&
    !win.openingGraphic && win.space === windows.space);
}

function mounted(win) {
  return document.querySelector('.paje-window[data-window="' + CSS.escape(win.id) + '"]');
}

function sourceKey(win) {
  const siblings = choices().filter(item => item.appId === win.appId && item.title === win.title);
  return JSON.stringify([win.appId, (win.title || '').slice(0, 85), siblings.indexOf(win)]);
}

const settle = () => new Promise(resolve => setTimeout(resolve, 240));

function selectRegion(recorder) {
  if (document.querySelector('.tribo-capture-area') || windows.overview) {
    throw Error('Feche a seleção atual para marcar uma área.');
  }
  if (!recorder.minimized) windows.toggleMinimize(recorder.id);
  windows.hideNative(true);
  return new Promise(resolve => {
    const panel = document.createElement('dialog');
    panel.className = 'tribo-capture-area';
    panel.setAttribute('aria-label', 'Selecionar área de gravação');
    const hint = document.createElement('p');
    hint.textContent = 'Arraste para marcar a área de gravação · Esc para cancelar';
    const shape = document.createElement('div');
    shape.hidden = true;
    panel.append(hint, shape);
    document.body.append(panel);
    let origin, pointer, region;
    panel.addEventListener('close', () => {
      panel.remove();
      windows.hideNative(desktopState.get('mode') === 'futurista' || desktopState.get('launcherOpen'));
      windows.focus(recorder.id);
      resolve(region);
    }, {once: true});
    panel.addEventListener('pointerdown', event => {
      if (pointer !== undefined || !event.isPrimary || event.button !== 0) return;
      pointer = event.pointerId;
      origin = [event.clientX, event.clientY];
      panel.setPointerCapture(pointer);
      Object.assign(shape.style, {left: origin[0] + 'px', top: origin[1] + 'px', width: '0px', height: '0px'});
      shape.hidden = false;
    });
    const draw = event => {
      Object.assign(shape.style, {
        left: Math.min(origin[0], event.clientX) + 'px',
        top: Math.min(origin[1], event.clientY) + 'px',
        width: Math.abs(event.clientX - origin[0]) + 'px',
        height: Math.abs(event.clientY - origin[1]) + 'px'
      });
    };
    panel.addEventListener('pointermove', event => { if (event.pointerId === pointer) draw(event); });
    panel.addEventListener('pointercancel', event => { if (event.pointerId === pointer) panel.close(); });
    panel.addEventListener('pointerup', event => {
      if (event.pointerId !== pointer) return;
      draw(event);
      const rect = screenRect(shape);
      if (rect.width >= 32 && rect.height >= 32) region = rect;
      panel.close();
    });
    panel.showModal();
  });
}

function panelCamera() {
  const stream = document.querySelector('.paje-camera-popup paje-camera')?.stream;
  return stream?.getVideoTracks().find(track => track.readyState === 'live');
}

async function config() {
  const info = await api('config');
  const media = navigator.mediaDevices;
  let browserDevices = [];
  if (media?.enumerateDevices) {
    try {
      browserDevices = await media.enumerateDevices();
    } catch {
      // Native sources are still available underneath the kiosk.
    }
  }
  const camera = panelCamera() || browserDevices.find(device => device.kind === 'videoinput');
  const cameras = [];
  const label = camera?.label;
  if (camera || (!info.camera.length && media?.getUserMedia)) {
    cameras.push({value: 'browser', label: label ? label + ' · câmera do painel' : 'Câmera do painel'});
  }
  cameras.push(...info.camera.map(value => ({value, label: 'Câmera do sistema ' + value.replace('video', '')})));
  return {...info, cameraInputs: cameras};
}

function endCamera(feed = cameraFeed) {
  if (!feed) return;
  if (cameraFeed === feed) cameraFeed = null;
  feed.video.srcObject?.getTracks().forEach(track => track.stop());
  feed.video.srcObject = null;
  feed.video.remove();
  clearTimeout(feed.timer);
}

async function prepareCamera() {
  const existing = panelCamera();
  let stream;
  try {
    stream = existing ? new MediaStream([existing.clone()]) : await navigator.mediaDevices.getUserMedia({
      video: {width: {ideal: 640}, height: {ideal: 480}, frameRate: {ideal: 12}}, audio: false
    });
  } catch (error) {
    const problems = {NotAllowedError: 'Autorize a câmera no painel superior do Tribo.',
      NotFoundError: 'Nenhuma câmera foi detectada pelo Firefox.',
      NotReadableError: 'A câmera está ocupada ou indisponível.'};
    throw Error(problems[error.name] || 'Não foi possível abrir a câmera do painel.');
  }
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  const canvas = document.createElement('canvas');
  const feed = {video, canvas, context: canvas.getContext('2d')};
  try {
    await video.play();
    canvas.width = Math.min(480, video.videoWidth || 480);
    canvas.height = Math.max(2, Math.round(canvas.width * (video.videoHeight || 360) / (video.videoWidth || 480)));
    return feed;
  } catch {
    endCamera(feed);
    throw Error('A câmera foi autorizada, mas não entregou imagem.');
  }
}

function sendCamera(feed) {
  if (cameraFeed !== feed || !recording) return;
  const started = performance.now();
  feed.context.drawImage(feed.video, 0, 0, feed.canvas.width, feed.canvas.height);
  const jpeg = feed.canvas.toDataURL('image/jpeg', .65).split(',', 2)[1];
  api('cameraFrame', {jpeg}).then(() => {
    if (cameraFeed === feed) feed.timer = setTimeout(() => sendCamera(feed), Math.max(0, 83 - (performance.now() - started)));
  }).catch(async error => {
    if (cameraFeed !== feed) return;
    endCamera(feed);
    try { await api('stop'); } catch { /* Surface the camera error first. */ }
    PajeToast.show({type: 'error', title: 'Câmera', message: error.message});
  });
}

async function capture(recorder, scene, action) {
  if (!scene || windows.overview) throw Error('Escolha a fonte da cena.');
  const preview = action === 'preview';
  const kind = scene.kind || 'window';
  const target = kind === 'window' ? choices().find(win => sourceKey(win) === scene.source) : null;
  const frame = target && mounted(target);
  if (kind === 'window' && !frame) throw Error('Abra a janela da cena ou selecione outra fonte.');
  if (preview && target?.minimized) throw Error('Restaure a janela para ver a prévia.');
  if (kind === 'region' && !scene.region) throw Error('Marque a área que deseja gravar.');
  if (!['window', 'desktop', 'region'].includes(kind)) throw Error('Fonte inválida.');

  let feed;
  try {
    if (!preview) {
      if (scene.camera === 'browser') feed = await prepareCamera();
      if (!recorder.minimized) windows.toggleMinimize(recorder.id);
      if (target) windows.focus(target.id);
      await settle();
    }
    const bounds = screenRect(document.documentElement);
    const viewport = {x: bounds.x, y: bounds.y, width: Math.round(innerWidth * devicePixelRatio),
      height: Math.round(innerHeight * devicePixelRatio)};
    const rect = kind === 'desktop' ? viewport : kind === 'region' ? scene.region : screenRect(frame);
    const originX = Math.max(viewport.x, rect.x, 0);
    const originY = Math.max(viewport.y, rect.y, 0);
    const right = Math.min(viewport.x + viewport.width, rect.x + rect.width);
    const bottom = Math.min(viewport.y + viewport.height, rect.y + rect.height);
    if (right - originX < 32 || bottom - originY < 32) throw Error('A fonte está fora da área visível.');
    const area = {x: originX, y: originY, width: right - originX, height: bottom - originY};
    const result = await api(action, preview ? {...area, format: scene.format} : {...scene, ...area});
    if (feed) {
      cameraFeed = feed;
      sendCamera(feed);
    }
    return result;
  } catch (error) {
    if (feed) endCamera(feed);
    if (!preview) windows.focus(recorder.id);
    throw error;
  }
}

window.addEventListener('message', async event => {
  const message = event.data;
  if (message?.type !== 'tribo:record') return;
  const recorder = windows.windows.find(win => win.appId === recorderId &&
    mounted(win)?.querySelector('iframe')?.contentWindow === event.source);
  if (!recorder || event.origin !== new URL(recorder.url, location.href).origin) return;
  const reply = {type: 'tribo:record-reply', id: message.id};
  try {
    if (!local) throw Error('A gravação está disponível no desktop local.');
    const {action, value} = message;
    if (action === 'sources') reply.result = choices().map(win => ({value: sourceKey(win), label: win.title}));
    else if (action === 'selectRegion') reply.result = await selectRegion(recorder);
    else if (action === 'start' || action === 'preview') reply.result = await capture(recorder, value, action);
    else if (action === 'config') reply.result = await config();
    else if (action === 'stop') { endCamera(); reply.result = await api('stop'); }
    else if (['status', 'save', 'remove'].includes(action)) reply.result = await api(action, value);
    else throw Error('Ação inválida.');
  } catch (error) {
    reply.error = error.message;
  }
  event.source.postMessage(reply, event.origin);
});
