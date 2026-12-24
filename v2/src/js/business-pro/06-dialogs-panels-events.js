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
      const backdrop = mk('div', 'bp-modal-backdrop');
      backdrop.hidden = true;
      const dialog = mk('section', 'bp-modal bp-modal--compact', { role: 'alertdialog', 'aria-modal': 'true', 'aria-describedby': 'bpConfirmMessage', ...(title ? { 'aria-labelledby': 'bpConfirmTitle' } : {}) });
      if (title) {
        const header = mk('header', 'bp-modal__header'), titleWrap = mk('div');
        titleWrap.append(mk('h2', 'bp-heading-2', { id: 'bpConfirmTitle' }, title));
        const closeButton = mk('button', 'bp-icon-button', { type: 'button', 'data-bp-dialog-close': '', 'aria-label': 'Închide' });
        closeButton.append(bpIcon('bp-icon--x'));
        header.append(titleWrap, closeButton);
        dialog.append(header);
      }
      const body = mk('div', 'bp-modal__body');
      body.append(mk('p', '', { id: 'bpConfirmMessage' }, message));
      const footer = mk('footer', 'bp-modal__footer');
      const cancelButton = mk('button', 'bp-button', { type: 'button' }, cancelLabel);
      const okButton = mk('button', `bp-button${danger ? ' bp-button--danger' : ''}`, { type: 'button' }, confirmLabel);
      footer.append(cancelButton, okButton);
      dialog.append(body, footer);
      backdrop.append(dialog);
      D.body.append(backdrop);
      let settled = false;
      const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
      backdrop._bpBeforeClose = () => { finish(false); setTimeout(() => backdrop.remove(), 0); };
      on(cancelButton, 'click', () => closeDialog(backdrop));
      on(okButton, 'click', () => { finish(true); closeDialog(backdrop); });
      openDialog(backdrop);
      requestAnimationFrame(() => okButton.focus());
    });
  }

  let filterPanelSeq = 0;
  function enhanceFilterPanels(root = D) {
    each(root, '[data-bp-mobile-filter-open]', (trigger) => {
      const sources = String(trigger.dataset.bpMobileFilterOpen || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => $(D, s)).filter(Boolean);
      if (!sources.length) return;
      const id = `bp-filter-panel-${++filterPanelSeq}`;
      const slot = mk('div', 'bp-overflow', { 'data-bp-filter-dock': '' });
      const dock = mk('div', 'bp-filter-panel', { id, 'aria-label': trigger.dataset.bpMobileFilterTitle || 'Filtre' });
      const body = mk('div', '', { 'data-bp-filter-body': '' });
      body.hidden = true;
      body.append(...sources);
      const host = trigger.parentElement;
      if (host?.closest?.('.bp-data-toolbar')) host.prepend(slot);
      else trigger.before(slot);
      if (!$(trigger, '.bp-filter-trigger__chevron')) trigger.append(bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron'));
      dock.append(trigger, body);
      slot.append(dock);
      const syncActive = () => trigger.classList.toggle('is-active', sources.some((s) => $(s, '.bp-filter-trigger.is-active,.bp-filter-trigger[aria-pressed="true"]')));
      syncActive();
      sources.forEach((s) => new MutationObserver(syncActive).observe(s, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] }));
      trigger.removeAttribute('data-bp-mobile-filter-open');
      trigger.dataset.bpMenuToggle = `#${id}`;
      attr(trigger, { 'aria-controls': id, 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    });
  }

  function setFilterDock(p, open) {
    const slot = p.parentElement, b = $(p, ':scope>[data-bp-filter-body]'), t = $(p, ':scope>.bp-mobile-filter-trigger'), ds = p.dataset;
    if (open && !('closing' in ds)) slot.style.width = `${slot.getBoundingClientRect().width}px`;
    p.style.width = open ? '' : slot.style.width;
    p.classList.toggle('is-open', open);
    if (b) b.hidden = !open;
    sa(t, 'aria-expanded', String(open));
    if (open) return delete ds.closing;
    ds.closing = '';
    const done = () => { if (!p.classList.contains('is-open')) { delete ds.closing; slot.style.width = p.style.width = ''; } };
    const a = p.getAnimations?.() || [];
    if (a.length) Promise.all(a.map((x) => x.finished)).then(done, done);
    else done();
  }

  function closeFilterDocks(except = null, focus = false) {
    $$(D, '[data-bp-filter-dock]>.bp-filter-panel.is-open').forEach((p) => {
      if (p === except) return;
      setFilterDock(p, false);
      if (focus) $(p, ':scope>.bp-mobile-filter-trigger')?.focus();
    });
  }

  function closeFloatingMenus(except = null) {
    $$(D, '[data-bp-floating-menu]').forEach((m) => {
      if (m === except) return;
      m.hidden = true;
      m.classList.remove('is-open');
      $$(D, `[data-bp-menu-toggle="#${m.id}"]`).forEach((t) => sa(t, 'aria-expanded', 'false'));
      syncFilterDropdownCombo(m, false);
    });
  }

  function closeNavDocks(except = null, focus = false) {
    $$(D, '[data-bp-nav-dock].is-open').forEach((d) => {
      if (d === except) return;
      d.classList.remove('is-open');
      const t = $(d, '.bp-nav-dock__toggle'), p = $(d, '.bp-nav-dock__panel');
      sa(t, 'aria-expanded', 'false');
      if (p) p.hidden = true;
      if (focus) t?.focus();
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

  on(D, 'click', (event) => {
    const t = event.target, tc = t.closest('.bp-menu-portal') ? null : t.closest('[data-bp-cards-for] [data-bp-proxy-cell]');
    if (tc) {
      const tbl = D.getElementById(tc.closest('[data-bp-cards-for]')?.dataset.bpCardsFor || '');
      const cell = tbl?.tBodies?.[0]?.rows?.[Number(tc.closest('[data-bp-table-row]')?.dataset.bpTableRow || -1)]?.cells?.[Number(tc.dataset.bpProxyCell || -1)];
      const inter = t.closest('[data-bp-proxy-interactive]');
      if (cell) {
        if (inter?.matches('input,select,textarea')) return;
        event.preventDefault();
        event.stopPropagation();
        if (inter) $$(cell, tableCardInteractiveSelector)[Number(inter.dataset.bpProxyInteractive || 0)]?.click();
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
      const d = dt.closest('[data-bp-nav-dock]'), open = !d.classList.contains('is-open'), p = $(d, '.bp-nav-dock__panel');
      if (open) { closeAllDropdowns(); closeFilterDocks(); }
      closeNavDocks(open ? d : null);
      d.classList.toggle('is-open', open);
      sa(dt, 'aria-expanded', String(open));
      if (p) p.hidden = !open;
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

  let viewportSyncFrame = 0;
  const hasOpenPortalSelect = () => !!$(D, '.bp-select-control__menu--portal:not([hidden])');
  const hasOpenFloatingDropdown = () => !!$(D, OPEN_MENU_SEL);
  function scheduleViewportSync() {
    if (!hasOpenPortalSelect() && !hasOpenFloatingDropdown()) return;
    if (viewportSyncFrame) return;
    viewportSyncFrame = requestAnimationFrame(() => {
      viewportSyncFrame = 0;
      if (hasOpenPortalSelect()) {
        const vh = window.visualViewport?.height || innerHeight;
        $$(D, '.bp-select-control').forEach((c) => {
          const m = selectMenuFor(c);
          if (!m || m.hidden) return;
          const r = $(c, '.bp-select-control__trigger')?.getBoundingClientRect();
          if (!r || r.bottom < 0 || r.top > vh) closeSelectControl(c);
          else positionSelectMenu(c);
        });
      }
      if (hasOpenFloatingDropdown()) positionOpenDropdowns();
    });
  }

  on(D, 'scroll', (e) => { if (!(e.target instanceof Element && e.target.closest('.bp-select-control__menu--portal'))) scheduleViewportSync(); }, { capture: true, passive: true });
  on(window, 'resize', scheduleViewportSync, { passive: true });
  window.visualViewport?.addEventListener('resize', scheduleViewportSync, { passive: true });

  on(D, 'input', (e) => {
    const fs = e.target.closest('[data-bp-filter-menu-search]');
    if (fs) {
      const q = bpFold(str(fs.value));
      filterMenuItems(fs.closest('.bp-filter-menu')).forEach((i) => { i.hidden = !!q && !bpFold(i.textContent || '').includes(q); });
      return positionOpenDropdowns();
    }
    const c = e.target.closest('[data-bp-cards-for] [data-bp-proxy-interactive]');
    if (!c?.matches('input,select,textarea')) return;
    const tbl = D.getElementById(c.closest('[data-bp-cards-for]')?.dataset.bpCardsFor || '');
    const orig = tbl?.tBodies?.[0]?.rows?.[Number(c.closest('[data-bp-table-row]')?.dataset.bpTableRow || -1)]?.cells?.[Number(c.closest('[data-bp-proxy-cell]')?.dataset.bpProxyCell || -1)]?.querySelectorAll(tableCardInteractiveSelector)[Number(c.dataset.bpProxyInteractive || 0)];
    if (!orig) return;
    if ('checked' in c) orig.checked = c.checked;
    orig.value = c.value;
    emit(orig);
  });

  on(D, 'keydown', (e) => {
    if (e.key === 'Escape') {
      closeSelectControls();
      closeComboboxes();
      closeLegacyDropdowns();
      if (activeDialog) closeDialog();
      else {
        closeFloatingMenus();
        if ($(D, '[data-bp-filter-dock]>.bp-filter-panel.is-open')) closeFilterDocks(null, true);
        if ($(D, '[data-bp-nav-dock].is-open')) closeNavDocks(null, true);
      }
      return;
    }
    if (e.key !== 'Tab' || !activeDialog) return;
    const f = $$(activeDialog, focusableSelector).filter((x) => !x.hidden);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); }
  });

