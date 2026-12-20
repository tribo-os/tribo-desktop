import {prefs,area,tileRect} from './WindowLayout.js';
/**
 * Pajé Desktop — WindowManager
 *
 * As janelas do modo desktop. Cada uma carrega uma aplicação num quadro; como
 * tudo vem da mesma origem, dá para ler o título real do documento.
 */

import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { appById, nativeById, rememberNative } from './AppRegistry.js';
import { native, screenRect } from './NativeApps.js';

let sequence = 0;

export class WindowManager {
  constructor() {
    /** @type {Array<object>} */
    this.windows = [];
    this.space=0;
    this.spaceCount=2;
    this.overview=false;
    this.activeId = null;
    this.topZ = 10;
    this.graphicFailures=new Map();
    this.graphicTimers=new Map();
  }

  get active() {
    return this.windows.find(item => item.id === this.activeId) || null;
  }

  find(id) {
    return this.windows.find(item => item.id === id) || null;
  }

  /** Abre a aplicação; se já houver uma janela dela, apenas traz para frente. */
  open(appId, {newWindow=false} = {}) {
    const app = appById(appId);
    if(location.protocol==='https:' && !this.replaying){
      const previous=this.windows.find(win=>win.appId===appId);
      if(previous && !(newWindow && app?.multiWindow)){
        this.focus(previous.id);
        return previous;
      }
      app?.openOnDevice?.();
      return null;
    }
    if (!app) {
      // Não é aplicação do Pajé: pode ser um programa da máquina.
      const programa = nativeById(appId);
      return programa ? this.openNative(programa) : null;
    }

    if(app.openOnDevice && !this.replaying){
      app.openOnDevice();
      return null;
    }
    const existing = this.windows.find(item => item.appId === appId && !this.replaying);
    if (existing && !(newWindow && app.multiWindow)) {
      if(existing.openingGraphic)return existing;
      if (existing.minimized) existing.minimized = false;
      this.focus(existing.id);
      return existing;
    }

    sequence += 1;
    // Cascata: cada janela nova nasce deslocada da anterior.
    const offset = (this.windows.length % 6) * 28;

    const win = {
      space:this.space,
      id: `w${sequence}`,
      appId,
      title: app.name,
      url: app.url,
      accent: app.accent,
      icon: app.icon,
      openingGraphic:appId.startsWith('externo-'),
      x: 90 + offset,
      y: 70 + offset,
      width: Math.min(app.width, window.innerWidth - 160),
      height: Math.min(app.height, window.innerHeight - 160),
      minimized: false,
      maximized: false,
      z: ++this.topZ
    };

    if(prefs.opening==="center"){
      const a=area();
      win.x=a.x+Math.max(0,(a.width-win.width)/2);
      win.y=a.y+Math.max(0,(a.height-win.height)/2);
    }
    if(!existing)globalEventBus.emit('tribo:window-opening',win);
    this.windows.push(win);
    this.graphicFailures.delete(appId);
    if(win.openingGraphic){
      this.graphicTimers.set(win.id,setTimeout(()=>this.graphicFailed(win.id,'A sessão gráfica demorou para responder. Tente novamente.'),75000));
    }else this.activeId = win.id;
    this.emit();
    return win;
  }

  graphicReady(id){
    const win=this.find(id);if(!win||!win.openingGraphic)return;
    clearTimeout(this.graphicTimers.get(id));this.graphicTimers.delete(id);
    win.openingGraphic=false;this.graphicFailures.delete(win.appId);this.focus(id);
  }
  graphicFailed(id,message){
    const win=this.find(id);if(!win)return;
    this.graphicFailures.set(win.appId,String(message||'Não foi possível iniciar o aplicativo.'));
    this.close(id);
  }

  /* ---------------------------- janelas nativas ---------------------------- */

  /**
   * Um programa da máquina abre com a moldura primeiro e a janela depois.
   *
   * A ordem importa: só depois que o quadro existe na página é que se sabe
   * onde, na tela, o i3 deve pôr a janela. Abrir antes e posicionar depois
   * faria a janela piscar no canto errado.
   */
  openNative(programa) {
    const existente = this.windows.find(item => item.appId === programa.id);
    if (existente) {
      if (existente.minimized) this.toggleMinimize(existente.id);
      this.focus(existente.id);
      return existente;
    }

    sequence += 1;
    const offset = (this.windows.length % 6) * 28;

    const win = {
      space:this.space,
      id: `w${sequence}`,
      appId: programa.id,
      kind: 'native',
      title: programa.name,
      url: null,
      accent: programa.accent,
      icon: programa.icon,
      logo: programa.logo,
      /** O identificador da janela no i3; chega quando o programa abre. */
      conId: null,
      opening: true,
      error: null,
      x: 120 + offset,
      y: 90 + offset,
      width: Math.min(1000, window.innerWidth - 260),
      height: Math.min(680, window.innerHeight - 200),
      minimized: false,
      maximized: false,
      z: ++this.topZ
    };

    this.windows.push(win);
    this.activeId = win.id;
    // O que foi aberto agora é o que aparece no anel da próxima vez.
    rememberNative(programa.id);
    this.emit();
    return win;
  }

