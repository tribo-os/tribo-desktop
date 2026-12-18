(() => {
  const sink = '/api/settings/controls/logs';
  const queue = [];
  let timer, busy = false, disabled = false;
  const clean = value => String(value)
    .replace(/(password|passwd|senha|authorization|token|cookie|secret|bearer|api[_-]?key|session|grant|prompt|transcript).*/ig, '[privado]')
    .replace(/[?#]\S*|\/home\/\S*|https?:\/\/\S+|[\w+=-]{28,}/gi, '…')
    .replace(/[\r\n\t]/g,' ').slice(0,360);

  async function flush() {
    if (disabled || busy || !queue.length) return;
    busy = true;
    const entries = queue.splice(0,20);
    try {
      const res = await fetch(sink,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({entries}), keepalive:true});
      if ([401,403,404,405].includes(res.status)) disabled = true;
    } catch { /* O transporte de logs nunca gera outro log. */ }
    finally {
      busy = false;
      if (queue.length && !disabled) timer = setTimeout(flush,1000);
    }
  }
  function record(level, message) {
    if (disabled || queue.length >= 60) return;
    queue.push({level,message:clean(message)});
    if (queue.length === 1 && !busy) timer = setTimeout(flush,750);
  }
  function valueText(arg) {
    if (arg instanceof Error) return arg.name+' '+arg.message;
    if (arg && typeof arg === 'object') return '[objeto]';
    return String(arg);
  }
  const installed = new WeakSet();
  function listen(win,label) {
    if (installed.has(win.document)) return;
    installed.add(win.document);
    for (const level of ['debug','log','info','warn','error']) {
      const original = win.console[level].bind(win.console);
      win.console[level] = (...args) => {
        original(...args);
        try { record(level,label+' '+args.slice(0,8).map(valueText).join(' ')); } catch {}
      };
    }
    win.addEventListener('error', e => record('error',label+' '+e.message+' L'+e.lineno));
    win.addEventListener('unhandledrejection', e => record('error',label+' '+valueText(e.reason)));
  }
  listen(window,'Desktop');
  document.addEventListener('load', e => {
    if (!(e.target instanceof HTMLIFrameElement)) return;
    try {
      const win = e.target.contentWindow;
      if (win.location.origin === location.origin) listen(win,win.location.pathname.split('/').filter(Boolean).slice(0,3).join('/'));
    } catch { /* Iframes isolados conservam a fronteira de origem. */ }
  },true);
  window.addEventListener('pagehide',()=>{ clearTimeout(timer); flush(); });
  console.info('Diagnóstico iniciado');
})();
