import {appOrigin} from '/paje-ui/js/core/TriboOrigin.js';
// Only registered desktop frames can ask for the capabilities assigned here.
const grants = new Map([
  ['/app/tribo-os--26ae2bf23b624141ad2f3f7a54d108c6/index.html',new Set(['transcribe'])]
]);
window.addEventListener('message', async event => {
  if (event.data?.type !== 'tribo:voice' || event.ports.length !== 1) return;
  const port = event.ports[0];
  try {
    const frame = [...document.querySelectorAll('.paje-window iframe')].find(f=>f.contentWindow===event.source);
    const url = frame && new URL(frame.src);
    const {operation,parameters} = event.data;
    if (event.origin !== appOrigin() || !url || url.origin !== event.origin ||
        !grants.get(url.pathname)?.has(operation)) throw Error('Acesso ao serviço de voz indisponível.');
    const body = new FormData();
    if (!(parameters.file instanceof Blob) || parameters.file.size>6000000 ||
        !['pt','en','es'].includes(parameters.language)) throw Error('Áudio ou idioma inválido.');
    body.set('file',parameters.file,'voz.wav');
    body.set('language',parameters.language);
    body.set('engine','whisper');
    const res = await fetch('/api/voice/transcribe',{method:'POST',body});
    const data = await res.json();
    if (!res.ok) throw Error(typeof data.detail==='string'?data.detail:'Falha no serviço de voz.');
    port.postMessage({value:{text:data.text}});
  } catch(error) {
    port.postMessage({error:error.message});
  } finally { port.close(); }
});
