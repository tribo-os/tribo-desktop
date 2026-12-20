import {globalEventBus} from '../../../../paje-ui/js/core/EventBus.js';
import {appById} from './AppRegistry.js';
import {windows} from './WindowManager.js';
import {desktopState} from './DesktopState.js';
import {screenRect} from './NativeApps.js';
import {PajeToast} from '../../../../paje-ui/js/components/PajeToast.js';

const bridgeVersion = 4;
const recorderId = 'web-tribo-os--aefa4894b34250338d615ea0cf9807d5';
const endpoint = '/api/apps/service-workspace.files/gravacao/';
const local = location.protocol === 'http:' && location.hostname === '127.0.0.1';
const routes = {config: 'config', status: 'estado', preview: 'previa', previews: 'previas', start: 'iniciar', stop: 'parar', save: 'cena', remove: 'cena/remover', cameraFrame: 'camera'};
let recording = false;
let finishing = false;
const liveFeeds = new Map();
let regionMark;
let frameCapability;
let hasBatchPreview = true;
let fallbackCursor = 0;
let frameQueue = Promise.resolve();
const frameRequests = new Map();

window.addEventListener('tribo:frame-captured', event => {
  let result;
  try { result = JSON.parse(event.detail); } catch { return; }
  frameRequests.get(result?.token)?.(result);
});

function kioskFrameRequest(action, id) {
  return new Promise((resolve, reject) => {
    const token = crypto.randomUUID();
    const timer = setTimeout(() => {
      frameRequests.delete(token);
      reject(Error(action === 'available' ? 'O quiosque instalado ainda não tem captura de aplicativos internos.'
        : 'O quadro do aplicativo não respondeu.'));
    }, action === 'available' ? 700 : 2500);
    frameRequests.set(token, result => {
      clearTimeout(timer);
      frameRequests.delete(token);
      if (result.error) reject(Error(result.error));
      else resolve(result);
    });
    window.dispatchEvent(new CustomEvent('tribo:capture-frame', {detail: JSON.stringify({action, id, token})}));
  });
}

function hasFrameCapture() {
  frameCapability ??= kioskFrameRequest('available').then(result => Boolean(result.available), () => false);
  return frameCapability;
}

function findTribowindow(layer) {
  return choices().find(win => win.kind !== 'native' && !win.appId.startsWith('externo-') && sourceKey(win) === layer.source);
}

function snapshotApp(layer) {
  const shot = frameQueue.then(async () => {
    const target = findTribowindow(layer);
    if (!target || target.minimized) throw Error('Abra ou restaure o aplicativo selecionado.');
    if (!await hasFrameCapture()) throw Error('A captura de aplicativos internos exige a atualização do Firefox do quiosque.');
    const {jpeg} = await kioskFrameRequest('frame', target.id);
    if (!jpeg) throw Error('O aplicativo não retornou uma imagem.');
    return jpeg;
  });
  frameQueue = shot.catch(() => {});
  return shot;
}

async function api(action, data) {
  const write = !['config', 'status'].includes(action);
  const response = await fetch(endpoint + routes[action], write ? {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data ?? {})
  } : {cache: 'no-store'});
  const result = await response.json();
  if (!response.ok) {
    const detail = Array.isArray(result.detail) ? result.detail[0]?.msg : result.detail;
    throw Object.assign(Error(typeof detail === 'string' ? detail : 'Não foi possível acessar o gravador.'), {
      status: response.status
    });
  }
  if (result.state) {
    recording = ['recording', 'finishing'].includes(result.state);
    if (!recording) {
      for (const [id, feed] of liveFeeds) if (feed.sending) endFeed(id);
    }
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
      stopFeeds();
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
  return windows.windows.filter(win => win.appId !== recorderId && !win.openingGraphic && !win.error);
}

function mounted(win) {
  return document.querySelector('.paje-window[data-window="' + CSS.escape(win.id) + '"]');
}

function sourceKey(win) {
  const siblings = choices().filter(item => item.appId === win.appId && item.title === win.title);
  return JSON.stringify([win.appId, (win.title || '').slice(0, 85), siblings.indexOf(win)]);
}

