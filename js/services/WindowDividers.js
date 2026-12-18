import {prefs,area,tileRect} from './WindowLayout.js';
import {globalEventBus as bus} from '../../../../paje-ui/js/core/EventBus.js';

export function bindDividers(manager){
  const bars=new Map();
  let active=null;
  function render(){
    const host=document.querySelector('.paje-windows');
    if(!host)return;
    const visible=manager.windows.filter(w=>!manager.overview&&w.space===manager.space&&!w.minimized&&!w.hidden);
    const tiles=visible.map(w=>w.tile).filter(Boolean);
    const ready=prefs.dividers&&prefs.snap&&!visible.some(w=>w.maximized);
    const has=side=>tiles.some(tile=>tile.endsWith(side));
    const a=area(), box=tileRect('top-left'), gap=prefs.gap;
    const midX=box.x+box.width+gap/2,midY=box.y+box.height+gap/2;
    const full=tiles.includes('left')||tiles.includes('right');
    const top=tiles.includes('top-left')&&tiles.includes('top-right');
    const bottom=tiles.includes('bottom-left')&&tiles.includes('bottom-right');
    const both=full||top&&bottom;
    bar('columns','horizontal',ready&&has('left')&&has('right')&&(both||top||bottom),
      midX-4,both||top?box.y:midY+gap/2,8,both?a.height-gap*2:top?box.height:tileRect('bottom-left').height);
    const horizontalPair=tiles.includes('top')&&tiles.includes('bottom');
    bar('rows','vertical',ready&&horizontalPair,box.x,midY-4,a.width-2*gap,8);
    for(const side of ['left','right']){
      const cell=tileRect(side);
      bar(side,'vertical',ready&&!horizontalPair&&(tiles.includes('top-'+side)||tiles.includes('top'))&&(tiles.includes('bottom-'+side)||tiles.includes('bottom')),
        cell.x,midY-4,cell.width,8);
    }
    function bar(id,key,show,x,y,width,height){
      let el=bars.get(id);
      if(!show){if(el&&el!==active)el.remove();return}
      if(!el){
        el=document.createElement('div');
        bars.set(id,el);
        el.className='tribo-divider';
        el.dataset.split=key;
        el.tabIndex=0;
        el.role='separator';
        el.setAttribute('aria-label',key==='horizontal'?'Colunas':'Linhas');
        el.setAttribute('aria-orientation',key==='horizontal'?'vertical':'horizontal');
        el.setAttribute('aria-valuemin','20');
        el.setAttribute('aria-valuemax','80');
        bind(el,key);
      }
      if(!el.isConnected)host.append(el);
      el.setAttribute('aria-valuenow',prefs[key]);
      Object.assign(el.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px',
        zIndex:Math.max(0,...visible.filter(w=>w.tile).map(w=>w.z))});
    }
  }
  function bind(el,key){
    const cols=key==='horizontal';
    function change(value,commit){
      const split={horizontal:prefs.horizontal,vertical:prefs.vertical,commit};
      split[key]=Math.max(20,Math.min(80,Math.round(value)));
      bus.emit('tribo:split',split);
    }
    let initial,last;
    el.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();
      initial=last=prefs[key];
      active=el;
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove=e=>{
      if(active!==el)return;
      const a=area(),gap=prefs.gap;
      const offset=cols?e.clientX-a.left-a.x:e.clientY-a.top-a.y;
      const next=Math.round(100*(offset-1.5*gap)/((cols?a.width:a.height)-3*gap));
      if(last!==next)change(last=next,false);
    };
    el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{
      if(active!==el)return;
      active=null;
      change(e.type==='pointercancel'?initial:last,true);
    };
    el.ondblclick=()=>change(50,true);
    el.onkeydown=e=>{
      if(!(cols?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown']).includes(e.key))return;
      e.preventDefault();
      change(prefs[key]+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1),true);
    };
  }
  bus.on('paje:windows',render);
  window.addEventListener('resize',render);
}
