import {appOrigin} from '/paje-ui/js/core/TriboOrigin.js';
const id='tribo-os--d433d4a086a6484da28c165dc90c0586';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function visit(manager,ready,frameFor,action,path){
  if(action==='terminal'&&location.protocol==='https:')throw Error('O Terminal requer a sessão local do Tribo.');
  const appId=action==='saci'?'web-saci':'terminal';
  let win=manager.open(appId);
  for(let i=0;i<90;i++){
    win??=manager.windows.find(w=>w.appId===appId);
    const frame=win&&frameFor(win);
    if(frame&&ready.has(frame)){
      return new Promise((resolve,reject)=>{
        const pair=new MessageChannel();
        const timer=setTimeout(()=>{pair.port1.close();reject(Error('O aplicativo não confirmou a pasta.'))},4000);
        pair.port1.onmessage=({data})=>{clearTimeout(timer);pair.port1.close();resolve(data)};
        frame.contentWindow.postMessage({type:'tribo:folder',path},new URL(frame.src).origin,[pair.port2]);
      });
    }
    await wait(100);
  }
  throw Error('Verifique a instalação do aplicativo e sua versão.');
}

export async function codeRequest(event,win,url,manager,ready,frameFor){
  const channel=event.ports[0];
  if(!channel)return;
  try{
    const {path,action,body}=event.data;
    if(win.appId!=='web-'+id||url.pathname!=='/app/'+id+'/index.html'||
       typeof path!=='string'||path.split('/')[0]!=='Projects'||path.length>2048||path&&path.split('/').some(x=>!x||/^[.@]|[\\\x00-\x1f]/.test(x)))throw Error('Origem ou pasta inválida.');
    if(['terminal','saci'].includes(action)){
      channel.postMessage(await visit(manager,ready,frameFor,action,path));return;
    }
    if(!['edit','operacoes'].includes(action)||path!==body?.path||location.protocol!=='https:'||
       url.origin!==appOrigin())throw Error('Operação não autorizada.');
    const result=await fetch('/api/workspace/code/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!result.ok)throw Error((await result.json()).detail||'Não foi possível gravar.');
    channel.postMessage({ok:true});
  }catch(e){channel.postMessage({error:e.message})}
  finally{channel.close()}
}