function sources() {
  return choices().sort((a, b) =>
    Number(b.space === windows.space) - Number(a.space === windows.space) || b.z - a.z
  ).map(win => ({
    value: sourceKey(win),
    label: win.title + (win.space !== windows.space ? ' · Área ' + (win.space + 1) : win.minimized ? ' · Minimizada' : ''),
    native: win.kind === 'native' || win.appId.startsWith('externo-')
  }));
}

function chooseCrop() {
  const items = sources();
  if (!items.length) throw Error('Abra o Terminal, a Loja ou outro aplicativo para selecionar a janela do recorte.');
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'tribo-window-capture';
    dialog.setAttribute('aria-label', 'Selecionar janela para recortar');
    const title = document.createElement('p');
    title.textContent = 'Escolha a janela do Tribo que define o recorte.';
    const list = document.createElement('div');
    list.className = 'tribo-crop-list';
    let selected;
    for (const source of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = source.label;
      button.onclick = () => { selected = source; dialog.close(); };
      list.append(button);
    }
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancelar';
    cancel.onclick = () => dialog.close();
    dialog.append(title, list, cancel);
    dialog.addEventListener('close', () => { dialog.remove(); resolve(selected ?? null); }, {once: true});
    document.body.append(dialog);
    dialog.showModal();
  });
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
  return {...info, cameraInputs: cameras, frameCapture: await hasFrameCapture(),
    bridgeVersion, cropPicker: true, batchPreview: info.recorderApi >= 2};
}

function endFeed(id) {
  const feed = liveFeeds.get(id);
  if (!feed) return;
  liveFeeds.delete(id);
  clearTimeout(feed.timer);
  feed.video?.srcObject?.getTracks().forEach(track => track.stop());
  if (feed.video) {
    feed.video.srcObject = null;
    feed.video.remove();
  }
}

function stopFeeds() {
  for (const id of liveFeeds.keys()) endFeed(id);
}

function viewportBox() {
  const bounds = screenRect(document.documentElement);
  return {x: bounds.x, y: bounds.y, width: Math.round(innerWidth * devicePixelRatio),
    height: Math.round(innerHeight * devicePixelRatio)};
}

function markRegion(rect) {
  regionMark?.remove();
  regionMark = null;
  if (!rect || recording || !['x', 'y', 'width', 'height'].every(key => Number.isFinite(rect[key]))) return;
  const viewport = viewportBox();
  regionMark = document.createElement('div');
  regionMark.className = 'tribo-region-mark';
  regionMark.setAttribute('aria-hidden', 'true');
  Object.assign(regionMark.style, {left: (rect.x - viewport.x) / devicePixelRatio + 'px',
    top: (rect.y - viewport.y) / devicePixelRatio + 'px',
    width: rect.width / devicePixelRatio + 'px', height: rect.height / devicePixelRatio + 'px'});
  document.body.append(regionMark);
}

globalEventBus.on('tribo:window-closing', win => {
  if (win.appId !== recorderId) return;
  markRegion(null);
  stopFeeds();
  if (recording) void api('stop').catch(() => {});
});

async function attachFeed(id, stream) {
  endFeed(id);
  const video = document.createElement('video');
  video.className = 'tribo-capture-feed';
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  document.body.append(video);
  const canvas = document.createElement('canvas');
  const feed = {video, canvas, context: canvas.getContext('2d')};
  liveFeeds.set(id, feed);
  try {
    await video.play();
    if (liveFeeds.get(id) !== feed) throw Error('A fonte foi encerrada.');
    return feed;
  } catch (error) {
    if (liveFeeds.get(id) === feed) endFeed(id);
    throw error;
  }
}

async function prepareCamera(id) {
  const existing = panelCamera();
  try {
    const stream = existing ? new MediaStream([existing.clone()]) : await navigator.mediaDevices.getUserMedia({
      video: {width: {ideal: 640}, height: {ideal: 480}, frameRate: {ideal: 15}}, audio: false
    });
    await attachFeed(id, stream);
    return {label: stream.getVideoTracks()[0].label || 'Câmera do painel'};
  } catch (error) {
    const problems = {NotAllowedError: 'Autorize a câmera no painel superior do Tribo.',
      NotFoundError: 'Nenhuma câmera foi detectada pelo Firefox.',
      NotReadableError: 'A câmera está ocupada ou indisponível.'};
    throw Error(problems[error.name] || 'Não foi possível receber imagem da câmera do painel.');
  }
}

