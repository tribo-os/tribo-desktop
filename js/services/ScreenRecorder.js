import {appById} from './AppRegistry.js';
import {windows} from './WindowManager.js';
import {desktopState} from './DesktopState.js';
import {screenRect} from './NativeApps.js';
import {PajeToast} from '../../../../paje-ui/js/components/PajeToast.js';

const recorderId = 'web-tribo-os--aefa4894b34250338d615ea0cf9807d5';
const endpoint = '/api/apps/service-workspace.files/gravacao/';
const local = location.protocol === 'http:' && location.hostname === '127.0.0.1';
const routes = {config: 'config', status: 'estado', preview: 'previa', start: 'iniciar', stop: 'parar', save: 'cena', remove: 'cena/remover'};
let recording = false;
let finishing = false;

async function api(action, data) {
  const write = !['config', 'status'].includes(action);
  const response = await fetch(endpoint + routes[action], write ? {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data ?? {})
  } : {cache: 'no-store'});
  const result = await response.json();
  if (!response.ok) throw Error(typeof result.detail === 'string' ? result.detail : 'Não foi possível acessar o gravador.');
  if (result.state) {
    recording = ['recording', 'finishing'].includes(result.state);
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

async function capture(recorder, scene, action) {
  if (!scene || windows.overview) throw Error('Escolha a fonte da cena.');
  const kind = scene.kind || 'window';
  const target = kind === 'window' ? choices().find(win => sourceKey(win) === scene.source) : null;
  const frame = target && mounted(target);
  if (kind === 'window' && !frame) throw Error('Abra a janela da cena ou selecione outra fonte.');
  if (kind === 'region' && !scene.region) throw Error('Marque a área que deseja gravar.');
  if (!['window', 'desktop', 'region'].includes(kind)) throw Error('Fonte inválida.');
  if (!recorder.minimized) windows.toggleMinimize(recorder.id);
  if (target) windows.focus(target.id);
  try {
    await settle();
    const bounds = screenRect(document.documentElement);
    const rect = kind === 'desktop' ? {x: 0, y: 0, width: 16384, height: 16384}
      : kind === 'region' ? scene.region : screenRect(frame);
    const originX = Math.max(0, rect.x, kind === 'window' ? bounds.x : 0);
    const originY = Math.max(0, rect.y, kind === 'window' ? bounds.y : 0);
    const right = kind === 'window' ? Math.min(rect.x + rect.width, bounds.x + Math.round(innerWidth * devicePixelRatio)) : rect.x + rect.width;
    const bottom = kind === 'window' ? Math.min(rect.y + rect.height, bounds.y + Math.round(innerHeight * devicePixelRatio)) : rect.y + rect.height;
    if (right - originX < 32 || bottom - originY < 32) throw Error('A fonte está fora da área visível.');
    const area = {x: originX, y: originY, width: right - originX, height: bottom - originY};
    return await api(action, action === 'start' ? {...scene, ...area} : {...area, format: scene.format});
  } catch (error) {
    windows.focus(recorder.id);
    throw error;
  } finally {
    if (action === 'preview') windows.focus(recorder.id);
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
    else if (Object.hasOwn(routes, action)) reply.result = await api(action, value);
    else throw Error('Ação inválida.');
  } catch (error) {
    reply.error = error.message;
  }
  event.source.postMessage(reply, event.origin);
});
