  function selectMenuFor(c) { return c?._bpSelectMenu || $(c, '.bp-select-control__menu'); }

  function restoreSelectMenu(c) {
    const m = selectMenuFor(c);
    if (!c || !m) return;
    if (m.parentElement !== c) c.append(m);
    m.classList.remove('bp-select-control__menu--portal', 'is-opening-up');
    m.removeAttribute('style');
  }

  function closeSelectControl(c) {
    const m = selectMenuFor(c), t = $(c, '.bp-select-control__trigger');
    if (m) m.hidden = true;
    sa(t, 'aria-expanded', 'false');
    if (t?.tagName === 'INPUT') {
      const s = $(c, 'select.bp-select');
      t.value = s?.options[s.selectedIndex]?.textContent || '';
    }
    restoreSelectMenu(c);
  }

  function positionSelectMenu(c) {
    const t = $(c, '.bp-select-control__trigger'), m = selectMenuFor(c);
    if (!t || !m || m.hidden) return;
    const r = t.getBoundingClientRect(), { vw, vh, g } = vpMetrics(), gap = 4;
    const below = Math.max(0, vh - r.bottom - gap - g), above = Math.max(0, r.top - gap - g);
    const up = below < 180 && above > below, w = Math.min(r.width, vw - g * 2);
    const left = Math.min(Math.max(g, r.left), Math.max(g, vw - w - g));
    m.classList.add('bp-select-control__menu--portal');
    m.classList.toggle('is-opening-up', up);
    Object.assign(m.style, { position: 'fixed', right: 'auto', left: `${left}px`, width: `${w}px`, maxHeight: `${Math.max(96, up ? above : below)}px`, top: up ? 'auto' : `${r.bottom + gap}px`, bottom: up ? `${vh - r.top + gap}px` : 'auto' });
  }

  function openSelectControl(c) {
    const m = selectMenuFor(c), t = $(c, '.bp-select-control__trigger');
    if (!c || !m || !t) return;
    closeAllDropdowns(c);
    m.classList.add('bp-select-control__menu--portal');
    m.style.position = 'fixed';
    m.hidden = false;
    D.body.append(m);
    sa(t, 'aria-expanded', 'true');
    positionSelectMenu(c);
    $(m, '[aria-selected="true"],.is-highlighted')?.scrollIntoView({ block: 'nearest' });
  }

  function resolvedTheme() {
    if (window.BPTheme?.resolved) return window.BPTheme.resolved;
    const t = D.documentElement.dataset.bpTheme;
    return t === 'dark' || t === 'light' ? t : (matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  function syncThemeLogos(r = D) {
    const dark = resolvedTheme() === 'dark';
    each(r, 'img[data-bp-logo-light][data-bp-logo-dark]', (l) => {
      const n = dark ? l.dataset.bpLogoDark : l.dataset.bpLogoLight;
      if (n && ga(l, 'src') !== n) sa(l, 'src', n);
    });
  }

  function syncThemeToggles() {
    const dark = resolvedTheme() === 'dark', label = dark ? 'Activează tema luminoasă' : 'Activează tema întunecată';
    syncThemeLogos();
    $$(D, '[data-bp-theme-toggle]').forEach((b) => {
      attr(b, { 'aria-label': label, title: label, 'aria-pressed': String(dark) });
      const i = $(b, '.bp-icon');
      i?.classList.toggle('bp-icon--sun', dark);
      i?.classList.toggle('bp-icon--moon', !dark);
    });
  }

  function setTheme(theme) {
    if (window.BPTheme?.set) window.BPTheme.set(theme);
    else {
      Object.assign(D.documentElement.dataset, { bpTheme: theme, bpThemeSource: 'manual' });
      try { localStorage.setItem(themeStorageKey, theme); localStorage.setItem('bp-theme-preference', theme); } catch (_) {}
    }
    syncThemeToggles();
  }

  on(D, 'input', (e) => {
    const inp = e.target instanceof Element ? e.target.closest('[data-bp-nav-search]') : null, m = inp?.closest('.bp-nav-grid');
    if (!m) return;
    const q = bpFold(inp.value).trim();
    let shown = 0;
    $$(m, '.bp-nav-grid__item').forEach((i) => { const ok = !q || bpFold(i.textContent).trim().includes(q); i.hidden = !ok; if (ok) shown++; });
    $$(m, '.bp-nav-grid__section').forEach((s) => { s.hidden = !$(s, '.bp-nav-grid__item:not([hidden])'); });
    const emp = $(m, '[data-bp-nav-empty]');
    if (emp) emp.hidden = shown > 0;
  });

  on(window, 'bp:themechange', syncThemeToggles);

