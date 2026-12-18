import {notificationDefaults,paint} from '/paje-ui/js/components/PajeToast.js';
import {globalEventBus} from '/paje-ui/js/core/EventBus.js';

const endpoint='/api/settings/controls/notifications';
const text=(value,max)=>typeof value==='string'?value.slice(0,max):'';
const send=detail=>window.dispatchEvent(new CustomEvent('tribo:notice-send',{detail}));
const locked=()=>document.querySelector('dialog.session-lock[open],dialog[open] iframe[title="Tribo OS"]');

function testProfile(raw){
  if(typeof raw!=='string'||raw.length>600)return;
  let value;
  try{value=JSON.parse(raw)}catch{return}
  if(!/^(top|middle|bottom)-(left|center|right)$/.test(value?.position))return;
  if(!['timer','close','confirm'].includes(value.mode)||!['none','slide','fade'].includes(value.animation))return;
  if(!Number.isInteger(value.seconds)||value.seconds<1||value.seconds>60)return;
  const colors=notificationDefaults().colors;
  for(const key of Object.keys(colors)){
    const hex=value.colors?.[key];
    if(typeof hex==='string'&&/^#[a-f0-9]{6}$/i.test(hex))colors[key]=hex;
  }
  return {position:value.position,animation:value.animation,mode:value.mode,seconds:value.seconds,colors};
}

export function startNotifications(manager){
  const stack=document.createElement('div');
  stack.className='paje-toast-container';
  document.body.append(stack);
  const items=new Map();
  let profile=notificationDefaults(),version=0;
  function configure(data){
    version++;
    profile=data;
    stack.dataset.position=profile.position;
    stack.dataset.animation=profile.animation;
    for(const item of items.values())if(item.card&&!item.test)paint(item.card,profile.colors);
  }
  async function refresh(){
    const current=++version;
    try{
      const response=await fetch(endpoint,{cache:'no-store'});
      if(!response.ok)return;
      const next=await response.json();
      if(current===version)configure(next);
    }catch(error){console.warn('Tribo · notifications',error.message)}
  }
  function remove(id,result,broadcast){
    const item=items.get(id);
    if(!item||item.closing)return;
    const stack=item.container;
    const animation=(item.test||profile).animation;
    item.closing=true;
    if(broadcast)send({action:'dismiss',id,result});
    item.card?.stop?.();
    const finish=()=>{
      const animate=animation==='slide'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
      const before=animate?[...stack.children].map(c=>[c,c.getBoundingClientRect().top]):[];
      item.dialog?.close();item.dialog?.remove();item.card?.remove();
      items.delete(id);
      pump();
      if(stack.dataset.testPosition&&!stack.childElementCount)stack.remove();
      for(const [card,y] of before){
        if(!card.isConnected)continue;
        const dy=y-card.getBoundingClientRect().top;
        if(dy)card.animate([{translate:'0 '+dy+'px'},{translate:'0 0'}],{duration:180,easing:'ease-out'});
      }
      item.reply?.(result);
    };
    if(item.dialog||!item.card||animation==='none'||matchMedia('(prefers-reduced-motion: reduce)').matches)return finish();
    item.card.classList.add('leaving');
    setTimeout(finish,180);
  }
  function pump(){
    if(locked())return;
    const limit=Math.max(1,Math.min(4,Math.floor((innerHeight-145)/128)));

    for(const item of items.values()){
      if(item.card||item.closing)continue;
      const {data,container:stack}=item;
      stack.style.setProperty('--notice-count',String(limit));
      if(data.modal){
        if(document.querySelector('dialog.tribo-notice-modal[open]'))continue;
        const dlg=item.dialog=document.createElement('dialog');
        dlg.className='tribo-notice-modal';
        dlg.setAttribute('aria-label',data.title||data.source);
        dlg.oncancel=e=>{e.preventDefault();remove(data.id,false,true)};
        document.body.append(dlg);
      }else if(stack.childElementCount>=limit)continue;
      const card=item.card=document.createElement('paje-toast');
      (item.dialog||stack).append(card);
      if(!item.dialog)stack.dataset.animation=(item.test||profile).animation;
      card.draw(data,item.test||profile,result=>remove(data.id,result,true));
      item.dialog?.showModal();
    }
  }
  function receive(input,source,modal,reply,remoteId){
    if(locked()||items.size>=50){reply?.(false);return}
    const id=remoteId||crypto.randomUUID();
    if(items.has(id))return;
    const data={action:'show',id,source:text(source,70),modal,
      title:text(input.title,120),message:text(input.message,900),
      type:['success','info','warning','error'].includes(input.type)?input.type:'info'};
    if(['confirm','close','timer'].includes(input.mode))data.mode=input.mode;
    if(input.duration===0&&!data.mode)data.mode='close';
    if(Number.isInteger(input.duration)&&input.duration>0)data.duration=Math.max(1000,Math.min(60000,input.duration));
    const test=testProfile(input.testProfile);
    let container=stack;
    if(test){
      data.testProfile=JSON.stringify(test);
      if(!modal&&test.position!==profile.position){
        container=document.querySelector('.paje-toast-container[data-test-position="'+test.position+'"]');
        if(!container){
          container=document.createElement('div');
          container.className='paje-toast-container';
          container.dataset.testPosition=container.dataset.position=test.position;
          document.body.append(container);
        }
      }
    }
    items.set(id,{data,reply,test,container});
    if(!remoteId)send(data);
    pump();
  }
  configure(profile);
  for(const topic of ['tribo:notify','tribo:modal']){
    globalEventBus.on(topic,(options={})=>{
      if(!options||typeof options!=='object')return;
      receive(options,'Tribo OS',topic==='tribo:modal',typeof options.onResult==='function'?options.onResult:null);
    });
  }
  window.addEventListener('message',event=>{
    const msg=event.data;
    if(msg?.type!=='tribo:notice'||!['tribo:notify','tribo:modal'].includes(msg.topic)||!msg.options)return;
    const win=manager.windows.find(w=>document.querySelector('.paje-window[data-window="'+w.id+'"] iframe')?.contentWindow===event.source);
    if(!win?.url||new URL(win.url,location.href).origin!==event.origin)return;
    const port=event.ports[0];
    receive(msg.options,win.title,msg.topic==='tribo:modal',port?result=>{port.postMessage(result);port.close()}:null);
  });
  window.addEventListener('tribo:notice-receive',({detail:d})=>{
    if(d.action==='dismiss')remove(d.id,d.result===true,false);
    else if(d.action==='show')receive(d,d.source,d.modal===true,null,d.id);
  });
  window.addEventListener('tribo:notifications-profile',e=>configure(e.detail));
  window.addEventListener('tribo:notice-refresh',refresh);
  window.addEventListener('resize',pump);
  new MutationObserver(()=>{
    if(locked())for(const id of [...items.keys()])remove(id,false,false);
  }).observe(document.body,{subtree:true,attributeFilter:['open']});
  if(!['8000','8445'].includes(location.port))refresh();
}
