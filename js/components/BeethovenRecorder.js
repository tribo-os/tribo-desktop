import {canRecordMusic,checkMusic} from '../services/PanelPolicy.js';
import {desktopOrigin,appOrigin} from '/paje-ui/js/core/TriboOrigin.js';
// Local kiosk recording belongs to the desktop origin. Each request needs a
// visible confirmation and the result goes back to the requesting frame only.
const app='/app/tribo-os--26ae2bf23b624141ad2f3f7a54d108c6/index.html';
let active=false;
window.addEventListener('message',event=>{
  if(location.origin!==desktopOrigin()||event.origin!==appOrigin()||event.data?.type!=='beethoven:record'||!event.ports[0])return;
  const frame=[...document.querySelectorAll('iframe')].find(f=>f.contentWindow===event.source && new URL(f.src).origin===event.origin && new URL(f.src).pathname===app);
  if(!frame){event.ports[0].postMessage({error:'O desktop não reconheceu a janela do Beethoven.'});event.ports[0].close();return}
  const port=event.ports[0];
  if(active){port.postMessage({error:'Já existe uma gravação aberta.'});port.close();return}
  active=true;
  const panel=document.createElement('dialog');panel.className='beethoven-recorder';
  panel.innerHTML='<h2>Gravar voz no Beethoven</h2><label>Microfone <select></select></label><p role="status"></p><button type="button" data-record>Iniciar gravação</button> <button type="button" data-cancel>Cancelar</button>';
  document.body.append(panel);panel.showModal();port.postMessage({ready:true});
  const status=panel.querySelector('p'),button=panel.querySelector('[data-record]'),select=panel.querySelector('select');
  select.add(new Option('Entrada padrão do Tribo',''));
  button.disabled=true;
  const denied={error:'Microfone indisponível. Confira as permissões do Beethoven.'};
  checkMusic().then(async allowed=>{
    if(finished)return;
    if(!allowed)return finish(denied);
    button.disabled=false;
    const devices=await navigator.mediaDevices.enumerateDevices();
    if(finished)return;
    for(const d of devices.filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default'))select.add(new Option(d.label||'Microfone '+select.length,d.deviceId));
  }).catch(()=>{});
  let stream,recorder,finished=false,timer;
  const finish=message=>{
    if(finished)return;finished=true;clearTimeout(timer);observer.disconnect();
    window.removeEventListener('tribo:media-policy',revoke);
    if(recorder?.state==='recording')recorder.stop();
    stream?.getTracks().forEach(t=>t.stop());
    port.postMessage(message);port.close();panel.close();panel.remove();active=false;
  };
  const revoke=()=>{if(!canRecordMusic())finish(denied)};
  window.addEventListener('tribo:media-policy',revoke);
  const observer=new MutationObserver(()=>{if(!frame.isConnected)finish({cancel:true})});
  observer.observe(document.body,{subtree:true,childList:true});
  port.onmessage=e=>{if(e.data?.cancel)finish({cancel:true})};
  panel.oncancel=e=>{e.preventDefault();finish({cancel:true})};
  panel.querySelector('[data-cancel]').onclick=()=>finish({cancel:true});
  button.onclick=async()=>{
    if(recorder?.state==='recording'){button.disabled=true;recorder.stop();return}
    button.disabled=true;
    try{
      if(!await checkMusic()||finished)return finish(denied);
      stream=await navigator.mediaDevices.getUserMedia({audio:select.value?{deviceId:{exact:select.value}}:true});
      if(finished){stream.getTracks().forEach(t=>t.stop());return}
      const chunks=[];recorder=new MediaRecorder(stream);
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onerror=e=>finish({error:e.error?.message||'Falha ao gravar.'});
      recorder.onstop=()=>finish({blob:new Blob(chunks,{type:recorder.mimeType})});
      recorder.start(500);select.disabled=true;status.textContent=stream.getAudioTracks()[0].label;button.textContent='Parar e usar gravação';button.disabled=false;
      timer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},900000);
    }catch(error){finish({error:'Acesso ao microfone: '+error.name})}
  };
});
