import {art} from './AppArt.js';
import {getLocale} from './PajeLocale.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { PajeToast } from '../../../../paje-ui/js/components/PajeToast.js';
import { appById, APPS } from './AppRegistry.js';
import { windows } from './WindowManager.js';

// Credencial efêmera entregue pelo quiosque no primeiro carregamento.
const launch = new URLSearchParams(location.hash.slice(1)).get('paje-local');
if (launch && /^\d{1,5}\.[a-f0-9]{64}$/.test(launch)) {
  sessionStorage.setItem('paje-local',launch);
  history.replaceState(null,'',location.pathname + location.search);
}
const [renderPort, renderKey] = (sessionStorage.getItem('paje-local') || '').split('.');
const renderOrigin = 'http://127.0.0.1:' + renderPort;

let loading;
export function graphicApps(){
  return loading??=refreshGraphics().finally(()=>{loading=null});
}
async function refreshGraphics(){
  const remote=location.protocol==='https:';
  if(!renderKey&&!remote)return;
  const response=await fetch('/api/loja/nativos',{cache:'no-store'});
  if(!response.ok)return;
  const products=(await response.json()).filter(p=>p.instalado && /^[a-z0-9][a-z0-9+_.-]*$/i.test(p.id));
  const ids=new Set(products.map(p=>'externo-'+p.id));
  let changed=false;
  for(let i=APPS.length-1;i>=0;i--){
    if(APPS[i].id.startsWith('externo-')&&!ids.has(APPS[i].id)){
      APPS.splice(i,1);changed=true;
    }
  }
  if(!remote&&!appById('terminal')){
    APPS.push({id:'terminal',name:'Terminal',subtitle:'Sessões e comandos',category:'sistema',tags:['shell','tmux','console'],icon:'terminal',logo:art('terminal'),accent:'#65be96',width:920,height:560,url:renderOrigin+'/terminal/'});
    changed=true;
  }
  for(const product of products){
    const id='externo-'+product.id;
    if(appById(id))continue;
    const entry={id,name:product.nome,subtitle:product.descricao||product.nome,category:product.id==='firefox'?'rede':'ferramentas',icon:'package',logo:art(id,product.nome),accent:'#34776b',width:980,height:720,multiWindow:product.id==='firefox'};
    if(remote)entry.openOnDevice=async()=>{
      try{
        const r=await fetch('/api/loja/apps/'+encodeURIComponent(id)+'/abrir',{method:'POST'});
        const result=await r.json();
        if(!r.ok||!result.opened)throw Error(result.detail||'Falha ao abrir.');
        PajeToast.show({type:'info',title:product.nome,message:'Aberto no computador.'});
      }catch(e){PajeToast.show({type:'error',title:product.nome,message:e.message})}
    };
    else entry.url=renderOrigin+'/?app='+encodeURIComponent(product.id);
    APPS.push(entry);changed=true;
  }
  if(changed){
    window.dispatchEvent(new Event('tribo:graphics-changed'));
    globalEventBus.emit('paje:nativos',{});
  }
}
export function authorizeGraphicFrame(frame,win){
  if(!renderKey||!frame||!win?.appId?.startsWith('externo-'))return;
  const app=appById(win.appId);
  if(!app||frame.src!==app.url||new URL(frame.src).origin!==renderOrigin)return;
  win.graphicStage='Conectando sessão gráfica';
  frame.contentWindow?.postMessage({type:'paje:autorizar',token:renderKey,theme:document.documentElement.dataset.theme,lang:getLocale()},renderOrigin);
}
window.addEventListener('message', event => {
  if (!renderKey || event.origin !== renderOrigin || !['paje:pedir-sessao','paje:tamanho-inicial','paje:terminal-minimo','paje:graphic-ready','paje:graphic-failed'].includes(event.data?.type)) return;
  const frame=[...document.querySelectorAll('.paje-windows iframe')].find(f=>f.contentWindow===event.source);
  if(!frame)return;
  const windowId=frame.closest('.paje-window')?.dataset.window, winRef=windows.find(windowId), app=appById(winRef?.appId);
  if(!app||frame.src!==app.url||app.id!==(event.data.program==='terminal'?'terminal':'externo-'+event.data.program))return;
  if(event.data.type==='paje:pedir-sessao'&&winRef?.openingGraphic){winRef.graphicStage='Solicitação recebida';}

  if(event.data.type==='paje:graphic-ready'){windows.graphicReady(windowId);return;}
  if(event.data.type==='paje:graphic-failed'){windows.graphicFailed(windowId,event.data.message||'Não foi possível abrir a aplicação.');return;}
  if (event.data.type==='paje:terminal-minimo' && app.id==='terminal') {
    const win=windows.find(frame.closest('.paje-window').dataset.window);
    if(win && !win.maximized) {
      const width=Math.min(innerWidth,Math.max(win.width,780));
      const height=Math.min(innerHeight-40,Math.max(win.height,540));
      windows.move(win.id,Math.max(0,Math.min(win.x,innerWidth-width)),Math.max(0,Math.min(win.y,innerHeight-height-40)));
      windows.resize(win.id,width,height);windows.emit();
    }
    return;
  }
  if (event.data.type==='paje:tamanho-inicial') {
    const element=frame.closest('.paje-window');
    const win=windows.find(element.dataset.window);
    const {width,height}=event.data;
    if (!win || win.maximized || win.initialNativeSize || !Number.isFinite(width) || !Number.isFinite(height) || width<=0 || height<=0) return;
    win.initialNativeSize=true;
    const bounds=element.getBoundingClientRect(), content=frame.getBoundingClientRect();
    windows.resize(win.id,Math.min(width+bounds.width-content.width,innerWidth-win.x),
      Math.min(height+bounds.height-content.height,innerHeight-win.y-40));
    windows.emit();
    // The existing client sends this only after creating a normal X window.
    // Older installed renderers can therefore use the same readiness gate.
    setTimeout(()=>windows.graphicReady(win.id),1200);
    return;
  }
  frame.contentWindow.postMessage({type:'paje:autorizar',token:renderKey,theme:document.documentElement.dataset.theme,lang:getLocale()},renderOrigin);
});

export async function handleGraphicAction(event) {
  const store = document.querySelector('iframe[src^="/loja/"]');
  if (store && event.source===store.contentWindow && event.origin===location.origin &&
      (event.data?.type==='saci:abrir-nativo' || (event.data?.type==='saci:abrir-web' && event.data.id==='firefox'))) {
    if(location.protocol==='https:'){
      try{
        const response=await fetch('/api/loja/apps/externo-'+encodeURIComponent(event.data.id)+'/abrir',{method:'POST'});
        const result=await response.json();
        if(!response.ok || !result.opened)throw Error(result.detail || 'Falha ao abrir o aplicativo.');
        PajeToast.show({type:'info',title:'Tribo',message:'Janela aberta.'});
      }catch(error){PajeToast.show({type:'error',title:'Tribo',message:error.message});}
      return true;
    }
    await graphicApps();
    const id = 'externo-'+event.data.id;
    if (appById(id)) { windows.open(id); return true; }
    if (event.data.type==='saci:abrir-nativo') { PajeToast.show({type:'info',title:'Aplicativo gráfico',message:'Reinicie a sessão do Tribo para abrir aplicativos gráficos.'}); return true; }
  }
  return false;
}

new MutationObserver(() => {
  const url = appById('terminal')?.url;
  for (const frame of document.querySelectorAll('.paje-windows iframe')) {
    if (frame.src === url) frame.contentWindow.postMessage({type:'paje:tema',theme:document.documentElement.dataset.theme,lang:getLocale()},renderOrigin);
  }
}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