  /** O quadro existe: manda abrir o programa exatamente nele. */
  async attachNative(id, hole) {
    const win = this.find(id);
    if (!win || win.kind !== 'native' || win.conId) return;

    try {
      const resposta = await native.launch(win.appId, screenRect(hole));
      win.conId = resposta.window.id;
      if (resposta.window.name) win.title = resposta.window.name;

      // O programa pode ter recusado o tamanho pedido; a moldura se ajusta a
      // ele, não o contrário.
      this.fitTo(win, hole, resposta.window.rect);
    } catch (erro) {
      win.error = erro.message;
    } finally {
      win.opening = false;
      this.emit();
    }

    // Segunda conferência: há programas que se redimensionam um instante
    // depois de aparecer, e a moldura precisa acompanhar.
    if (!win.conId) return;
    setTimeout(async () => {
      try {
        const { rect } = await native.place(win.conId, screenRect(hole));
        this.fitTo(win, hole, rect);
      } catch {
        /* a janela pode ter sido fechada nesse meio-tempo */
      }
    }, 700);
  }

  /**
   * Ajusta a moldura ao tamanho que a janela realmente assumiu.
   *
   * Muitos programas declaram dimensões mínimas, e o i3 as respeita — a
   * Calculadora do GNOME não desce de 616 px de altura. Insistir no tamanho
   * pedido deixaria a moldura desenhada com uma medida e a janela com outra:
   * duas bordas visíveis onde deveria haver uma.
   */
  fitTo(win, hole, real) {
    if (!real || !real.width) return;

    const densidade = window.devicePixelRatio || 1;
    const quadro = hole.getBoundingClientRect();
    const moldura = hole.closest('.paje-window')?.getBoundingClientRect();
    if (!moldura) return;

    const largura = real.width / densidade;
    const altura = real.height / densidade;
    if (Math.abs(largura - quadro.width) < 2 && Math.abs(altura - quadro.height) < 2) return;

    // A diferença entre a janela e o buraco é a moldura: barra e bordas.
    win.width = Math.round(largura + (moldura.width - quadro.width));
    win.height = Math.round(altura + (moldura.height - quadro.height));
    win.maximized = false;
    this.emit();
  }

  /**
   * Cola a janela nativa no quadro.
   *
   * Durante um arrasto isto é chamado a cada quadro; o i3 não precisa de
   * sessenta ordens por segundo, e mandá-las engasga o arrasto. Uma a cada
   * 60 ms basta para o olho, e a última sempre chega.
   */
  placeNative(id, hole) {
    const win = this.find(id);
    if (!win?.conId) return;

    const agora = performance.now();
    const pendente = () => {
      win.placeTimer = null;
      win.placedAt = performance.now();
      native.place(win.conId, screenRect(hole)).catch(() => {});
    };

    if (!win.placedAt || agora - win.placedAt > 60) return pendente();

    clearTimeout(win.placeTimer);
    win.placeTimer = setTimeout(pendente, 60);
  }

  /**
   * Some com as janelas nativas sem fechá-las.
   *
   * Janela X fica acima do navegador, sempre — não há ordem de empilhamento
   * entre os dois mundos. Então, quando o HUD ou o menu abrem, elas vão para a
   * scratchpad do i3: saem da frente, continuam vivas, voltam intactas.
   */
  hideNative(esconder) {
    this.windows
      .filter(win => win.kind === 'native' && win.conId && !win.minimized)
      .forEach(win => {
        if (esconder === win.hidden) return;
        win.hidden = esconder;
        native.action(win.conId, esconder ? 'minimize' : 'restore').catch(() => {});
      });
  }

  close(id) {
    this.removeWindow(id);
  }

  removeWindow(id) {
    const win = this.find(id);
    if(win)globalEventBus.emit('tribo:window-closing',win);
    clearTimeout(this.graphicTimers.get(id));this.graphicTimers.delete(id);
    if (win?.kind === 'native' && win.conId) native.action(win.conId, 'close').catch(() => {});

    this.windows = this.windows.filter(item => item.id !== id);
    if (this.activeId === id) {
      this.activeId = [...this.windows].reverse().find(w=>w.space===this.space&&!w.minimized&&!w.openingGraphic)?.id || null;
    }
    this.emit();
  }

  focus(id) {
    const win = this.find(id);
    if (!win || win.openingGraphic) return;

    this.space=win.space;
    win.z = ++this.topZ;
    win.minimized = false;
    this.activeId = id;

    if (win.kind === 'native' && win.conId) {
      win.hidden = false;
      native.action(win.conId, 'focus').catch(() => {});
    }

    this.emit();
  }

  /** Clicar na barra de tarefas alterna entre esconder e focar. */
  toggleMinimize(id) {
    const win = this.find(id);
    if (!win) return;

    if (win.minimized) {
      if (win.kind === 'native' && win.conId) {
        win.hidden = false;
        native.action(win.conId, 'restore').catch(() => {});
      }
      this.focus(id);
      return;
    }

    if (win.kind === 'native' && win.conId) {
      win.hidden = true;
      native.action(win.conId, 'minimize').catch(() => {});
    }

    win.minimized = true;
    if (this.activeId === id) {
      this.activeId = this.windows.find(item => item.space===this.space&&!item.minimized)?.id || null;
    }
    this.emit();
  }

