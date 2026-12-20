import {codeRequest} from './CodeBridge.js';
// Only Saci may request a launch. The calling frame never chooses its destination.
import {fileAssociations,setEpubDefault} from './FileAssociations.js';
const reader='tribo-os--3bd718f5e91b4ce397db725d33ae1f48';
const settings='/app/paje/configuracoes/index.html';
const frameFor=win=>document.querySelector('.paje-window[data-window="'+win.id+'"] iframe');
import {appOrigin} from '/paje-ui/js/core/TriboOrigin.js';
const post=(frame,data)=>frame.contentWindow.postMessage(data,new URL(frame.src).origin);
const ready=new WeakSet();
const pending=new WeakMap();

export function bindFiles(manager,refresh,bus){
  function invalidate(){
    for(const w of manager.windows.filter(w=>w.appId==='web-saci')){
      const frame=frameFor(w);
      if(frame)post(frame,{type:'tribo:associations-changed'});
    }
  }
  bus.on('tribo:catalog-changed',invalidate);
  window.addEventListener('message',async event=>{
    const kind=event.data?.type;
    if(!['tribo:code','tribo:save-text','tribo:associations-changed','tribo:files-ready','tribo:file-request','tribo:epub-default','paje:trash-changed'].includes(kind))return;
    const w=manager.windows.find(w=>frameFor(w)?.contentWindow===event.source);
    if(!w)return;
    const frame=frameFor(w), url=new URL(frame.src);
    if(url.origin!==event.origin)return;
    if(kind==='paje:trash-changed'){
      if(w.appId==='web-saci' && url.origin===appOrigin() &&
        ['/app/saci/index.html','/live/app/saci/index.html'].includes(url.pathname)){
        bus.emit('paje:trash-changed');
      }
      return;
    }
    if(kind==='tribo:code')return codeRequest(event,w,url,manager,ready,frameFor);
    if(kind==='tribo:save-text'){
      const port=event.ports[0];
      if(!port||location.protocol!=='https:'||w.appId!=='web-tribo-os--745f573323af47c3b08c627032592b34'||
        url.origin!==appOrigin()||url.pathname!=='/app/tribo-os--745f573323af47c3b08c627032592b34/index.html')return;
      try{
        const response=await fetch('/api/workspace/text',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event.data.payload)});
        const data=await response.json();
        port.postMessage({ok:response.ok,status:response.status,detail:data.detail});
      }catch(e){port.postMessage({ok:false,detail:e.message})}
      finally{port.close()}
      return;
    }
    if(kind==='tribo:associations-changed'){
      if(url.origin===location.origin&&url.pathname===settings)invalidate();
      return;
    }
    if(kind==='tribo:epub-default'){
      const port=event.ports[0];
      if(!port||w.appId!=='web-'+reader||url.origin!==appOrigin()||url.pathname!=='/app/'+reader+'/index.html')return;
      const answer=event.data.answer;
      if(answer!==null&&typeof answer!=='boolean'){port.close();return;}
      try{
        const result=await setEpubDefault(answer);
        if(result.state==='default')invalidate();
        port.postMessage(result);
      }catch(error){port.postMessage({error:error.message})}
      finally{port.close()}
      return;
    }
    if(kind==='tribo:files-ready'){
      ready.add(frame);
      pending.get(frame)?.();
      return;
    }
    const port=event.ports[0];
    if(!port||w.appId!=='web-saci'||url.pathname!=='/app/saci/index.html')return;
    try{
      const {types}=await fileAssociations();
      const path=event.data.path;
      if(path===undefined)return port.postMessage({types});
      if(typeof path!=='string'||!path||path.length>2048||path.startsWith('@')||path.split('/').some(s=>!s||s.startsWith('.')))throw Error('Selecione um arquivo do Workspace.');
      const name=path.split('/').pop(), ext=name.includes('.')?name.split('.').pop().toLowerCase():'';
      const match=Object.entries(types).find(([,info])=>info.extensions.includes(ext));
      if(!match?.[1].handler)throw Error('Nenhum aplicativo instalado para este formato. Use a prévia no painel F7.');
      const [mime,{handler}]=match;
      await refresh();
      const id='web-'+handler;
      let win=manager.open(id);
      if(!win&&location.protocol==='https:'){
        for(let i=0;i<100&&!win;i++){
          await new Promise(done=>setTimeout(done,100));
          win=manager.windows.find(item=>item.appId===id);
        }
      }
      if(!win)throw Error('O desktop não abriu o aplicativo.');
      await new Promise(requestAnimationFrame);
      const target=frameFor(win);
      if(!target)throw Error('Janela indisponível.');
      if(!ready.has(target))await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{pending.delete(target);reject(Error('O aplicativo não confirmou a abertura de arquivos.'))},8000);
        pending.set(target,()=>{clearTimeout(timer);pending.delete(target);resolve()});
      });
      post(target,{type:'tribo:open-file',path,mime});
      port.postMessage({opened:true});
    }catch(error){port.postMessage({error:error.message})}
    finally{port.close()}
  });
}
