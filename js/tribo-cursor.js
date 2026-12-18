// Only positions cross the network. The system cursor remains under local control.
const remote = location.protocol === 'https:';
const marker = document.createElement('div');
marker.setAttribute('aria-hidden', 'true');
marker.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 1px 3px #0009);color:var(--paje-color-accent,#f1873d)';
marker.innerHTML = '<svg width="23" height="27" viewBox="0 0 23 27"><path fill="currentColor" stroke="white" stroke-width="1.5" d="M2 2L20 15L12 16L16 24L12 26L8 17L2 22Z"/></svg>';
const label = document.createElement('span');
label.style.cssText = 'position:absolute;top:24px;left:15px;color:white;background:#121619e6;border-radius:8px;padding:3px 8px;font:12px system-ui;white-space:nowrap';
const lang = (localStorage.getItem('saciLocale') || navigator.language).slice(0,2);
label.textContent = remote ? 'Local' : ({pt:'Remoto',es:'Remoto',en:'Remote'}[lang] || 'Remote');
marker.append(label);
marker.hidden = true;
document.body.append(marker);
let socket, retry, hide, last = -Infinity;
let checking = false;
async function connect() {
  clearTimeout(retry);
  if (document.hidden || socket || document.querySelector('dialog[open].session-lock')) return;
  if (remote) {
    if (checking) return;
    checking = true;
    try {
      const response = await fetch('/api/health', {cache:'no-store'});
      if (response.status === 401) return;
      if (!response.ok || !(await response.json()).cursor) {
        retry = setTimeout(connect, 30000);
        return;
      }
    } catch {
      retry = setTimeout(connect, 30000);
      return;
    } finally {
      checking = false;
    }
    if (document.hidden || socket || document.querySelector('dialog[open].session-lock')) return;
  }
  socket = new WebSocket((remote ? 'wss://' : 'ws://') + location.host + '/api/tribo/cursor');
  socket.onmessage = ({data}) => {
    const [x,y] = JSON.parse(data);
    marker.style.transform = 'translate('+Math.round(x*innerWidth)+'px,'+Math.round(y*innerHeight)+'px)';
    marker.hidden = false;
    clearTimeout(hide);
    hide = setTimeout(() => { marker.hidden = true; }, 4500);
  };
  socket.onclose = () => {
    marker.hidden = true;
    socket = null;
    if (!document.hidden) retry = setTimeout(connect, 4000);
  };
}
function move(x,y) {
  const now = performance.now();
  if (socket?.readyState !== WebSocket.OPEN || now-last < 16 || socket.bufferedAmount > 512) return;
  last = now;
  socket.send(JSON.stringify([x/innerWidth,y/innerHeight]));
}
addEventListener('pointermove', event => move(event.clientX,event.clientY), {passive:true});
document.addEventListener('load', event => {
  const frame = event.target;
  if (!(frame instanceof HTMLIFrameElement)) return;
  frame.contentDocument?.addEventListener('pointermove', e => {
    const box = frame.getBoundingClientRect();
    move(box.left+e.clientX,box.top+e.clientY);
  }, {passive:true});
},true);
document.addEventListener('visibilitychange', () => document.hidden ? socket?.close() : connect());
addEventListener('pagehide',()=>socket?.close());
connect();
