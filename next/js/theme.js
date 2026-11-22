(() => {
  'use strict';

  const STORAGE_KEY = 'bp-color-scheme';

  function getMeta() {
    let m = document.querySelector('meta[name="color-scheme"]');
    if (!m && document.head) {
      m = document.createElement('meta');
      m.name = 'color-scheme';
      m.content = 'light dark';
      document.head.appendChild(m);
    }
    return m;
  }

  function get() {
    try {
      const q = new URLSearchParams(location.search).get('theme');
      if (q === 'light' || q === 'dark') return q;
      const v = localStorage.getItem(STORAGE_KEY);
      return v === 'light' || v === 'dark' ? v : 'system';
    } catch {
      return 'system';
    }
  }

  function set(mode) {
    const stored = mode === 'light' || mode === 'dark' ? mode : null;
    try {
      if (stored) localStorage.setItem(STORAGE_KEY, stored);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
    const m = getMeta();
    if (m) m.content = stored ?? 'light dark';
  }

  function useSystem() {
    set('system');
  }

  const initial = get();
  const m = getMeta();
  if (m) m.content = initial === 'system' ? 'light dark' : initial;

  window.BPTheme = { get, set, useSystem };
})();
