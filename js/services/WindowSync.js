import {bindSession} from './DesktopSession.js';
import {bindSpaces} from './Spaces.js';
import {bindDividers} from './WindowDividers.js';
import {bindLayout,area,tileRect,prefs} from './WindowLayout.js';
import {globalEventBus as bus} from '../../../../paje-ui/js/core/EventBus.js';
// Only the kiosk creates window keys. Never transfer HTML, cookies or iframe URLs.
import {appById} from './AppRegistry.js';
import {desktopState} from './DesktopState.js';
const remote=location.protocol==='https:';
const clamp=n=>Math.min(1,Math.max(0,n));
function bounds(w){
  const a=area();
  return [(w.x-a.x)/a.width,(w.y-a.y)/a.height,w.width/a.width,w.height/a.height].map(clamp);
}
const shared=w=>(w.appId==='loja' || w.appId.startsWith('web-')) && !!w.url;
export function connect(manager,refresh){
  if(!['8445','8000'].includes(location.port))return;
  bindLayout(manager);
  bus.on('tribo:window-arrow',({id,direction,shift})=>{
    const w=manager.find(id);
    if(!w)return;
    if(remote&&w.remoteKey)send({op:'arrow',key:w.remoteKey,direction,shift});
    else manager.arrow(id,direction,shift);
  });
  bindDividers(manager);
  bindSpaces(manager);
  bus.on('tribo:space',({action,target=0,id})=>{
    const w=manager.find(id);
    if(remote&&(!id||w?.remoteKey)){
      send({op:'space',action,target,key:w?.remoteKey});
    }else{
      manager.changeSpace({action,target,key:id});
      if(!remote)publish();
    }
  });
  const memory=new Map();
  let writes=Promise.resolve();
  function persist(path,data){
    writes=writes.then(async()=>{
      const response=await fetch('/api/settings/controls/windows/'+path,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(!response.ok)throw Error('HTTP '+response.status);
    }).catch(error=>console.warn('Window settings',error.message));
  }
  if(!remote){
    fetch('/api/settings/controls/windows/geometry').then(r=>r.json()).then(entries=>{
      for(const [key,value] of Object.entries(entries))if(!memory.has(key))memory.set(key,value);
    }).catch(console.warn);
    bus.on('tribo:window-closing',w=>{
      if(!prefs.remember||!shared(w))return;
      const record={bounds:bounds(w),tile:w.tile||null};
      memory.set(w.appId,record);
      persist('geometry',{app:w.appId,...record});
    });
    bus.on('tribo:window-opening',w=>{
      const saved=memory.get(w.appId);
      if(prefs.remember&&saved)place(w,saved.bounds,prefs.snap?saved.tile:null);
    });
  }
  function applySplit({horizontal,vertical,commit}){
    if(horizontal!==prefs.horizontal||vertical!==prefs.vertical)
      bus.emit('tribo:windows-profile',{...prefs,horizontal,vertical});
    if(commit&&!remote)persist('split',{horizontal,vertical});
  }
  bus.on('tribo:split',data=>{
    applySplit(data);
    if(remote)send({op:'split',...data});
    else publish();
  });
  let profileVersion=0;
  let socket,previous='',timer,retry=1000,pending=Promise.resolve();
  const send=message=>{
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message));
  };
  window.addEventListener('tribo:notice-send',e=>send({op:'notice',notice:e.detail}));
  let receivingMode=false;
  if(remote)desktopState.subscribe('mode',()=>{
    if(!receivingMode)send({op:'mode',mode:desktopState.get('mode')});
  });
  let receivingTheme=false;
  if(remote) desktopState.subscribe('theme',()=>{
    if(!receivingTheme)send({op:'theme',theme:desktopState.get('theme')});
  });
  const channels=new Map();
  const deliver=(w,value)=>channels.get(w.id)?.postMessage(value);
  function remember(w,view){
    if(!view || JSON.stringify(w.view)===JSON.stringify(view))return;
    w.view=view;
    deliver(w,view);
  }
  window.addEventListener('message',event=>{
    if(event.data?.type!=='tribo:view-ready'||event.ports.length!==1)return;
    const w=manager.windows.find(item=>shared(item)&&
      document.querySelector('.paje-window[data-window="'+item.id+'"] iframe')?.contentWindow===event.source);
    if(!w||new URL(w.url,location.href).origin!==event.origin)return;
    const port=event.ports[0];
    channels.get(w.id)?.close();
    channels.set(w.id,port);
    port.onmessage=({data})=>{
      if(!manager.find(w.id)||!data||typeof data!=='object'||Array.isArray(data))return;
      if(JSON.stringify(data).length>4096||Object.values(data).some(v=>v!==null&&!['string','boolean','number'].includes(typeof v)))return;
      if(remote)send({op:'view',key:w.remoteKey,view:data});
      else {w.view=data;publish();}
    };
    if(w.view)deliver(w,w.view);
    else if(!remote)deliver(w,null);
  });
  function cleanup(){
    for(const [id,port] of channels)if(!manager.find(id)){port.close();channels.delete(id);}
  }
  function publish(force=false){
    cleanup();
    const rows=manager.windows.filter(shared).map(w=>({
      key:w.id,space:w.space,app:w.appId,view:w.view,bounds:bounds(w),tile:w.tile,min:w.minimized,max:w.maximized,z:w.z
    }));
    const data={op:'state',mode:desktopState.get('mode'),space:manager.space,count:manager.spaceCount,overview:manager.overview,horizontal:prefs.horizontal,vertical:prefs.vertical,theme:desktopState.get('theme'),rows,focus:rows.some(r=>r.key===manager.activeId)?manager.activeId:null};
    const json=JSON.stringify(data);
    if(force||json!==previous){send(data);previous=json;}
  }
  function place(w,b,tile){
    w.tile=tile||null;
    if(tile){Object.assign(w,tileRect(tile));return}
    const a=area();
    const width=Math.min(a.width,Math.max(240,b[2]*a.width));
    const height=Math.min(a.height,Math.max(150,b[3]*a.height));
    Object.assign(w,{width,height,x:a.x+Math.min(a.width-width,b[0]*a.width),y:a.y+Math.min(a.height-height,b[1]*a.height)});
  }
  function control({op,action,target,key,bounds:b,view,tile,horizontal,vertical,commit,direction,shift}){
    if(op==='space'){
      const w=manager.find(key);
      if(!key||(w&&shared(w)))manager.changeSpace({action,target,key});
      publish(true);return;
    }
    if(op==='split'){applySplit({horizontal,vertical,commit});publish();return}
    const w=manager.find(key);
    if(w && shared(w)&&appById(w.appId)){
      if(op==='arrow')manager.arrow(key,direction,shift);
      if(op==='view')remember(w,view);
      if(op==='bounds'&&!w.maximized){place(w,b,tile);manager.emit();}
      if(op==='min'&&!w.minimized)manager.toggleMinimize(key);
      if(op==='max')manager.toggleMaximize(key);
      if(op==='close')manager.close(key);
      if(op==='focus')manager.focus(key);
    }
    publish(true);
  }
  let lastFocus=null;
  async function reconcile({rows,focus,horizontal,vertical,space=0,count=2,overview=false}){
    if(horizontal&&vertical)applySplit({horizontal,vertical});
    if(rows.some(row=>!appById(row.app)))await refresh();
    manager.replaying=true;
    manager.space=space;
    manager.spaceCount=count;
    manager.overview=overview;
    try{
      for(const w of [...manager.windows]){
        if(w.remoteKey&&!rows.some(row=>row.key===w.remoteKey))manager.close(w.id);
      }
      for(const row of rows.sort((a,b)=>a.z-b.z)){
        if(!appById(row.app)?.openOnDevice)continue;
        let w=manager.windows.find(item=>item.remoteKey===row.key);
        if(!w){
          w=manager.open(row.app,{newWindow:true});
          w.remoteKey=row.key;
        }
        w.space=row.space??0;
        remember(w,row.view);
        if(!w.pendingBounds&&!w.restoringDrag)place(w,row.bounds,row.tile);
        w.sourceBounds=row.bounds;
        w.minimized=row.min;
        if(!w.restoringDrag)w.maximized=row.max;
        if(row.key===focus && (focus!==lastFocus||manager.active?.remoteKey)){
          w.z=++manager.topZ;
          manager.activeId=w.id;
        }
      }
      cleanup();
      if(!focus&&manager.active?.remoteKey)manager.activeId=null;
      lastFocus=focus;
      manager.emit();
    }finally{manager.replaying=false;}
  }
  if(remote){
    for(const [method,op] of Object.entries({focus:'focus',close:'close',toggleMaximize:'max',toggleMinimize:'min',move:'bounds',resize:'bounds',snap:'bounds'})){
      const original=manager[method].bind(manager);
      manager[method]=(id,...args)=>{
        const w=manager.find(id);
        if(!w?.remoteKey||manager.replaying)return original(id,...args);
        if(op==='bounds'){
          const result=original(id,...args);
          if(method==='resize'&&!result)return result;
          clearTimeout(w.pendingBounds);
          const next=bounds(w);
          if(method==='move'&&w.sourceBounds)next.splice(2,2,...w.sourceBounds.slice(2));
          w.pendingBounds=setTimeout(()=>{
            delete w.pendingBounds;
            send({op,key:w.remoteKey,bounds:next,tile:w.tile});
          },35);
          return result;
        }
        if(op==='focus'&&manager.activeId===id&&!w.minimized)return;
        send({op:op==='min'&&w.minimized?'focus':op,key:w.remoteKey});
      };
    }
    const restoreForDrag=manager.restoreForDrag.bind(manager);
    manager.restoreForDrag=(id,x,y)=>{
      const w=manager.find(id);
      if(!w?.remoteKey||manager.replaying)return restoreForDrag(id,x,y);
      if(socket?.readyState!==WebSocket.OPEN || !restoreForDrag(id,x,y))return false;
      send({op:'max',key:w.remoteKey});
      send({op:'bounds',key:w.remoteKey,bounds:bounds(w),tile:null});
      return true;
    };
    window.addEventListener('resize',()=>send({op:'snapshot'}));
  }else setInterval(()=>{if(socket?.readyState===1)publish();},100);
  function start(){
    socket=new WebSocket((remote?'wss://':'ws://')+location.host+'/api/tribo/windows');
    socket.onopen=()=>{
      const version=++profileVersion;
      fetch('/api/settings/controls/windows',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
        if(data&&version===profileVersion)bus.emit('tribo:windows-profile',data);
      }).catch(console.warn);
      retry=1000;window.dispatchEvent(new Event('tribo:policy-refresh'));window.dispatchEvent(new Event('tribo:notice-refresh'));};
    socket.onmessage=e=>{
      const data=JSON.parse(e.data);
      if(data.op===(remote?'state':'mode')&&['desktop','futurista'].includes(data.mode)&&desktopState.get('mode')!==data.mode){
        receivingMode=true;
        try{desktopState.set('mode',data.mode)}finally{receivingMode=false}
      }
      if(data.op==='windows'){window.dispatchEvent(new CustomEvent('tribo:split-saved',{detail:{horizontal:data.profile.horizontal,vertical:data.profile.vertical}}));profileVersion++;bus.emit('tribo:windows-profile',data.profile);return}
      if(data.op==='panel-policy'){window.dispatchEvent(new Event('tribo:policy-refresh'));return}
      if(data.op==='notice'){window.dispatchEvent(new CustomEvent('tribo:notice-receive',{detail:data.notice}));return;}
      if(data.op==='notifications'){window.dispatchEvent(new CustomEvent('tribo:notifications-profile',{detail:data.profile}));return;}
      if(data.op==='appearance'){window.dispatchEvent(new CustomEvent('tribo:appearance',{detail:data.profile}));return;}
      if(data.op==='fonts'){window.dispatchEvent(new Event('tribo:fonts'));return;}
      if(data.op===(remote?'state':'theme') && ['light','dark','high-contrast'].includes(data.theme)){
        if(desktopState.get('theme')!==data.theme){
          receivingTheme=true;
          try { desktopState.set('theme',data.theme); } finally { receivingTheme=false; }
        }
        if(!remote){publish(true);return;}
      }
      if(!remote)control(data);
      else if(data.op==='state')pending=pending.then(()=>reconcile(data)).catch(console.warn);
    };
    socket.onclose=()=>{
      if(remote)reconcile({rows:[],focus:null});
      setTimeout(start,retry);
      retry=Math.min(retry*2,15000);
    };
  }
  if(!remote)bindSession(manager,{shared,bounds,place,refresh});
  start();
}
