// Tabs for the Nexus AI side panel. Remembers the last open tab for this browser session.
(() => {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function show(tab, focus = false) {
    for (const other of tabs) {
      const active = other === tab;
      other.setAttribute('aria-selected', String(active));
      other.tabIndex = active ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')).hidden = !active;
    }
    if (focus) tab.focus();
    try { sessionStorage.setItem('nexus-tab', tab.id); } catch { /* storage may be unavailable */ }
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => show(tab));
    tab.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (step) { event.preventDefault(); show(tabs[(index + step + tabs.length) % tabs.length], true); }
      if (event.key === 'Home') { event.preventDefault(); show(tabs[0], true); }
      if (event.key === 'End') { event.preventDefault(); show(tabs[tabs.length - 1], true); }
    });
  });
  // Links like "Open Setup" inside a panel can switch tabs with data-tab="setup".
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-tab]');
    if (!link) return;
    const tab = document.getElementById(`tab-${link.dataset.tab}`);
    if (tab) { event.preventDefault(); show(tab, true); }
  });
  let saved = null;
  try { saved = sessionStorage.getItem('nexus-tab'); } catch { /* ignore */ }
  const start = tabs.find(tab => tab.id === saved);
  if (start) show(start);
})();
