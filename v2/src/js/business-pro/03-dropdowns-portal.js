  function closeSelectControls(except = null) { $$(D, '.bp-select-control').forEach((c) => { if (c !== except) closeSelectControl(c); }); }

  function closeComboboxes(except = null) {
    $$(D, '.bp-combobox').forEach((c) => {
      if (c === except) return;
      sa($(c, '.bp-combobox__menu'), 'hidden', '');
      sa($(c, '.bp-combobox__toggle'), 'aria-expanded', 'false');
      sa($(c, 'input'), 'aria-expanded', 'false');
    });
  }

  function closeMenuEl(m, sel) {
    m.hidden = true;
    m.classList.remove('is-open');
    if (sel) $$(D, sel).forEach((t) => sa(t, 'aria-expanded', 'false'));
    syncFilterDropdownCombo(m, false);
  }

  function closeLegacyDropdowns(except = null) {
    $$(D, '.bp-filter-dropdown__menu.is-open,.bp-menu-toggle-state.is-open').forEach((m) => {
      if (m !== except && !m.contains(except)) closeMenuEl(m, `[data-bp-menu-toggle="#${m.id}"],[aria-controls="${m.id}"]`);
    });
    $$(D, '.bp-nav-dropdown.is-open').forEach((r) => {
      const m = $(r, '.nav-dropdown-menu');
      if (r === except || m === except || r.contains(except)) return;
      r.classList.remove('is-open');
      sa($(r, '[aria-expanded="true"]'), 'aria-expanded', 'false');
    });
  }

  function closeAllDropdowns(except = null) {
    closeSelectControls(except?.closest?.('.bp-select-control') || null);
    closeComboboxes(except?.closest?.('.bp-combobox') || null);
    closeFloatingMenus(except?.matches?.('[data-bp-floating-menu]') ? except : (except ? visibleDropdownTrigger(except)?.closest?.('.bp-filter-panel') || null : null));
    closeLegacyDropdowns(except);
  }

  const eventTargetInsideSelect = (e) => !!e?.target?.closest?.('.bp-select-control,.bp-select-control__menu--portal');

  function visibleDropdownTrigger(m) {
    if (!m) return null;
    if (m.id) {
      const id = CSS.escape(m.id);
      const ms = $$(D, `[data-bp-menu-toggle="#${id}"],[aria-controls="${id}"]`);
      const ex = ms.find((e) => e.getClientRects().length) || ms[0];
      if (ex) return ex;
    }
    return $(m.closest('.bp-overflow,.bp-filter-dropdown,.nav-dropdown,.bp-select-control,.bp-combobox'), 'button,[role="button"],.nav-link,a,input') || m.parentElement;
  }

  // Menus opened inside the mobile filter sheet are moved to <body> while open: the sheet clips its content
  // (overflow + rounded corners), which would cut the menu. They go back to their place when closed.
  const clearMenuPos = (m) => 'left top right bottom width minWidth maxHeight maxWidth overflowY paddingTop paddingBottom'.split(' ').forEach((p) => { m.style[p] = ''; });

  function portalMenu(m, trig = null) {
    if (m._bpHome) return;
    const target = m.parentElement?.closest?.('.bp-filter-panel')
      ? D.body
      : (m.closest?.('.bp-table-shell--responsive') && !m.getClientRects().length && trig?.isConnected && trig.getClientRects().length)
        ? (trig.closest('.bp-overflow') || trig.parentElement) : null;
    if (!target) return;
    const table = m.closest('table[data-bp-responsive-cards]');
    m._bpHome = { parent: m.parentNode, next: m.nextSibling, table };
    m.classList.add('bp-menu-portal');
    const af = m.contains(D.activeElement) ? D.activeElement : null;
    target.append(m);
    af?.focus({ preventScroll: true });
    discardTableMutations(table);
  }

  function discardTableMutations(t) {
    if (t && typeof responsiveTableObservers !== 'undefined') responsiveTableObservers.get(t)?.takeRecords();
  }

  function unportalMenu(m) {
    const h = m._bpHome;
    if (!h) return;
    delete m._bpHome;
    m.classList.remove('bp-menu-portal');
    clearMenuPos(m);
    h.parent.insertBefore(m, h.next?.parentNode === h.parent ? h.next : null);
    discardTableMutations(h.table);
  }

  function positionDropdownInViewport(m, trig = visibleDropdownTrigger(m)) {
    if (!m || !trig || !m.isConnected) return;
    portalMenu(m, trig);
    const cs = getComputedStyle(m);
    if (m.hidden || cs.display === 'none' || cs.visibility === 'hidden') return;
    syncFilterMenuSearchVisibility(m);

    const { vw, vh, fs, g } = vpMetrics();
    const fixed = m.hasAttribute('data-bp-floating-menu') || cs.position === 'fixed';
    const pr = fixed ? { left: 0, top: 0, bottom: vh } : (m.offsetParent || m.parentElement || D.body).getBoundingClientRect();
    const st = m.style, isFM = m.classList.contains('bp-filter-menu'), isAct = m.classList.contains('bp-overflow__menu--actions'), isCombo = !!$(m, ':scope>.bp-filter-dropdown__combo:not([hidden])');
    const isExt = !isCombo && m.classList.contains('bp-filter-dropdown__menu') && trig.matches('.bp-button:not(.bp-icon-button)'), fm = isFM && !isCombo && !isExt, att = isCombo || isExt, gap = att ? 0 : 6;
    if (isExt) trig.style.width = '';
    const tr = trig.getBoundingClientRect();
    let yD = att ? tr.top : tr.bottom, yU = att ? tr.bottom : tr.top;
    const maxW = Math.min(vw - g * 2, isCombo ? rd(tr.width * 2) : isFM ? 400 : vw - g * 2);

    clearMenuPos(m);
    if (m.hasAttribute('data-bp-menu-match-trigger')) { st.width = `${rd(tr.width)}px`; st.minWidth = '0'; }
    else if (att) { if (isCombo) { st.width = 'max-content'; st.maxWidth = `${rd(maxW)}px`; } st.minWidth = `${rd(tr.width)}px`; }
    else if (isAct && trig.matches('.bp-button:not(.bp-icon-button)')) { st.minWidth = `${rd(Math.max(tr.width, 11 * fs))}px`; }
    const rect = m.getBoundingClientRect(), mw = Math.min(rect.width || m.offsetWidth || 260, maxW), eh = isExt ? rd(tr.height + 4) : 0, rh = rect.height + eh;
    const start = m.dataset.bpMenuAlign === 'start' || (!isExt && m.matches('.bp-overflow__menu--start,.bp-filter-dropdown__menu'))
      || (!isExt && !isAct && m.matches('.bp-filter-menu'))
      || (isAct && m.dataset.bpMenuAlign !== 'end' && (tr.left + tr.width / 2) < vw / 2);
    let left = Math.min(Math.max(g, start ? tr.left : tr.right - mw), Math.max(g, vw - mw - g));
    const below = Math.max(0, vh - yD - gap - g), above = Math.max(0, yU - gap - g), upPref = !!trig.closest?.('.bp-data-toolbar--bottom');
    const openUp = isFM ? (upPref ? above >= rh : rh > below && above >= rh) : upPref ? above > 0 && (above >= rh || above > below) : rh > below && above > below;
    const pinFM = fm && rh > 0 && !openUp && rh > below;
    const maxH = Math.max(96, Math.min(fm ? Infinity : openUp ? above : below, vh - g * 2));
    if (isCombo) m.classList.toggle('is-opening-up', openUp);
    if (isExt) {
      st.width = trig.style.width = `${Math.ceil(mw)}px`;
      st[openUp ? 'paddingBottom' : 'paddingTop'] = `${eh}px`;
      const nr = trig.getBoundingClientRect();
      left = nr.left; yD = nr.top; yU = nr.bottom;
    }

    Object.assign(st, {
      left: `${left - pr.left}px`, right: 'auto',
      top: pinFM ? `${rd(Math.max(g, vh - g - rect.height) - pr.top)}px` : openUp ? 'auto' : `${yD + gap - pr.top}px`,
      bottom: openUp ? `${pr.bottom - yU + gap}px` : 'auto',
      maxHeight: `${rd(maxH)}px`, maxWidth: `${rd(maxW)}px`, overflowY: isFM ? 'hidden' : 'auto',
    });

    if (m.matches('.bp-nav-grid')) {
      const host = trig.closest('.bp-app-header__inner');
      if (host) {
        const hr = host.getBoundingClientRect(), top = rd(tr.bottom + 16);
        m.classList.toggle('bp-nav-grid--single', $$(m, '.bp-nav-grid__section').filter((s) => !s.hidden).length <= 1);
        if (vw >= 768) requestAnimationFrame(() => $(m, '[data-bp-nav-search]')?.focus({ preventScroll: true }));
        const pw = !m.matches('.bp-nav-grid--switcher') ? Math.min(vw - 16, 23.5 * fs) : vw >= 768 ? Math.min(hr.width, Math.max(340, rd(22 * fs))) : hr.width;
        Object.assign(st, {
          left: `${rd(Math.max(8, Math.min(hr.right - pw, vw - 8 - pw)))}px`, right: 'auto',
          width: `${rd(pw)}px`, maxWidth: `${rd(pw)}px`, top: `${top}px`, bottom: 'auto',
          maxHeight: `${Math.max(96, rd(vh - top - g))}px`,
        });
      }
    }
  }

  function positionOpenDropdowns() {
    $$(D, OPEN_MENU_SEL).forEach((m) => {
      syncFilterDropdownCombo(m, true);
      positionDropdownInViewport(m);
    });
  }

