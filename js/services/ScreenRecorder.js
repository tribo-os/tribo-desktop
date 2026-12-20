import {appById} from './AppRegistry.js';
import {windows} from './WindowManager.js';
import {screenRect} from './NativeApps.js';
import {PajeToast} from '../../../../paje-ui/js/components/PajeToast.js';

const recorderId = 'web-tribo-os--aefa4894b34250338d615ea0cf9807d5';
const endpoint = '/api/apps/service-workspace.files/gravacao/';
const local = location.protocol === 'http:' && location.hostname === '127.0.0.1';
const routes = {config: 'config', status: 'estado', start: 'iniciar', stop: 'parar', save: 'cena', remove: 'cena/remover'};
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
  return windows.windows.filter(win => win.appId !== recorderId && !win.minimized &&
    !win.openingGraphic && win.space === windows.space);
}

function mounted(win) {
  return document.querySelector('.paje-window[data-window="' + CSS.escape(win.id) + '"]');
}

function sourceKey(win) {
  const siblings = choices().filter(item => item.appId === win.appId && item.title === win.title);
  return JSON.stringify([win.appId, (win.title || '').slice(0, 85), siblings.indexOf(win)]);
}

async function start(recorder, scene) {
  const target = choices().find(win => sourceKey(win) === scene?.source);
  const frame = target && mounted(target);
  if (!frame || windows.overview) throw Error('A janela selecionada precisa estar visível.');
  if (!recorder.minimized) windows.toggleMinimize(recorder.id);
  windows.focus(target.id);
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const rect = screenRect(frame);
  const offset = screenRect(document.documentElement);
  const right = Math.min(rect.x + rect.width, offset.x + Math.round(innerWidth * devicePixelRatio));
  const bottom = Math.min(rect.y + rect.height, offset.y + Math.round(innerHeight * devicePixelRatio));
  rect.x = Math.max(0, offset.x, rect.x);
  rect.y = Math.max(0, offset.y, rect.y);
  try {
    if (right - rect.x < 32 || bottom - rect.y < 32) throw Error('A janela selecionada está fora da área visível.');
    return await api('start', {...scene, ...rect, width: right - rect.x, height: bottom - rect.y});
  } catch (error) {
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
    if (action === 'sources') reply.result = choices().map(win => ({value: sourceKey(win), label: win.title}));
    else if (action === 'start') reply.result = await start(recorder, value);
    else if (Object.hasOwn(routes, action)) reply.result = await api(action, value);
    else throw Error('Ação inválida.');
  } catch (error) {
    reply.error = error.message;
  }
  event.source.postMessage(reply, event.origin);
});
