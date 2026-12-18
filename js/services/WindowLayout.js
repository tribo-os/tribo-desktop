import {globalEventBus as bus} from '../../../../paje-ui/js/core/EventBus.js';

export const prefs={remember:true,dividers:true,horizontal:50,vertical:50,focus:'click',double:'maximize',opening:'cascade',buttons:'left',snap:true,preview:true,corners:true,gap:8};

let probe;
export function area(){
  const layer=document.querySelector('.paje-windows');
  const rect=layer?.getBoundingClientRect();
  if(!probe?.isConnected){
    probe=document.createElement('span');
    probe.style.cssText='position:absolute;visibility:hidden;pointer-events:none;inset:var(--dock-top,0px) var(--dock-right,0px) var(--dock-bottom,0px) var(--dock-left,0px)';
    (layer||document.body).append(probe);
  }
  const css=getComputedStyle(probe);
  const inset=side=>parseFloat(css[side])||0;
  const x=inset('left'), y=inset('top');
  return {x,y,top:rect?.top||0,left:rect?.left||0,
    width:(rect?.width||innerWidth)-x-inset('right'),
    height:(rect?.height||innerHeight)-y-inset('bottom')};
}

export function tileRect(tile){
  const a=area(), gap=prefs.gap;
  const half=tile.includes('-');
  const usable=a.width-3*gap, rows=a.height-3*gap;
  const left=Math.round(usable*prefs.horizontal/100);
  const top=Math.round(rows*prefs.vertical/100);
  if(tile==='top'||tile==='bottom'){
    return {x:a.x+gap,y:a.y+gap+(tile==='bottom'?top+gap:0),
      width:usable+gap,height:tile==='top'?top:rows-top};
  }
  const right=tile.endsWith('right'), bottom=tile.startsWith('bottom');
  return {width:right?usable-left:left,height:half?(bottom?rows-top:top):rows+gap,
    x:a.x+gap+(right?left+gap:0),y:a.y+gap+(bottom?top+gap:0)};
}

export function edge(x,y){
  if(!prefs.snap)return '';
  const a=area();
  const dx=x-a.left-a.x,dy=y-a.top-a.y;
  const side=dx<=18?'left':dx>=a.width-18?'right':'';
  const row=dy<=18?'top':dy>=a.height-18?'bottom':'';
  if(prefs.corners){
    const nearX=dx<=72?'left':dx>=a.width-72?'right':'';
    const nearY=dy<=72?'top':dy>=a.height-72?'bottom':'';
    if((side||row)&&nearX&&nearY)return nearY+'-'+nearX;
  }
  if(side)return side;
  if(row==='top'&&Math.abs(dx-a.width/2)<=a.width*.15)return 'max';
  return row;
}

export function preview(tile){
  document.getElementById('tribo-tile-hint')?.remove();
  if(!tile||!prefs.preview)return;
  const box=tile==='max'?area():tileRect(tile);
  const hint=document.createElement('div');
  hint.id='tribo-tile-hint';
  Object.assign(hint.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'});
  document.querySelector('.paje-windows').append(hint);
}

export function bindLayout(manager){
  function reflow(){
    for(const w of manager.windows)if(w.tile)Object.assign(w,tileRect(w.tile));
    manager.emit();
  }
  bus.on('tribo:windows-profile',data=>{
    Object.assign(prefs,data);
    document.documentElement.dataset.windowButtons=prefs.buttons;
    reflow();
  });
  area();
  const observer=new ResizeObserver(()=>{
    if(manager.windows.some(w=>w.tile&&!w.maximized))reflow();
  });
  observer.observe(probe);
  window.addEventListener('resize',reflow);
}
