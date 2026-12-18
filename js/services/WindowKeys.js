import {globalEventBus as bus} from '../../../../paje-ui/js/core/EventBus.js';

export function bindArrows(doc,manager,id,launch){
  let alone=false;
  const superKey=e=>e.key==='Meta'||e.key==='Super'||e.code==='MetaLeft'||e.code==='MetaRight';
  doc.addEventListener('keydown',event=>{
    if(superKey(event)){
      if(!event.repeat)alone=!event.shiftKey&&!event.ctrlKey&&!event.altKey;
      return;
    }
    alone=false;
    if(!event.metaKey&&!event.getModifierState('OS')&&!event.getModifierState('Super'))return;
    if(event.ctrlKey&&!event.altKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      if(document.querySelector('dialog[open]')||doc.querySelector('dialog[open]'))return;
      event.preventDefault();event.stopPropagation();
      if(event.repeat)return;
      if(event.key==='ArrowUp'||event.key==='ArrowDown'){
        bus.emit('tribo:space',{action:event.key==='ArrowUp'?'show':'hide'});
      }else{
        const target=manager.space+(event.key==='ArrowLeft'?-1:1);
        if(target>=0&&target<manager.spaceCount)bus.emit('tribo:space',{action:'select',target});
      }
      return;
    }
    if(event.altKey||event.ctrlKey||!/^Arrow(Left|Right|Up|Down)$/.test(event.key))return;
    if(document.querySelector('dialog[open]')||doc.querySelector('dialog[open]'))return;
    const key=id||manager.activeId;
    if(!key)return;
    event.preventDefault();
    event.stopPropagation();
    if(!event.repeat)bus.emit('tribo:window-arrow',{id:key,direction:event.key.slice(5).toLowerCase(),shift:event.shiftKey});
  },true);
  doc.addEventListener('keyup',event=>{
    if(!superKey(event))return;
    if(alone&&!document.querySelector('dialog[open]'))launch?.();
    alone=false;
  },true);
  doc.defaultView.addEventListener('blur',()=>{alone=false});
}
