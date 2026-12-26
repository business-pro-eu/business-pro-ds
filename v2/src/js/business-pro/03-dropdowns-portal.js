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
    closeFloatingMenus(except?.matches?.('[data-bp-floating-menu]') ? except : visibleDropdownTrigger(except)?.closest?.('.bp-filter-panel') || null);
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
  const clearMenuPos = (m) => 'left top right bottom width minWidth maxHeight maxWidth overflowY'.split(' ').forEach((p) => { m.style[p] = ''; });

  function portalMenu(m, trig = null) {
    if (m._bpHome) return;
    const target = (m.closest?.('.bp-table-shell--responsive') && !m.getClientRects().length && trig?.isConnected && trig.getClientRects().length)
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
    const dp = m.parentElement?.closest?.('.bp-filter-panel.is-open');
    if (dp) {
      clearMenuPos(m);
      return positionDropdownInViewport(dp, visibleDropdownTrigger(dp));
    }
    const fixed = m.hasAttribute('data-bp-floating-menu') || cs.position === 'fixed';
    const pr = fixed ? { left: 0, top: 0, bottom: vh } : (m.offsetParent || m.parentElement || D.body).getBoundingClientRect();
    const st = m.style, cl = m.classList, has = (c) => cl.contains(c), isFM = has('bp-filter-menu'), isAct = has('bp-overflow__menu--actions'), isFD = has('bp-filter-dropdown__menu'), isFP = has('bp-filter-panel');
    const fm = isFM && !isFD, tr = trig.getBoundingClientRect(), tw = rd(tr.width), yD = tr.bottom, yU = tr.top;
    const maxW = Math.min(vw - g * 2, isFD ? rd(21.5 * fs) : isFM ? 400 : vw - g * 2);

    clearMenuPos(m);
    if (m.hasAttribute('data-bp-menu-match-trigger')) { st.width = `${tw}px`; st.minWidth = '0'; }
    else if (isFD) st.minWidth = `${Math.max(tw, rd(13 * fs))}px`;
    else if (isAct && !isFP && trig.matches('.bp-button:not(.bp-icon-button)')) st.minWidth = `${Math.max(tw, rd(11 * fs))}px`;
    const rect = m.getBoundingClientRect(), mw = Math.min(rect.width || m.offsetWidth || 260, maxW), rh = rect.height;
    const spR = vw - tr.right, al = m.dataset.bpMenuAlign || ((has('bp-overflow__menu--start') && !isFD) || (!isAct && !isFD && isFM) || tr.left * 13 < spR * 7 ? 'start' : spR * 13 < tr.left * 7 ? 'end' : 'center');
    const left = Math.min(Math.max(g, al === 'end' ? tr.right - mw : al === 'center' ? rd(tr.left + (tr.width - mw) / 2) : tr.left), Math.max(g, vw - mw - g));
    const below = Math.max(0, vh - yD - 6 - g), above = Math.max(0, yU - 6 - g), upPref = !!trig.closest?.('.bp-data-toolbar--bottom');
    const openUp = isFM ? (upPref ? above >= rh : rh > below && above >= rh) : upPref ? above > 0 && (above >= rh || above > below) : rh > below && above > below;
    const pinFM = fm && rh > 0 && !openUp && rh > below;
    const maxH = Math.max(96, Math.min(fm ? Infinity : openUp ? above : below, vh - g * 2));

    Object.assign(st, {
      left: `${left - pr.left}px`, right: 'auto',
      top: pinFM ? `${rd(Math.max(g, vh - g - rect.height) - pr.top)}px` : openUp ? 'auto' : `${yD + 6 - pr.top}px`,
      bottom: openUp ? `${pr.bottom - yU + 6}px` : 'auto',
      maxHeight: `${rd(maxH)}px`, maxWidth: `${rd(maxW)}px`, overflowY: isFM || isFP ? 'hidden' : 'auto',
    });

    if (has('bp-nav-grid')) {
      const host = trig.closest('.bp-app-header__inner');
      if (host) {
        const hr = host.getBoundingClientRect(), top = rd(tr.bottom + 16);
        cl.toggle('bp-nav-grid--single', $$(m, '.bp-nav-grid__section').filter((s) => !s.hidden).length <= 1);
        if (vw >= 768) requestAnimationFrame(() => $(m, '[data-bp-nav-search]')?.focus({ preventScroll: true }));
        const pw = !has('bp-nav-grid--switcher') ? Math.min(vw - 16, 23.5 * fs) : vw >= 768 ? Math.min(hr.width, Math.max(340, rd(22 * fs))) : hr.width;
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