function connectWindow(id) {
  if (!navigator.mediaDevices?.getDisplayMedia) throw Error('O Firefox desta sessão não oferece seleção de janelas.');
  if (document.querySelector('.tribo-window-capture')) throw Error('Já há uma seleção de janela aberta.');
  return new Promise((resolve, reject) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'tribo-window-capture';
    dialog.setAttribute('aria-label', 'Conectar uma janela do sistema');
    const description = document.createElement('p');
    description.textContent = 'Escolha uma janela no seletor do Firefox. Aplicativos que são quadros do Tribo usam a fonte Recorte de janela.';
    const choose = document.createElement('button');
    choose.textContent = 'Escolher janela…';
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancelar';
    dialog.append(description, choose, cancel);
    document.body.append(dialog);
    cancel.onclick = () => dialog.close();
    let choosing = false;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (!choosing) resolve(null);
    }, {once: true});
    choose.onclick = async () => {
      choosing = true;
      dialog.close();
      let stream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({video: {displaySurface: 'window',
          frameRate: {ideal: 15, max: 30}}, audio: false});
        const track = stream.getVideoTracks()[0];
        if (!track || track.getSettings().displaySurface !== 'window') {
          throw Error('Escolha uma janela do sistema. O Firefox não confirmou o tipo de fonte escolhido.');
        }
        await attachFeed(id, stream);
        resolve({label: track.label || 'Janela do sistema'});
      } catch (error) {
        stream?.getTracks().forEach(track => track.stop());
        if (error.name === 'NotAllowedError') resolve(null);
        else reject(error);
      }
    };
    dialog.showModal();
  });
}

