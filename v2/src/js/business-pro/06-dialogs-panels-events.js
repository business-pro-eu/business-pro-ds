  function openDialog(dialog, trigger = D.activeElement) {
    if (!dialog) return;
    activeDialog = dialog;
    activeTrigger = trigger;
    dialog.hidden = false;
    D.body.style.overflow = 'hidden';
    requestAnimationFrame(() => { $(dialog, '[autofocus],input,select,textarea,button,a[href]')?.focus(); });
  }

  function closeDialog(dialog = activeDialog) {
    if (!dialog) return;
    closeSelectControls();
    dialog._bpBeforeClose?.();
    dialog.hidden = true;
    D.body.style.overflow = '';
    activeDialog = null;
    activeTrigger?.focus?.();
    activeTrigger = null;
  }

  function confirmDialog({ title = '', message = '', confirmLabel = 'Confirmă', cancelLabel = 'Anulează', danger = false } = {}) {
    return new Promise((resolve) => {
      const b = mk('div', 'bp-modal-backdrop'), d = mk('section', 'bp-modal bp-modal--compact', { role: 'alertdialog', 'aria-modal': 'true', 'aria-describedby': 'bpConfirmMessage', ...(title ? { 'aria-labelledby': 'bpConfirmTitle' } : {}) });
      b.hidden = true;
      if (title) d.append(mk('header', 'bp-modal__header', 0, mk('div', '', 0, mk('h2', 'bp-heading-2', { id: 'bpConfirmTitle' }, title)), mk('button', 'bp-icon-button', { type: 'button', 'data-bp-dialog-close': '', 'aria-label': 'Închide' }, bpIcon('bp-icon--x'))));
      const ca = mk('button', 'bp-button', { type: 'button' }, cancelLabel), ok = mk('button', `bp-button${danger ? ' bp-button--danger' : ''}`, { type: 'button' }, confirmLabel);
      d.append(mk('div', 'bp-modal__body', 0, mk('p', '', { id: 'bpConfirmMessage' }, message)), mk('footer', 'bp-modal__footer', 0, ca, ok));
      b.append(d);
      D.body.append(b);
      let done = false;
      const fin = (v) => { if (!done) { done = true; resolve(v); } };
      b._bpBeforeClose = () => { fin(false); setTimeout(() => b.remove(), 0); };
      on(ca, 'click', () => closeDialog(b));
      on(ok, 'click', () => { fin(true); closeDialog(b); });
      openDialog(b);
      requestAnimationFrame(() => ok.focus());
    });
  }

  let filterPanelSeq = 0;
  function enhanceFilterPanels(root = D) {
    each(root, '[data-bp-mobile-filter-open]', (t) => {
      const sources = str(t.dataset.bpMobileFilterOpen).split(',').map((s) => $(D, s.trim())).filter(Boolean);
      if (!sources.length) return;
      const id = `bp-filter-panel-${++filterPanelSeq}`;
      const slot = mk('div', 'bp-overflow', { 'data-bp-filter-dock': '', 'data-bp-floating-root': '' });
      const dock = mk('div', 'bp-filter-panel bp-overflow__menu bp-overflow__menu--actions', { id, 'aria-label': t.dataset.bpMobileFilterTitle || 'Filtre' });
      const rst = mk('button', 'bp-button bp-button--ghost bp-button--sm', { type: 'button', 'data-bp-filter-reset': '' }, isEn() ? 'Reset all' : 'Resetează toate'), ftr = mk('div', 0, { 'data-bp-filter-footer': '' }, rst), cnt = mk('span', 0, { 'data-bp-filter-count': '' }), cls = mk('button', 0, { type: 'button', 'data-bp-filter-close': '' }, isEn() ? 'Close' : 'Închide');
      dock.hidden = ftr.hidden = cnt.hidden = true;
      dock.append(cls, ...sources, ftr);
      const host = t.parentElement;
      if (host?.closest?.('.bp-data-toolbar')) host.prepend(slot);
      else t.before(slot);
      t.append(cnt);
      if (!$(t, '.bp-filter-trigger__chevron')) t.append(bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron'));
      slot.append(t, dock);
      const actSel = '.bp-filter-trigger.is-active,.bp-filter-trigger[aria-pressed="true"]';
      const syncDock = () => {
        const vis = sources.reduce((n, s) => n + (s.hidden ? 0 : [...s.children].filter((c) => !c.hidden && c.style.display !== 'none').length), 0);
        const act = $$(dock, actSel).length, inl = vis > 0 && vis <= 2, di = inl && !mobMQ?.matches;
        slot.toggleAttribute('data-bp-empty', !vis);
        slot.toggleAttribute('data-bp-inline', inl);
        dock.toggleAttribute('data-bp-floating-menu', !di);
        if (di) { dock.classList.remove('is-open'); sa(t, 'aria-expanded', 'false'); clearMenuPos(dock); }
        dock.hidden = !di && !dock.classList.contains('is-open');
        t.classList.toggle('is-active', !!act);
        cnt.textContent = act || '';
        cnt.hidden = ftr.hidden = !act;
        $$(dock, '.bp-responsive-label__desktop').forEach((s) => { s.dataset.bpLabel = str(s.textContent).replace(/:$/, ''); });
      };
      on(cls, 'click', () => { closeAllDropdowns(); t.focus(); });
      on(rst, 'click', () => $$(dock, actSel).map((tr) => filterMenuItems(menuForFilterTrigger(tr)).find(isAllFilterItem) || tr).forEach((b) => b.click()));
      if (mobMQ) on(mobMQ, 'change', syncDock);
      syncDock();
      const mo = new MutationObserver(syncDock);
      sources.forEach((s) => mo.observe(s, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'hidden', 'style'] }));
      ra(t, 'data-bp-mobile-filter-open');
      t.dataset.bpMenuToggle = `#${id}`;
      attr(t, { 'aria-controls': id, 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    });
    each(root, '.bp-overflow__menu--actions', (m) => {
      const t = visibleDropdownTrigger(m);
      if (m.classList.contains('bp-filter-dropdown__menu') || m.classList.contains('bp-filter-panel') || !t?.matches('.bp-button:not(.bp-icon-button)')) return;
      if (!$(t, '.bp-icon--chevron-down')) t.append(bpIcon('bp-icon--chevron-down'));
    });
  }

  function closeFloatingMenus(except = null) {
    $$(D, '[data-bp-floating-menu]').forEach((m) => { if (m !== except && !m.contains(except)) closeMenuEl(m, `[data-bp-menu-toggle="#${m.id}"]`); });
  }

  function setNavDock(d, open) {
    const s = d.parentElement, t = $(d, '.bp-nav-dock__toggle'), p = $(d, '.bp-nav-dock__panel');
    if (s?.closest?.('.bp-chrome-bar__tools')) s.style.width = open ? `${s.getBoundingClientRect().width}px` : '';
    d.classList.toggle('is-open', open);
    sa(t, 'aria-expanded', String(open));
    if (p) p.hidden = !open;
  }

  function closeNavDocks(except = null, focus = false) {
    $$(D, '[data-bp-nav-dock].is-open').forEach((d) => { if (d !== except) { setNavDock(d, false); if (focus) $(d, '.bp-nav-dock__toggle')?.focus(); } });
  }

  on(D, 'click', (event) => {
    const legacy = event.target.closest('[aria-controls],.nav-dropdown>[data-menu]');
    if (legacy && !legacy.closest('[data-bp-menu-toggle]')) {
      const id = ga(legacy, 'aria-controls') || '', m = id ? D.getElementById(id) : $(legacy.closest('.nav-dropdown'), '.nav-dropdown-menu');
      if (m?.matches?.('.bp-filter-dropdown__menu,.bp-menu-toggle-state,.nav-dropdown-menu')) { closeAllDropdowns(m); requestAnimationFrame(positionOpenDropdowns); setTimeout(positionOpenDropdowns, 0); }
    }
    const ft = event.target.closest('[data-bp-menu-toggle]');
    const m = ft?.dataset.bpMenuToggle ? $(D, ft.dataset.bpMenuToggle) : null;
    if (!m) return;
    event.preventDefault();
    event.stopPropagation();
    const open = m.hidden;
    closeAllDropdowns(open ? m : ft.closest('.bp-filter-panel'));
    if (open) closeNavDocks();
    m.hidden = !open;
    m.classList.toggle('is-open', open);
    sa(ft, 'aria-expanded', String(open));
    syncFilterDropdownCombo(m, open);
    if (open) requestAnimationFrame(() => {
      enhanceFilterMenu(m);
      positionDropdownInViewport(m, visibleDropdownTrigger(m) || ft);
      const af = $(m, '[data-bp-menu-autofocus]');
      if (!af?.closest(FILTER_SEARCH_SEL) || m.classList.contains('bp-filter-menu--search-visible')) { af?.focus({ preventScroll: true }); af?.select?.(); }
    });
  }, true);

  const proxyCell = (el) => D.getElementById(el.closest('[data-bp-cards-for]')?.dataset.bpCardsFor || '')?.tBodies?.[0]?.rows?.[+(el.closest('[data-bp-table-row]')?.dataset.bpTableRow ?? -1)]?.cells?.[+(el.closest('[data-bp-proxy-cell]')?.dataset.bpProxyCell ?? -1)];

  on(D, 'click', (event) => {
    const t = event.target, cl = (s) => t.closest(s), tc = cl('.bp-menu-portal') ? null : cl('[data-bp-cards-for] [data-bp-proxy-cell]');
    if (tc) {
      const cell = proxyCell(tc), inter = cl('[data-bp-proxy-interactive]');
      if (cell) {
        if (inter?.matches('input,select,textarea') || cl('.bp-select-control')) return;
        event.preventDefault();
        event.stopPropagation();
        if (inter) $$(cell, rtIntSel)[+(inter.dataset.bpProxyInteractive || 0)]?.click();
        else cell.click();
      }
      return;
    }
    if (cl('[data-bp-theme-toggle]')) return setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
    const pw = cl('[data-bp-password-toggle]');
    if (pw) {
      const inp = $(D, pw.dataset.bpPasswordToggle);
      if (inp) {
        const show = inp.type === 'password', lbl = show ? 'Ascunde parola' : 'Afișează parola', i = $(pw, '.bp-icon');
        inp.type = show ? 'text' : 'password';
        attr(pw, { 'aria-pressed': String(show), 'aria-label': lbl, title: lbl });
        i?.classList.toggle('bp-icon--eye', !show);
        i?.classList.toggle('bp-icon--eye-off', show);
      }
      return;
    }
    const dOpen = cl('[data-bp-dialog-open]');
    if (dOpen) { if (dOpen.closest('[data-bp-floating-menu]')) closeFloatingMenus(); return openDialog($(D, dOpen.dataset.bpDialogOpen), dOpen); }
    if (cl('[data-bp-print]')) return print();
    const dt = cl('[data-bp-nav-dock] .bp-nav-dock__toggle');
    if (dt) {
      const d = dt.closest('[data-bp-nav-dock]'), open = !d.classList.contains('is-open');
      if (open) closeAllDropdowns();
      closeNavDocks(open ? d : null);
      setNavDock(d, open);
      return;
    }
    if (cl('[data-bp-nav-dock].is-open :is(.bp-sidebar__item,.bp-sidebar__search,.bp-nav-dock__brand)')) closeNavDocks();
    const dClose = cl('[data-bp-dialog-close]');
    if (dClose) return closeDialog(dClose.closest('.bp-modal-backdrop'));
    const fi = cl('[data-bp-floating-menu] .bp-overflow__item,[data-bp-floating-menu] .bp-nav-grid__item');
    if (fi && !fi.closest('.bp-filter-panel')) return closeFloatingMenus();
    if (!cl('.bp-combobox')) closeComboboxes();
    if (!eventTargetInsideSelect(event)) closeSelectControls();
    if (!cl('[data-bp-floating-root],.bp-menu-portal')) closeFloatingMenus();
    if (!cl('[data-bp-nav-dock]')) closeNavDocks();
    if (!cl('.bp-filter-dropdown,.nav-dropdown,.bp-menu-portal')) closeLegacyDropdowns();
  });

  let vpF = 0;
  function syncVp() {
    if (vpF || (!$(D, '.bp-select-control__menu--portal:not([hidden])') && !$(D, OPEN_MENU_SEL))) return;
    vpF = requestAnimationFrame(() => {
      vpF = 0;
      const { vh } = vpMetrics();
      $$(D, '.bp-select-control').forEach((c) => {
        const m = selectMenuFor(c);
        if (!m || m.hidden) return;
        const r = $(c, '.bp-select-control__trigger')?.getBoundingClientRect();
        if (!r || r.bottom < 0 || r.top > vh) closeSelectControl(c);
        else positionSelectMenu(c);
      });
      if ($(D, OPEN_MENU_SEL)) positionOpenDropdowns();
    });
  }

  on(D, 'scroll', (e) => { if (!asEl(e.target)?.closest('.bp-select-control__menu--portal')) syncVp(); }, { capture: true, passive: true });
  [window, visualViewport].forEach((x) => x && on(x, 'resize', syncVp, { passive: true }));

  on(D, 'input', (e) => {
    const et = asEl(e.target);
    if (!et) return;
    const ns = et.closest('[data-bp-nav-search]'), nm = ns?.closest('.bp-nav-grid');
    if (nm) {
      const q = str(bpFold(ns.value));
      let shown = 0;
      $$(nm, '.bp-nav-grid__item').forEach((i) => { const ok = !q || bpFold(i.textContent).includes(q); i.hidden = !ok; if (ok) shown++; });
      $$(nm, '.bp-nav-grid__section').forEach((s) => { s.hidden = !$(s, '.bp-nav-grid__item:not([hidden])'); });
      const emp = $(nm, '[data-bp-nav-empty]');
      if (emp) emp.hidden = shown > 0;
      return;
    }
    const fs = et.closest('[data-bp-filter-menu-search]');
    if (fs) {
      const q = bpFold(str(fs.value));
      filterMenuItems(fs.closest('.bp-filter-menu')).forEach((i) => { i.hidden = !!q && !bpFold(i.textContent || '').includes(q); });
      return positionOpenDropdowns();
    }
    const c = et.closest('[data-bp-cards-for] [data-bp-proxy-interactive]');
    if (!c?.matches('input,select,textarea')) return;
    const orig = $$(proxyCell(c), rtIntSel)[+(c.dataset.bpProxyInteractive || 0)];
    if (!orig) return;
    if ('checked' in c) orig.checked = c.checked;
    orig.value = c.value;
    emit(orig);
  });

  on(D, 'keydown', (e) => {
    if (e.key === 'Escape') {
      const drill = $(D, '.bp-filter-panel.is-open .bp-filter-dropdown__menu.is-open');
      if (drill) { const tr = visibleDropdownTrigger(drill); closeLegacyDropdowns(); tr?.focus(); return; }
      closeAllDropdowns();
      if (activeDialog) closeDialog();
      else closeNavDocks(null, true);
      return;
    }
    if (e.key !== 'Tab' || !activeDialog) return;
    const f = $$(activeDialog, focusableSelector).filter((x) => !x.hidden);
    if (!f.length) return;
    const a = f[0], z = f.at(-1);
    if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); }
  });

