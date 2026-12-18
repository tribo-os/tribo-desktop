import {globalEventBus as bus} from '../../../../paje-ui/js/core/EventBus.js';
import {getLocale} from './PajeLocale.js';

const labels={
  pt:['Áreas de trabalho','Área','Adicionar área','Remover área','Concluído','Arraste uma janela para uma área acima','Nenhuma janela aberta'],
  en:['Workspaces','Space','Add workspace','Remove workspace','Done','Drag a window to a space above','No open windows'],
  es:['Escritorios','Escritorio','Añadir escritorio','Quitar escritorio','Listo','Arrastra una ventana a un escritorio arriba','No hay ventanas abiertas']
};
const send=(action,target=0,id)=>bus.emit('tribo:space',{action,target,id});
const node=(tag,cls,text)=>{
  const el=document.createElement(tag);
  el.className=cls;
  if(text)el.textContent=text;
  return el;
};

export function bindSpaces(manager){
  const host=document.querySelector('.paje-windows');
  const tray=document.querySelector('.paje-tray');
  if(!host||!tray)return;
  const toggle=node('button','paje-tray-btn');
  toggle.id='tribo-spaces';
  toggle.innerHTML='<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="16" height="6" rx="1.5"/><rect x="2" y="11" width="7" height="6" rx="1.5"/><rect x="11" y="11" width="7" height="6" rx="1.5"/></svg><span></span>';
  toggle.onclick=()=>send(manager.overview?'hide':'show');
  tray.prepend(toggle);
  const layer=node('div','space-overview');
  layer.tabIndex=-1;
  layer.hidden=true;
  host.append(layer);
  let signature='',drag=null;
  function render(){
    const t=labels[getLocale().slice(0,2)]||labels.pt;
    const name=i=>t[1]+' '+(i+1);
    toggle.title=t[0]+' · Super + Ctrl + ↑';
    toggle.lastChild.textContent=manager.space+1;
    toggle.setAttribute('aria-expanded',String(manager.overview));
    host.classList.toggle('space-mode',manager.overview);
    layer.hidden=!manager.overview;
    if(!manager.overview){
      signature='';
      drag=null;
      layer.replaceChildren();
      return;
    }
    const items=manager.windows.filter(w=>!w.openingGraphic);
    const width=host.clientWidth,height=host.clientHeight;
    const next=JSON.stringify([width,height,t[0],manager.space,manager.spaceCount,items.map(w=>[w.id,w.title,w.space,w.width,w.height,w.maximized])]);
    if(signature===next||drag)return;
    signature=next;
    layer.replaceChildren();
    layer.focus({preventScroll:true});
    const rail=node('div','space-rail');
    layer.append(rail);
    for(let i=0;i<manager.spaceCount;i++){
      const slot=node('div','space-slot');
      slot.dataset.space=i;
      const select=node('button','space-select');
      select.setAttribute('aria-pressed',String(i===manager.space));
      select.onclick=()=>send('select',i);
      const miniature=node('span','space-mini');
      for(const w of items.filter(w=>w.space===i)){
        const box=node('i','');
        Object.assign(box.style,{left:(w.maximized?0:w.x/width*100)+'%',top:(w.maximized?0:w.y/height*100)+'%',
          width:(w.maximized?100:w.width/width*100)+'%',height:(w.maximized?100:w.height/height*100)+'%'});
        miniature.append(box);
      }
      select.append(miniature,node('span','',name(i)+' · '+miniature.childElementCount));
      slot.append(select);
      if(manager.spaceCount>1){
        const remove=node('button','space-remove','×');
        remove.title=t[3]+' · '+name(i);
        remove.onclick=()=>send('remove',i);
        slot.append(remove);
      }
      rail.append(slot);
    }
    const add=node('button','space-add','+');
    add.title=t[2];add.disabled=manager.spaceCount>=8;
    add.onclick=()=>send('add');
    const done=node('button','space-done',t[4]);
    done.onclick=()=>send('hide');
    rail.append(add,done);
    layer.append(node('div','space-help',items.length?t[5]:t[6]));
    const cols=Math.max(1,Math.ceil(Math.sqrt(items.length*width/(Math.max(180,height-245)*1.65))));
    const columns=Math.min(items.length||1,cols);
    const rows=Math.ceil(items.length/columns)||1;
    const cw=(width-40)/columns,ch=Math.max(90,height-254)/rows;
    items.forEach((w,index)=>{
      const frame=host.querySelector('[data-window="'+w.id+'"]');
      if(!frame)return;
      const scale=Math.max(.03,Math.min(1,(cw-28)/frame.offsetWidth,(ch-48)/frame.offsetHeight));
      const x=20+cw*(index%columns)+(cw-frame.offsetWidth*scale)/2;
      const y=150+Math.floor(index/columns)*ch+(ch-36-frame.offsetHeight*scale)/2;
      frame.style.setProperty('--space-transform','translate('+x+'px,'+y+'px) scale('+scale+')');
      const button=node('button','space-card');
      button.dataset.card=w.id;
      button.append(node('span','',name(w.space)+' · '+w.title));
      Object.assign(button.style,{left:x+'px',top:y+'px',width:frame.offsetWidth*scale+'px',height:frame.offsetHeight*scale+'px'});
      button.onclick=e=>{if(!e.detail)send('activate',0,w.id)};
      button.onpointerdown=e=>{
        if(e.button!==0||drag)return;
        button.setPointerCapture(e.pointerId);
        drag={x:e.clientX,y:e.clientY};
      };
      button.onpointermove=e=>{
        if(!drag||!button.hasPointerCapture(e.pointerId))return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(Math.hypot(dx,dy)<5&&!drag.moved)return;
        drag.moved=true;
        button.classList.add('dragging');
        button.style.translate=dx+'px '+dy+'px';
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.space-slot');
        for(const slot of rail.querySelectorAll('.space-slot'))slot.classList.toggle('drop',target===slot);
      };
      button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
        if(!drag)return;
        const moved=drag.moved;
        drag=null;
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.space-slot');
        if(e.type==='pointerup'){
          if(!moved)send('activate',0,w.id);
          else if(target)send('move',Number(target.dataset.space),w.id);
        }
        signature='';render();
      };
      layer.append(button);
    });
  }
  document.addEventListener('keydown',e=>{
    if(manager.overview&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();send('hide')}
  },true);
  window.addEventListener('resize',render);
  bus.on('paje:windows',render);
  render();
}