function frameOf(feed) {
  const {video, canvas, context} = feed;
  const track = video.srcObject?.getVideoTracks()[0];
  if (!track || track.readyState !== 'live' || !video.videoWidth) throw Error('A fonte de vídeo foi encerrada.');
  const width = Math.min(960, video.videoWidth);
  const height = Math.max(2, Math.round(width * video.videoHeight / video.videoWidth));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.drawImage(video, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', .68).split(',', 2)[1];
}

async function sendFeed(id, feed) {
  if (liveFeeds.get(id) !== feed || !recording) return;
  const started = performance.now();
  try {
    const jpeg = feed.snapshot ? await feed.snapshot() : frameOf(feed);
    if (liveFeeds.get(id) !== feed || !recording) return;
    await api('cameraFrame', {jpeg, layer: id});
    if (liveFeeds.get(id) === feed) feed.timer = setTimeout(() => sendFeed(id, feed), Math.max(0, 83 - (performance.now() - started)));
  } catch (error) {
    feedFailed(id, feed, error);
  }
}

function feedFailed(id, feed, error) {
  if (liveFeeds.get(id) !== feed) return;
  endFeed(id);
  PajeToast.show({type: 'error', title: 'Fonte de gravação', message: error.message});
}

function resolveLayer(layer) {
  const viewport = viewportBox();
  const target = layer.kind === 'crop' ? choices().find(win => sourceKey(win) === layer.source) : null;
  const frame = target && mounted(target);
  if (layer.kind === 'crop' && !frame) throw Error('Abra a janela do recorte.');
  if (target && target.space !== windows.space) {
    throw Error('Traga a janela para a área de trabalho atual para capturar este recorte.');
  }
  if (target?.minimized) throw Error('Restaure a janela para capturar o recorte.');
  const box = layer.kind === 'desktop' ? viewport : layer.kind === 'region' ? layer.region : frame && screenRect(frame);
  if (!box) throw Error('Selecione a região da fonte.');
  const x = Math.max(viewport.x, box.x, 0), y = Math.max(viewport.y, box.y, 0);
  const width = Math.min(viewport.x + viewport.width, box.x + box.width) - x;
  const height = Math.min(viewport.y + viewport.height, box.y + box.height) - y;
  if (width < 32 || height < 32) throw Error('A fonte está fora da área visível.');
  return {x, y, width, height};
}

async function previewLayer(layer) {
  if (layer.kind === 'frame') return {jpeg: await snapshotApp(layer)};
  const feed = liveFeeds.get(layer.id);
  return feed?.video ? {jpeg: frameOf(feed)} : null;
}

async function previewLayers(layers) {
  const frames = {}, errors = {}, screen = [], others = [];
  for (const layer of layers) {
    if (['desktop', 'region', 'crop'].includes(layer.kind)) {
      try {
        screen.push({id: layer.id, ...resolveLayer(layer)});
      } catch (error) {
        errors[layer.id] = error.message;
      }
    } else {
      others.push(layer);
    }
  }
  if (screen.length && hasBatchPreview) {
    try {
      Object.assign(frames, (await api('previews', {sources: screen})).frames);
    } catch (error) {
      if ([404, 405].includes(error.status)) hasBatchPreview = false;
      else for (const layer of screen) errors[layer.id] = error.message;
    }
  }
  if (screen.length && !hasBatchPreview) {
    const layer = screen[fallbackCursor++ % screen.length];
    try {
      const {jpeg} = await api('preview', layer);
      frames[layer.id] = jpeg;
    } catch (error) {
      errors[layer.id] = error.message;
    }
  }
  for (const layer of others) {
    try {
      const frame = await previewLayer(layer);
      if (frame) frames[layer.id] = frame.jpeg;
    } catch (error) {
      errors[layer.id] = error.message;
    }
  }
  return {frames, errors};
}

async function compose(recorder, scene) {
  if (windows.overview || !scene?.layers?.length) throw Error('Adicione fontes à cena.');
  const prepared = [];
  try {
    for (const layer of scene.layers) {
      if (layer.kind === 'camera' && layer.source === 'browser' && !liveFeeds.has(layer.id)) {
        await prepareCamera(layer.id);
        prepared.push(layer.id);
      }
      if (layer.kind === 'window' && !liveFeeds.has(layer.id)) throw Error('Conecte a janela do sistema antes de gravar.');
      if (layer.kind === 'frame') {
        await snapshotApp(layer);
        liveFeeds.set(layer.id, {snapshot: () => snapshotApp(layer)});
        prepared.push(layer.id);
      }
    }
    markRegion(null);
    if (!recorder.minimized) windows.toggleMinimize(recorder.id);
    const onlyCrop = scene.layers.length === 1 && scene.layers[0].kind === 'crop' && scene.layers[0];
    const target = onlyCrop && choices().find(win => sourceKey(win) === onlyCrop.source);
    if (target) windows.focus(target.id);
    await settle();
    const layers = scene.layers.map(layer => ['camera', 'window', 'frame'].includes(layer.kind) ? layer
      : {...layer, region: resolveLayer(layer)});
    const result = await api('start', {...scene, layers});
    for (const layer of layers) {
      const feed = liveFeeds.get(layer.id);
      if (feed && (['window', 'frame'].includes(layer.kind) || (layer.kind === 'camera' && layer.source === 'browser'))) {
        feed.sending = true;
        sendFeed(layer.id, feed);
      }
    }
    return result;
  } catch (error) {
    for (const id of prepared) endFeed(id);
    windows.focus(recorder.id);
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
    if (action === 'sources') reply.result = sources();
    else if (action === 'chooseCrop') reply.result = await chooseCrop();
    else if (action === 'selectRegion') reply.result = await selectRegion(recorder);
    else if (action === 'start') reply.result = await compose(recorder, value);
    else if (action === 'previewLayers') reply.result = await previewLayers(value);
    else if (action === 'previewLayer') {
      const result = await previewLayers([value]);
      if (result.errors[value.id]) throw Error(result.errors[value.id]);
      reply.result = result.frames[value.id] ? {jpeg: result.frames[value.id]} : null;
    }
    else if (action === 'markRegion') { markRegion(value); reply.result = null; }
    else if (action === 'connectWindow') reply.result = await connectWindow(value);
    else if (action === 'connectCamera') reply.result = await prepareCamera(value);
    else if (action === 'disconnectLayer') { endFeed(value); reply.result = null; }
    else if (action === 'resetPreview') { markRegion(null); stopFeeds(); reply.result = null; }
    else if (action === 'config') reply.result = await config();
    else if (action === 'stop') { stopFeeds(); reply.result = await api('stop'); }
    else if (['status', 'save', 'remove'].includes(action)) reply.result = await api(action, value);
    else throw Object.assign(Error('Esta ação precisa de uma versão compatível do Gravador e do Tribo Desktop.'),
      {code: 'unsupported-recorder-action'});
  } catch (error) {
    reply.error = error.message;
    if (error.code) reply.code = error.code;
  }
  event.source.postMessage(reply, event.origin);
});
