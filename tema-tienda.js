(() => {
  const root = document.documentElement;
  let mode = 'white';
  try { mode = localStorage.getItem('3dcity-store-theme') === 'original' ? 'original' : 'white'; } catch (_) {}
  function apply() {
    if (mode === 'white') { root.dataset.storeTheme = 'white'; root.dataset.theme = 'light'; }
    else { delete root.dataset.storeTheme; delete root.dataset.theme; }
    const button = document.getElementById('store-theme');
    if (button) {
      const label = mode === 'white' ? 'Activar vista original' : 'Activar modo blanco';
      button.setAttribute('aria-label', label); button.title = label;
      button.setAttribute('aria-pressed', String(mode === 'white'));
      button.innerHTML = mode === 'white'
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20.9 13Z"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
    }
  }
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    const tools = document.querySelector('.top .tools');
    if (!tools) return;
    const button = document.createElement('button'); button.type = 'button'; button.id = 'store-theme'; button.className = 'store-theme';
    button.addEventListener('click', () => {
      mode = mode === 'white' ? 'original' : 'white';
      try { localStorage.setItem('3dcity-store-theme', mode); } catch (_) {}
      apply();
    });
    tools.prepend(button); apply();
  });
})();
