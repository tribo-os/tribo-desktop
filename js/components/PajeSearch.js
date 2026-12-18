import { APPS,NATIVE,appById } from '../services/AppRegistry.js';
import { windows } from '../services/WindowManager.js';
import { desktopState } from '../services/DesktopState.js';
import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { getLocale } from '../services/PajeLocale.js';

const icons={'web-saci':'files.svg',terminal:'terminal.svg','externo-firefox':'firefox.png','web-discos':'discos.svg',loja:'store.svg'};
const text={
 'pt-BR':{title:'Busca Tribo',placeholder:'Buscar aplicativos…',apps:'Aplicativos',empty:'Nenhum resultado',hint:'↑ ↓ navegar · Enter abrir · Esc fechar'},
 'en-US':{title:'Tribo Search',placeholder:'Search apps…',apps:'Apps',empty:'No results',hint:'↑ ↓ navigate · Enter open · Esc close'},
 'es-ES':{title:'Buscar en Tribo',placeholder:'Buscar aplicaciones…',apps:'Aplicaciones',empty:'Sin resultados',hint:'↑ ↓ navegar · Enter abrir · Esc cerrar'}
};
const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const recentKey='paje.search.recent';
class PajeSearch extends HTMLElement{
 connectedCallback(){
  this.hidden=true;this.results=[];this.selected=0;this.page=0;
  this.innerHTML=`<section class="paje-search-card" role="dialog" aria-modal="false" aria-label="Busca Tribo"><header><div class="paje-search-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></div><input type="search" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-controls="paje-search-list" aria-expanded="false"><button type="button" data-close aria-label="Fechar">Esc</button></header><div id="paje-search-list" role="listbox"></div><div class="paje-search-pagination"><button type="button" data-page="prev" aria-label="Página anterior">‹</button><div data-dots></div><button type="button" data-page="next" aria-label="Próxima página">›</button></div><footer><strong data-title></strong><span data-hint></span></footer></section>`;
  this.input=this.querySelector('input');this.list=this.querySelector('#paje-search-list');
  this.input.oninput=()=>{this.selected=0;this.page=0;this.draw();};
  this.querySelector('[data-close]').onclick=()=>this.close();
  this.input.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.close();return;}
   if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown'].includes(e.key)){
    if(['ArrowLeft','ArrowRight'].includes(e.key)&&this.input.value&&!e.altKey)return;
    e.preventDefault();const delta={ArrowUp:-this.columns,ArrowDown:this.columns,ArrowLeft:-1,ArrowRight:1,PageUp:-this.pageSize,PageDown:this.pageSize}[e.key];
    if(this.results.length){this.selected=Math.max(0,Math.min(this.results.length-1,this.selected+delta));this.page=Math.floor(this.selected/this.pageSize);this.renderGrid();}return;
   }
   if(e.key==='Enter'){e.preventDefault();this.activate(this.results[this.selected]);}
  });
  this.addEventListener('pointerdown',e=>{if(e.target===this)this.close();});
  this.querySelector('[data-page="prev"]').onclick=()=>this.changePage(-1);
  this.querySelector('[data-page="next"]').onclick=()=>this.changePage(1);
  let start=null;
  this.list.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY}});
  this.list.addEventListener('pointerup',e=>{if(start&&Math.abs(e.clientX-start.x)>85&&Math.abs(e.clientY-start.y)<70){this.changePage(e.clientX<start.x?1:-1);}start=null;});
  this.list.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>25&&Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Date.now()-(this.lastWheel||0)>300){e.preventDefault();this.lastWheel=Date.now();this.changePage(e.deltaX>0?1:-1);}}, {passive:false});
  window.addEventListener('resize',()=>{if(!this.hidden){this.page=0;this.selected=0;this.draw();}});

  window.addEventListener('paje:search-toggle',()=>this.hidden?this.open():this.close());
  window.addEventListener('paje:search-close',()=>this.close());
  window.addEventListener('paje:locale-change',()=>{if(!this.hidden)this.draw();});
  globalEventBus.on('paje:nativos',()=>{if(!this.hidden)this.draw();});
 }
 open(){window.dispatchEvent(new Event('tribo:refresh-apps'));desktopState.set('launcherOpen',false);this.hidden=false;this.input.value='';this.selected=0;this.page=0;this.draw();this.input.setAttribute('aria-expanded','true');this.input.focus();}
 close(){this.hidden=true;this.input.setAttribute('aria-expanded','false');this.input.removeAttribute('aria-activedescendant');}
 readRecent(){try{return JSON.parse(localStorage.getItem(recentKey)||'[]').filter(id=>typeof id==='string').slice(0,6)}catch{return[]}}
 remember(id){try{localStorage.setItem(recentKey,JSON.stringify([id,...this.readRecent().filter(v=>v!==id)].slice(0,6)))}catch{}}
 openApp(id){if(id==='externo-firefox'&&!appById(id)){document.querySelector('paje-panel')?.openDockApp(id);return;}windows.open(id);}
 candidates(){
  const t=text[getLocale()]||text['pt-BR'],apps=[...APPS,...NATIVE];

  const list=apps.map(app=>({id:app.id,label:app.name,detail:app.subtitle||app.category||t.apps,group:t.apps,type:'apps',terms:[app.category,...(app.tags||[])],icon:app.logo||(icons[app.id]&&'/app/paje/icons/system/apps/'+icons[app.id]),symbol:app.icon||'package',run:()=>this.openApp(app.id),remember:true}));
  return list;
 }
 draw(){
  const t=text[getLocale()]||text['pt-BR'];this.input.placeholder=t.placeholder;this.querySelector('[data-title]').textContent=t.title;this.querySelector('[data-hint]').textContent=t.hint;
  this.columns=Math.min(8,Math.max(2,Math.floor((innerWidth-100)/155)));
  const rows=Math.max(2,Math.min(4,Math.floor((innerHeight-230)/140)));
  this.pageSize=this.columns*rows;this.list.style.setProperty('--search-columns',this.columns);
  const query=norm(this.input.value).trim(),all=this.candidates(),recent=this.readRecent();
  if(query){
   const words=query.split(/\s+/);
   this.results=all.map(item=>{const name=norm(item.label),hay=norm([item.label,item.detail,...(item.terms||[])].join(' '));return {item,score:words.every(w=>hay.includes(w))?(name===query?100:name.startsWith(query)?80:name.includes(query)?60:30):0}}).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.item.label.localeCompare(b.item.label)).map(x=>x.item);
  }else{
   const filtered=all,preferred=[...new Set([...recent,...desktopState.get('dockPinned')])].map(id=>filtered.find(a=>a.id===id)).filter(Boolean);
   this.results=[...preferred,...filtered.filter(item=>!preferred.includes(item))];
  }
  this.selected=Math.max(0,Math.min(this.selected,Math.max(0,this.results.length-1)));this.page=Math.min(this.page,Math.max(0,Math.ceil(this.results.length/this.pageSize)-1));this.renderGrid();
 }
 changePage(delta){const pages=Math.max(1,Math.ceil(this.results.length/this.pageSize));const next=Math.max(0,Math.min(pages-1,this.page+delta));if(next===this.page)return;this.page=next;this.selected=this.page*this.pageSize;this.renderGrid();}
 renderGrid(){
  const t=text[getLocale()]||text['pt-BR'];this.list.replaceChildren();
  const start=this.page*this.pageSize,pages=Math.max(1,Math.ceil(this.results.length/this.pageSize)),dots=this.querySelector('[data-dots]');dots.replaceChildren();
  for(let page=0;page<pages;page++){const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','Página '+(page+1));dot.setAttribute('aria-current',String(page===this.page));dot.onclick=()=>{this.page=page;this.selected=page*this.pageSize;this.renderGrid()};dots.append(dot);}
  this.querySelector('[data-page="prev"]').disabled=this.page===0;this.querySelector('[data-page="next"]').disabled=this.page+1>=pages;
  if(!this.results.length){const node=document.createElement('div');node.className='paje-search-empty';node.textContent=t.empty;this.list.append(node);return;}
  for(const [index,item] of this.results.slice(start,start+this.pageSize).entries()){
   const i=start+index,button=document.createElement('button');button.type='button';button.role='option';button.id='paje-search-result-'+i;button.dataset.index=i;button.className='paje-search-result';button.tabIndex=-1;
   const art=document.createElement('span');art.className='paje-search-art';
   if(item.icon){const img=document.createElement('img');img.src=item.icon;img.alt='';art.append(img);}else{const icon=document.createElement('paje-symbol');icon.setAttribute('name',item.symbol||'package');icon.setAttribute('size','38');art.append(icon);}
   const labels=document.createElement('span');labels.className='paje-search-label';const name=document.createElement('strong'),detail=document.createElement('small');name.textContent=item.label;detail.textContent=item.detail;labels.append(name,detail);
   button.append(art,labels);button.onclick=()=>this.activate(item);button.onpointermove=()=>{if(this.selected!==i){this.selected=i;this.paintSelection(false)}};this.list.append(button);
  }
  this.paintSelection(false);
 }
 paintSelection(scroll){
  for(const node of this.list.querySelectorAll('[role="option"]')){const i=Number(node.dataset.index);node.setAttribute('aria-selected',String(i===this.selected));if(i===this.selected){this.input.setAttribute('aria-activedescendant',node.id);if(scroll)node.scrollIntoView({block:'nearest'});}}
 }
 activate(item){if(!item)return;this.close();if(item.remember)this.remember(item.id);item.run();}
}
customElements.define('paje-search',PajeSearch);
