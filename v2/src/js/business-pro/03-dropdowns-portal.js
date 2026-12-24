  function closeSelectControls(except = null) { $$(D, '.bp-select-control').forEach((c) => { if (c !== except) closeSelectControl(c); }); }

  function closeComboboxes(except = null) {
    $$(D, '.bp-combobox').forEach((c) => {
      if (c === except) return;
      sa($(c, '.bp-combobox__menu'), 'hidden', '');
      sa($(c, '.bp-combobox__toggle'), 'aria-expanded', 'false');
      sa($(c, 'input'), 'aria-expanded', 'false');
    });
  }

  function closeLegacyDropdowns(except = null) {
    $$(D, '.bp-filter-dropdown__menu.is-open,.bp-menu-toggle-state.is-open').forEach((m) => {
      if (m === except || m.contains(except)) return;
      m.classList.remove('is-open');
      m.hidden = true;
      $$(D, `[data-bp-menu-toggle="#${m.id}"],[aria-controls="${m.id}"]`).forEach((t) => sa(t, 'aria-expanded', 'false'));
      syncFilterDropdownCombo(m, false);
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
    const d = filterDropFor(m), combo = $(d, ':scope>.bp-filter-dropdown__combo:not([hidden])');
    if (combo) return combo;
    if (m.id) {
      const id = m.id.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const ms = $$(D, `[data-bp-menu-toggle="#${id}"],[aria-controls="${id}"]`);
      const ex = ms.find((e) => e.getClientRects().length) || ms[0];
      if (ex) return ex;
    }
    return $(m.closest('.bp-overflow,.bp-filter-dropdown,.nav-dropdown,.bp-select-control,.bp-combobox'), 'button,[role="button"],.nav-link,a,input') || m.parentElement;
  }

  // Menus opened inside the mobile filter sheet are moved to <body> while open: the sheet clips its content
  // (overflow + rounded corners), which would cut the menu. They go back to their place when closed.
  const PORTAL_RESET_PROPERTIES = ['left', 'top', 'right', 'bottom', 'minWidth', 'maxHeight', 'maxWidth', 'overflowY'];
  const clearMenuPos = (m) => PORTAL_RESET_PROPERTIES.forEach((p) => m.style.removeProperty(p));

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
    target.append(m);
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

    const { vw, vh, fs, g } = vpMetrics(), gap = 6;
    const fixed = m.hasAttribute('data-bp-floating-menu') || cs.position === 'fixed';
    const pr = fixed ? { left: 0, top: 0, bottom: vh } : (m.offsetParent || m.parentElement || D.body).getBoundingClientRect();
    const tr = trig.getBoundingClientRect();
    const isFM = m.classList.contains('bp-filter-menu'), maxW = Math.min(vw - g * 2, isFM ? 400 : vw - g * 2);

    clearMenuPos(m);
    if (m.hasAttribute('data-bp-menu-match-trigger')) { m.style.width = `${rd(tr.width)}px`; m.style.minWidth = '0'; }
    else if (trig.classList.contains('bp-filter-dropdown__combo')) m.style.minWidth = `${rd(tr.width)}px`;
    const rect = m.getBoundingClientRect(), mw = Math.min(rect.width || m.offsetWidth || 260, maxW);
    const start = m.dataset.bpMenuAlign === 'start' || m.matches('.bp-overflow__menu--start,.bp-filter-dropdown__menu,.bp-filter-menu')
      || (m.classList.contains('bp-overflow__menu--actions') && m.dataset.bpMenuAlign !== 'end' && (tr.left + tr.width / 2) < vw / 2);
    const left = Math.min(Math.max(g, start ? tr.left : tr.right - mw), Math.max(g, vw - mw - g));
    const below = Math.max(0, vh - tr.bottom - gap - g), above = Math.max(0, tr.top - gap - g), upPref = !!trig.closest?.('.bp-data-toolbar--bottom');
    const openUp = isFM ? (upPref ? above >= rect.height : rect.height > below && above >= rect.height) : upPref ? above > 0 && (above >= rect.height || above > below) : rect.height > below && above > below;
    const pinFM = isFM && rect.height > 0 && !openUp && rect.height > below;
    const maxH = Math.max(96, Math.min(isFM ? Infinity : openUp ? above : below, vh - g * 2));

    Object.assign(m.style, {
      left: `${rd(left - pr.left)}px`, right: 'auto',
      top: pinFM ? `${rd(Math.max(g, vh - g - rect.height) - pr.top)}px` : openUp ? 'auto' : `${rd(tr.bottom + gap - pr.top)}px`,
      bottom: openUp ? `${rd(pr.bottom - tr.top + gap)}px` : 'auto',
      maxHeight: `${rd(maxH)}px`, maxWidth: `${rd(maxW)}px`, overflowY: isFM ? 'hidden' : 'auto',
    });

    const isNav = m.matches('.bp-nav-grid'), isFP = m.matches('.bp-filter-panel');
    if (isNav || isFP) {
      const host = trig.closest(isNav ? '.bp-app-header__inner' : '.bp-data-toolbar');
      if (host) {
        const hr = host.getBoundingClientRect(), top = rd(tr.bottom + 16);
        let pw = hr.width;
        if (isNav) {
          m.classList.toggle('bp-nav-grid--single', $$(m, '.bp-nav-grid__section').filter((s) => !s.hidden).length <= 1);
          if (vw >= 768) requestAnimationFrame(() => $(m, '[data-bp-nav-search]')?.focus({ preventScroll: true }));
          pw = !m.matches('.bp-nav-grid--switcher') ? Math.min(vw - 16, 23.5 * fs) : vw >= 768 ? Math.min(hr.width, Math.max(340, rd(22 * fs))) : pw;
        }
        if (isFP && vw >= 768) {
          const srcs = $$(m, '[data-bp-mobile-filter-source]');
          const cols = Math.max(1, ...srcs.map((s) => [...s.children].filter((c) => !c.hidden).length));
          const cg = parseFloat(srcs[0] ? getComputedStyle(srcs[0]).columnGap : '8') || 8;
          const chr = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((a, k) => a + parseFloat(cs[k]), 0);
          const maxC = Math.max(1, Math.floor((hr.width - chr + cg) / (12 * fs + cg)));
          const bal = Math.ceil(cols / Math.ceil(cols / maxC));
          pw = Math.min(hr.width, Math.ceil(chr + bal * 12 * fs + (bal - 1) * cg) + 1);
        }
        const pUp = upPref && isFP;
        m.classList.toggle('is-opening-up', pUp);
        Object.assign(m.style, {
          left: `${rd(isNav ? Math.max(8, Math.min(hr.right - pw, vw - 8 - pw)) : hr.left)}px`, right: 'auto',
          width: `${rd(pw)}px`, maxWidth: `${rd(pw)}px`,
          top: pUp ? 'auto' : `${top}px`, bottom: pUp ? `${rd(vh - tr.top + 16)}px` : 'auto',
          maxHeight: `${Math.max(96, rd(pUp ? tr.top - 16 - g : vh - top - g))}px`,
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

