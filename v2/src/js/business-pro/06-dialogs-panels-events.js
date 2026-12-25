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
      if (title) {
        const h = mk('header', 'bp-modal__header'), tw = mk('div'), cb = mk('button', 'bp-icon-button', { type: 'button', 'data-bp-dialog-close': '', 'aria-label': 'Închide' });
        tw.append(mk('h2', 'bp-heading-2', { id: 'bpConfirmTitle' }, title));
        cb.append(bpIcon('bp-icon--x'));
        h.append(tw, cb);
        d.append(h);
      }
      const bd = mk('div', 'bp-modal__body'), ft = mk('footer', 'bp-modal__footer'), ca = mk('button', 'bp-button', { type: 'button' }, cancelLabel), ok = mk('button', `bp-button${danger ? ' bp-button--danger' : ''}`, { type: 'button' }, confirmLabel);
      bd.append(mk('p', '', { id: 'bpConfirmMessage' }, message));
      ft.append(ca, ok);
      d.append(bd, ft);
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
      const sources = String(t.dataset.bpMobileFilterOpen || '').split(',').map((s) => $(D, s.trim())).filter(Boolean);
      if (!sources.length) return;
      const id = `bp-filter-panel-${++filterPanelSeq}`, slot = mk('div', 'bp-overflow', { 'data-bp-filter-dock': '' }), dock = mk('div', 'bp-filter-panel', { id, 'aria-label': t.dataset.bpMobileFilterTitle || 'Filtre' }), body = mk('div', '', { 'data-bp-filter-body': '' });
      body.hidden = true;
      body.append(...sources);
      const host = t.parentElement;
      if (host?.closest?.('.bp-data-toolbar')) host.prepend(slot);
      else t.before(slot);
      if (!$(t, '.bp-filter-trigger__chevron')) t.append(bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron'));
      dock.append(t, body);
      slot.append(dock);
      const syncActive = () => t.classList.toggle('is-active', sources.some((s) => $(s, '.bp-filter-trigger.is-active,.bp-filter-trigger[aria-pressed="true"]')));
      syncActive();
      sources.forEach((s) => new MutationObserver(syncActive).observe(s, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] }));
      ra(t, 'data-bp-mobile-filter-open');
      t.dataset.bpMenuToggle = `#${id}`;
      attr(t, { 'aria-controls': id, 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    });
    each(root, '.bp-overflow__menu--actions', (m) => {
      const t = visibleDropdownTrigger(m);
      if (!m.hidden || m.classList.contains('bp-filter-dropdown__menu') || !t?.matches('.bp-button:not(.bp-icon-button)')) return;
      t.style.width = '';
      m.hidden = false;
      const w = Math.ceil(Math.max(t.getBoundingClientRect().width, m.getBoundingClientRect().width));
      m.hidden = true;
      if (w) t.style.width = `${w}px`;
    });
  }

  function setFilterDock(p, open) {
    const slot = p.parentElement, b = $(p, ':scope>[data-bp-filter-body]'), t = $(p, ':scope>.bp-mobile-filter-trigger');
    slot.style.width = open ? `${slot.getBoundingClientRect().width}px` : '';
    p.classList.toggle('is-open', open);
    if (b) b.hidden = !open;
    sa(t, 'aria-expanded', String(open));
  }

  function closeFilterDocks(except = null, focus = false) {
    $$(D, '[data-bp-filter-dock]>.bp-filter-panel.is-open').forEach((p) => {
      if (p === except) return;
      setFilterDock(p, false);
      if (focus) $(p, ':scope>.bp-mobile-filter-trigger')?.focus();
    });
  }

  function closeFloatingMenus(except = null) {
    $$(D, '[data-bp-floating-menu]').forEach((m) => { if (m !== except) closeMenuEl(m, `[data-bp-menu-toggle="#${m.id}"]`); });
  }

  function setNavDock(d, open) {
    const s = d.parentElement, t = $(d, '.bp-nav-dock__toggle'), p = $(d, '.bp-nav-dock__panel');
    if (s?.closest?.('.bp-chrome-bar__tools')) s.style.width = open ? `${s.getBoundingClientRect().width}px` : '';
    d.classList.toggle('is-open', open);
    sa(t, 'aria-expanded', String(open));
    if (p) p.hidden = !open;
  }

  function closeNavDocks(except = null, focus = false) {
    $$(D, '[data-bp-nav-dock].is-open').forEach((d) => {
      if (d === except) return;
      setNavDock(d, false);
      if (focus) $(d, '.bp-nav-dock__toggle')?.focus();
    });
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
    if (m.matches('[data-bp-filter-dock]>.bp-filter-panel')) {
      const open = !m.classList.contains('is-open');
      closeAllDropdowns();
      closeFilterDocks(open ? m : null);
      if (open) closeNavDocks();
      setFilterDock(m, open);
      return;
    }
    const open = m.hidden;
    closeAllDropdowns(open ? m : null);
    if (open) { closeNavDocks(); closeFilterDocks(); }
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
    const t = event.target, tc = t.closest('.bp-menu-portal') ? null : t.closest('[data-bp-cards-for] [data-bp-proxy-cell]');
    if (tc) {
      const cell = proxyCell(tc), inter = t.closest('[data-bp-proxy-interactive]');
      if (cell) {
        if (inter?.matches('input,select,textarea')) return;
        event.preventDefault();
        event.stopPropagation();
        if (inter) $$(cell, rtIntSel)[+(inter.dataset.bpProxyInteractive || 0)]?.click();
        else cell.click();
      }
      return;
    }
    if (t.closest('[data-bp-theme-toggle]')) return setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
    const pw = t.closest('[data-bp-password-toggle]');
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
    const dOpen = t.closest('[data-bp-dialog-open]');
    if (dOpen) { if (dOpen.closest('[data-bp-floating-menu]')) closeFloatingMenus(); return openDialog($(D, dOpen.dataset.bpDialogOpen), dOpen); }
    if (t.closest('[data-bp-print]')) return print();
    const dt = t.closest('[data-bp-nav-dock] .bp-nav-dock__toggle');
    if (dt) {
      const d = dt.closest('[data-bp-nav-dock]'), open = !d.classList.contains('is-open');
      if (open) { closeAllDropdowns(); closeFilterDocks(); }
      closeNavDocks(open ? d : null);
      setNavDock(d, open);
      return;
    }
    if (t.closest('[data-bp-nav-dock].is-open :is(.bp-sidebar__item,.bp-sidebar__search,.bp-nav-dock__brand)')) closeNavDocks();
    const dClose = t.closest('[data-bp-dialog-close]');
    if (dClose) return closeDialog(dClose.closest('.bp-modal-backdrop'));
    const fi = t.closest('[data-bp-floating-menu] .bp-overflow__item,[data-bp-floating-menu] .bp-nav-grid__item');
    if (fi && !fi.closest('.bp-filter-panel')) return closeFloatingMenus();
    if (!t.closest('.bp-combobox')) closeComboboxes();
    if (!eventTargetInsideSelect(event)) closeSelectControls();
    const inPortalFP = !!t.closest('.bp-menu-portal')?._bpHome?.parent?.closest?.('.bp-filter-panel');
    if (!t.closest('[data-bp-floating-root]') && !inPortalFP) closeFloatingMenus();
    if (!t.closest('[data-bp-filter-dock]') && !inPortalFP) closeFilterDocks();
    if (!t.closest('[data-bp-nav-dock]')) closeNavDocks();
    if (!t.closest('.bp-filter-dropdown,.nav-dropdown,.bp-menu-portal')) closeLegacyDropdowns();
  });

  let vpF = 0;
  const hasSel = () => !!$(D, '.bp-select-control__menu--portal:not([hidden])');
  const hasMenu = () => !!$(D, OPEN_MENU_SEL);
  function syncVp() {
    if ((!hasSel() && !hasMenu()) || vpF) return;
    vpF = requestAnimationFrame(() => {
      vpF = 0;
      if (hasSel()) {
        const vh = visualViewport?.height || innerHeight;
        $$(D, '.bp-select-control').forEach((c) => {
          const m = selectMenuFor(c);
          if (!m || m.hidden) return;
          const r = $(c, '.bp-select-control__trigger')?.getBoundingClientRect();
          if (!r || r.bottom < 0 || r.top > vh) closeSelectControl(c);
          else positionSelectMenu(c);
        });
      }
      if (hasMenu()) positionOpenDropdowns();
    });
  }

  on(D, 'scroll', (e) => { if (!(e.target instanceof Element && e.target.closest('.bp-select-control__menu--portal'))) syncVp(); }, { capture: true, passive: true });
  on(window, 'resize', syncVp, { passive: true });
  on(visualViewport, 'resize', syncVp, { passive: true });

  on(D, 'input', (e) => {
    const et = e.target instanceof Element ? e.target : null;
    if (!et) return;
    const ns = et.closest('[data-bp-nav-search]'), nm = ns?.closest('.bp-nav-grid');
    if (nm) {
      const q = bpFold(ns.value).trim();
      let shown = 0;
      $$(nm, '.bp-nav-grid__item').forEach((i) => { const ok = !q || bpFold(i.textContent).trim().includes(q); i.hidden = !ok; if (ok) shown++; });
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
      closeAllDropdowns();
      if (activeDialog) closeDialog();
      else {
        closeFilterDocks(null, true);
        closeNavDocks(null, true);
      }
      return;
    }
    if (e.key !== 'Tab' || !activeDialog) return;
    const f = $$(activeDialog, focusableSelector).filter((x) => !x.hidden);
    if (!f.length) return;
    const a = f[0], z = f.at(-1);
    if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); }
  });

