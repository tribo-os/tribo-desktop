import {desktopState} from './DesktopState.js';
import {globalEventBus as bus} from '../../../../paje-ui/js/core/EventBus.js';
import {prefs} from './WindowLayout.js';
import {appById} from './AppRegistry.js';

const url='/api/settings/controls/windows/session';

export function bindSession(manager,{shared,bounds,place,refresh}){
  let ready=false,last='',busy=false,retryAt=0;
  function snapshot(){
    const windows=manager.windows.filter(shared).sort((a,b)=>a.z-b.z).map(w=>({
      app:w.appId,space:w.space,bounds:bounds(w).map(n=>Number(n.toFixed(6))),
      tile:w.tile||null,minimized:w.minimized,maximized:w.maximized,focused:w.id===manager.activeId
    }));
    return JSON.stringify({count:manager.spaceCount,space:manager.space,windows});
  }

  async function save(){
    if(!prefs.restoreSession){last='';return}
    if(!ready||busy||Date.now()<retryAt)return;
    const body=snapshot();
    if(last===body)return;
    busy=true;
    try{
      const result=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true});
      if(!result.ok)throw Error('HTTP '+result.status);
      if((await result.json()).saved&&prefs.restoreSession)last=body;
    }catch(error){
      retryAt=Date.now()+5000;
      console.warn('Tribo · salvar sessão',error.message);
    }finally{busy=false}
  }

  function restore(session){
    manager.spaceCount=session.count;
    let focus=null;
    const used=new Set();
    for(const row of session.windows){
      const app=appById(row.app);
      if(!app?.url||!(row.app==='loja'||row.app.startsWith('web-')))continue;
      const w=manager.windows.find(item=>item.appId===row.app&&!used.has(item))
        ||manager.open(row.app,{newWindow:true});
      if(!w||used.has(w))continue;
      used.add(w);
      place(w,row.bounds,row.tile);
      Object.assign(w,{space:row.space,minimized:row.minimized,maximized:row.maximized,z:++manager.topZ});
      if(row.focused&&row.space===session.space&&!row.minimized)focus=w;
    }
    manager.space=session.space;
    manager.activeId=focus?.id||manager.windows.filter(w=>w.space===session.space&&!w.minimized)
      .sort((a,b)=>b.z-a.z)[0]?.id||null;
    manager.emit();
  }

  async function start(){
    try{
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const {preferences,session,startup}=await response.json();
      bus.emit('tribo:windows-profile',preferences);
      if(preferences.restoreSession&&session){
        if(session.windows.some(w=>!appById(w.app)))await refresh();
        restore(session);
      }
      desktopState.set('mode',startup==='root'?'futurista':'desktop');
      ready=true;
      bus.emit('tribo:session-restored',{});
      setInterval(save,400);
      window.addEventListener('pagehide',save);
      bus.on('tribo:windows-profile',()=>queueMicrotask(save));
      save();
    }catch(error){
      console.warn('Tribo · restaurar sessão',error.message);
      setTimeout(start,5000);
    }
  }
  start();
}