  toggleMaximize(id) {
    const win = this.find(id);
    if (!win) return;

    win.maximized = !win.maximized;
    this.focus(id);
  }

  restoreForDrag(id, x, y) {
    const win = this.find(id);
    if (!win?.maximized || win.minimized) return false;
    Object.assign(win, { maximized: false, restoringDrag: true, tile: null, x, y });
    this.emit();
    return true;
  }

  finishRestoreDrag(id) {
    const win = this.find(id);
    if (win) delete win.restoringDrag;
  }

  arrow(id,direction,shift){
    const win=this.find(id);
    if(!win||win.minimized)return;
    if(!shift&&direction==='up'){
      if(!win.maximized)this.toggleMaximize(id);
      return;
    }
    if(!shift&&direction==='down'){
      if(win.maximized)this.toggleMaximize(id);
      else this.toggleMinimize(id);
      return;
    }
    if(!prefs.snap)return;
    const old=win.tile;
    let target={up:'top',down:'bottom',left:'left',right:'right'}[direction];
    if(shift&&old?.includes('-')){
      const [row,col]=old.split('-');
      target=['up','down'].includes(direction)?target+'-'+col:row+'-'+target;
    }
    win.maximized=false;
    if(shift&&old&&old!==target){
      const other=this.windows.filter(w=>w!==win&&w.space===this.space&&!w.minimized&&!w.maximized&&w.tile===target)
        .sort((a,b)=>b.z-a.z)[0];
      if(other)Object.assign(other,tileRect(old),{tile:old});
    }
    Object.assign(win,tileRect(target),{tile:target});
    this.focus(id);
  }

  snap(id,tile){
    const win=this.find(id);
    if(!win||win.maximized)return;
    Object.assign(win,tileRect(tile),{tile});
    this.emit();
  }

  move(id, x, y) {
    const win = this.find(id);
    if (!win || win.maximized) return;
    win.tile=null;
    win.x = x;
    win.y = y;
  }

  resize(id, width, height, { right, bottom } = {}) {
    const win = this.find(id);
    if (!win || win.maximized || win.minimized) return false;
    const minWidth = Math.min(win.appId === 'terminal' ? 780 : 360, innerWidth);
    const minHeight = Math.min(win.appId === 'terminal' ? 540 : 240, Math.max(1, innerHeight - 40));
    const nextWidth = width === undefined ? win.width : Math.max(minWidth, width);
    const nextHeight = height === undefined ? win.height : Math.max(minHeight, height);
    const x = right === undefined ? win.x : right - nextWidth;
    const y = bottom === undefined ? win.y : bottom - nextHeight;
    if (x === win.x && y === win.y && nextWidth === win.width && nextHeight === win.height) return false;
    Object.assign(win, { x, y, width: nextWidth, height: nextHeight, tile: null });
    return true;
  }

  setTitle(id, title) {
    const win = this.find(id);
    if (!win || !title || win.title === title) return;
    win.title = title;
    this.emit();
  }

  minimizeAll() {
    this.windows.forEach(win => {
      win.minimized = true;
      if (win.kind === 'native' && win.conId && !win.hidden) {
        win.hidden = true;
        native.action(win.conId, 'minimize').catch(() => {});
      }
    });
    this.activeId = null;
    this.emit();
  }

  changeSpace({action,target=0,key}){
    if(!Number.isInteger(target)||target<0||target>=this.spaceCount)return;
    const w=this.find(key);
    switch(action){
      case 'show':this.overview=true;break;
      case 'hide':this.overview=false;break;
      case 'select':this.space=target;this.overview=false;break;
      case 'activate':
        if(!w)return;
        this.overview=false;
        this.focus(key);
        return;
      case 'add':
        if(this.spaceCount>=8)return;
        this.spaceCount++;
        break;
      case 'move':
        if(!w)return;
        w.space=target;
        break;
      case 'remove':
        if(this.spaceCount<=1)return;
        for(const item of this.windows){
          if(item.space>=target)item.space=Math.max(0,item.space-1);
        }
        if(this.space>=target)this.space=Math.max(0,this.space-1);
        this.spaceCount--;
        break;
      default:return;
    }
    if(this.active?.space!==this.space)
      this.activeId=this.windows.filter(item=>item.space===this.space&&!item.minimized&&!item.openingGraphic)
        .sort((a,b)=>b.z-a.z)[0]?.id||null;
    this.emit();
  }

  emit() {
    for(const w of this.windows){
      if(!w.conId||w.minimized)continue;
      const hidden=this.overview||w.space!==this.space;
      if(hidden===!!w.spaceHidden)continue;
      w.spaceHidden=hidden;
      native.action(w.conId,hidden?'minimize':'restore').catch(()=>{});
    }
    globalEventBus.emit('paje:windows', { manager: this });
  }
}

export const windows = new WindowManager();
