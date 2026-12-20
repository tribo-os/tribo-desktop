const DESKTOP = /^http:\/\/127\.0\.0\.1:8000\/(?:desktop\/(?:index\.html)?|app\/paje\/index\.html)(?:[?#]|$)/;
const APP = /^http:\/\/127\.0\.0\.1:(?:8000\/(?:terminal\/(?:index\.html)?|app\/paje\/terminal\/index\.html)|8001\/(?:live\/)?app\/[a-z0-9-]+\/index\.html)(?:[?#]|$)/;

export class TriboCaptureParent extends JSWindowActorParent {
  async receiveMessage({name, data}) {
    if (name !== 'TriboCapture:frame' || !DESKTOP.test(this.manager.documentURI?.spec || '')) {
      throw Error('Captura restrita ao desktop do Tribo.');
    }
    const desktop = this.browsingContext;
    if (desktop !== desktop.top || !Number.isSafeInteger(data?.frame) ||
        !Number.isFinite(data.scale) || data.scale <= 0 || data.scale > 1) {
      throw Error('Fonte de captura inválida.');
    }
    const child = BrowsingContext.get(data.frame);
    const global = child?.currentWindowGlobal;
    const uri = global?.documentURI?.spec || '';
    const terminalOrigin = /^\d{1,5}$/.test(data.terminalPort || '') && Number(data.terminalPort) <= 65535
      ? 'http://127.0.0.1:' + data.terminalPort : '';
    const terminal = terminalOrigin && uri.startsWith(terminalOrigin + '/') &&
      /^\/terminal\/(?:index\.html)?(?:[?#]|$)/.test(uri.slice(terminalOrigin.length));
    if (child?.parent !== desktop || (!APP.test(uri) && !terminal)) throw Error('Escolha um aplicativo local do Tribo.');
    const origin = global.documentPrincipal?.originNoSuffix;
    if (!['http://127.0.0.1:8000', 'http://127.0.0.1:8001', terminalOrigin].filter(Boolean).includes(origin) || this.pending) {
      throw Error('O quadro selecionado está indisponível.');
    }
    const chrome = desktop.embedderElement?.ownerDocument;
    if (!chrome) throw Error('A sessão do quiosque está indisponível.');
    this.pending = true;
    try {
      const bitmap = await global.drawSnapshot(null, data.scale, 'white');
      try {
        if (child.currentWindowGlobal !== global || global.documentURI?.spec !== uri) {
          throw Error('A janela mudou de página durante a captura.');
        }
        const canvas = chrome.createElementNS('http://www.w3.org/1999/xhtml', 'canvas');
        const ratio = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
        canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.7).split(',', 2)[1];
      } finally {
        bitmap.close();
      }
    } finally {
      this.pending = false;
    }
  }
}
