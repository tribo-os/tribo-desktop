(async () => {
  if (!document.querySelector('meta[name="tribo-services"][content~="revision"]')) return;
  let revision;
  async function check() {
    try {
      const response = await fetch('revision.json', {cache:'no-store'});
      if (!response.ok || !response.headers.get('content-type')?.includes('json')) return;
      const tokens = await fetch('/paje-ui/css/revision.json', {cache:'no-store'});
      const next = (await response.json()) + (tokens.ok ? await tokens.text() : '');
      if (revision && revision !== next) { location.reload(); return; }
      revision = next;
      setTimeout(check, 1000);
    } catch { setTimeout(check, 2000); }
  }
  check();
})();
