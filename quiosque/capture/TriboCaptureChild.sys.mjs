const ORIGIN = 'http://127.0.0.1:8000';
const PATHS = new Set(['/desktop/', '/desktop/index.html', '/app/paje/index.html']);

export class TriboCaptureChild extends JSWindowActorChild {
  async handleEvent(event) {
    const win = this.contentWindow;
    if (!win || win !== win.top || win.location.origin !== ORIGIN || !PATHS.has(win.location.pathname)) return;
    let request;
    try {
      request = JSON.parse(event.detail);
    } catch {
      return;
    }
    if (!request || typeof request.token !== 'string' || !/^[0-9a-f-]{36}$/.test(request.token)) return;
    const reply = {token: request.token};
    if (request.action === 'available') {
      reply.available = true;
    } else if (request.action === 'frame' && typeof request.id === 'string' && request.id.length <= 100) {
      try {
        const frame = this.document.querySelector('.paje-window[data-window="' +
          win.CSS.escape(request.id) + '"]:not(.is-minimized) .paje-window-body > iframe');
        const context = frame?.browsingContext;
        if (!context || context.parent !== this.browsingContext) throw Error('Abra a janela do aplicativo.');
        const rect = frame.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) throw Error('A janela está sem área visível.');
        const scale = Math.min(1, 720 / Math.max(rect.width, rect.height));
        const grant = win.sessionStorage.getItem('paje-local') || '';
        const terminalPort = /^(\d{1,5})\.[a-f0-9]{64}$/.exec(grant)?.[1];
        reply.jpeg = await this.sendQuery('TriboCapture:frame', {frame: context.id, scale, terminalPort});
      } catch (error) {
        reply.error = error.message || 'Não foi possível capturar o quadro.';
      }
    } else {
      return;
    }
    if (this.contentWindow === win) {
      win.dispatchEvent(new win.CustomEvent('tribo:frame-captured', {detail: JSON.stringify(reply)}));
    }
  }
}
