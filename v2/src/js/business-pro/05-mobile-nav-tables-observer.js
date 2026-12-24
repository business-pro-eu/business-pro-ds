  function enhanceMobileNav(nav) {
    if (!nav?.classList?.contains('bp-mobile-nav')) return;
    let track = $(nav, ':scope > .bp-mobile-nav__track');
    if (!track) {
      const items = [...nav.children].filter((c) => c.classList.contains('bp-mobile-nav__item'));
      if (!items.length) return;
      track = mk('div', 'bp-mobile-nav__track');
      track.append(...items);
      nav.replaceChildren(track);
      nav.classList.add('bp-mobile-nav--enhanced');
    }
    const vis = $$(track, '.bp-mobile-nav__item').filter((i) => !i.hidden && ga(i, 'aria-hidden') !== 'true' && getComputedStyle(i).display !== 'none');
    const n = vis.length, vc = Math.max(1, Math.min(5, n)), full = nav.classList.contains('bp-mobile-nav--5') || n > 5, rc = nav.classList.contains('bp-mobile-nav--5') ? 5 : vc;
    const tw = full ? '100%' : `calc(${(rc * 4.25).toFixed(2)}rem + ${Math.max(0, rc - 1)} * var(--bp-mobile-nav-gap))`;
    nav.style.setProperty('--bp-mobile-nav-visible', String(vc));
    nav.style.setProperty('--bp-mobile-nav-track-width', tw);
    nav.style.setProperty('--bp-mobile-nav-shell-width', full ? '100%' : `calc(${tw.slice(5, -1)} + (var(--bp-space-1) * 2))`);
    nav.classList.toggle('bp-mobile-nav--scrollable', n > 5);
    requestAnimationFrame(() => vis.find((i) => ga(i, 'aria-current') === 'page')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }));
  }

  function enhanceMobileNavs(root = D) {
    const closestNav = root.closest?.('.bp-mobile-nav');
    if (closestNav) enhanceMobileNav(closestNav);
    each(root, '.bp-mobile-nav', enhanceMobileNav);
  }

  const tableCardInteractiveSelector = 'a, button, input, select, textarea, [tabindex], [role="button"], .bp-interactive-text';
  const responsiveTableObservers = new WeakMap();
  const emptyCardValueTokens = new Set(['', '-', '–', '—', 'n/a', 'na', 'null', 'undefined']);

  function isEmptyCardValue(element) {
    if (!element) return true;
    const text = String(element.textContent || '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .trim()
      .toLowerCase();
    if (emptyCardValueTokens.has(text)) return true;
    if (text) return false;
    return !element.querySelector('button, input, select, textarea, img, video, canvas, svg, .bp-icon, [class*="fa-"]');
  }

  function pruneEmptyRecordCardFields(r = D) {
    each(r, '.bp-record-card__details,.bp-data-card__meta', (list) => {
      $$(list, ':scope>dt').forEach((l) => { const v = l.nextElementSibling; if (v?.matches('dd') && isEmptyCardValue(v)) { l.remove(); v.remove(); } });
      if (!$(list, ':scope>dt')) list.remove();
    });
  }

  function cloneTableCardCell(cell, idx) {
    const w = mk('span', 'bp-table-card-value', { 'data-bp-proxy-cell': String(idx) });
    [...cell.childNodes].forEach((n) => w.append(n.cloneNode(true)));
    $$(w, '.bp-select-control').forEach((c) => {
      const s = $(c, ':scope>select');
      if (!s) return;
      s.classList.remove('bp-sr-only');
      s.removeAttribute('tabindex');
      s.removeAttribute('aria-hidden');
      c.replaceWith(s);
    });
    $$(w, '[id]').forEach((n) => n.removeAttribute('id'));
    $$(w, '[for]').forEach((n) => n.removeAttribute('for'));
    $$(w, tableCardInteractiveSelector).forEach((n, i) => { n.dataset.bpProxyInteractive = String(i); });
    return w;
  }

  function normalizeRecordCardField(label) {
    const n = bpFold(label).trim().replace(/\s+/g, ' ');
    if (['phone', 'telefon', 'tel'].includes(n)) return 'phone';
    if (['email', 'e-mail', 'mail'].includes(n)) return 'email';
    if (['website', 'site', 'web'].includes(n)) return 'website';
    return n.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function renderResponsiveTableCards(table) {
    const shell = table?.closest('.bp-table-shell');
    if (!shell) return;
    let cards = shell.nextElementSibling;
    if (!cards?.matches?.(`[data-bp-cards-for="${table.id}"]`)) {
      cards = mk('div', 'bp-data-cards bp-data-cards--grid', { 'data-bp-cards-for': table.id });
      shell.after(cards);
    }
    const headers = $$(table, 'thead th'), rows = $$(table, 'tbody tr');
    if (!rows.length || (rows.length === 1 && rows[0].cells.length === 1 && rows[0].cells[0].hasAttribute('colspan'))) {
      const empty = mk('div', 'bp-empty bp-empty--compact');
      empty.append(mk('span', '', null, str(rows[0]?.textContent) || 'Nu există înregistrări.'));
      return cards.replaceChildren(empty);
    }
    const ds = table.dataset;
    const titleIdx = Math.max(0, Number(ds.bpCardsTitleColumn || 0));
    const subIdx = ds.bpCardsSubtitleColumn === undefined ? -1 : Number(ds.bpCardsSubtitleColumn);
    const hdrField = normalizeRecordCardField(ds.bpCardsHeaderField || '');
    const hdrIdx = hdrField ? headers.findIndex((h) => normalizeRecordCardField(h.textContent || '') === hdrField) : Number(ds.bpCardsHeaderColumn ?? -1);
    const chipIdxs = String(ds.bpCardsChipColumns || '').split(',').map((v) => v.trim()).filter(Boolean).map(Number).filter((v) => Number.isInteger(v) && v >= 0);
    let actIdx = Number(ds.bpCardsActionColumn ?? -1);
    if (actIdx < 0) actIdx = headers.findIndex((h) => /acțiuni|actiuni/i.test(h.textContent || ''));

    cards.replaceChildren(...rows.map((row, ri) => {
      const cells = [...row.cells], art = mk('article', 'bp-record-card', { 'data-bp-table-row': String(ri) });
      const hdr = mk('header', 'bp-record-card__header'), tg = mk('div', 'bp-record-card__title-group'), ttl = mk('span', 'bp-record-card__title');
      if (cells[titleIdx]) ttl.append(cloneTableCardCell(cells[titleIdx], titleIdx));
      tg.append(ttl);
      if (subIdx >= 0 && cells[subIdx]) { const s = mk('span', 'bp-record-card__subtitle'); s.append(cloneTableCardCell(cells[subIdx], subIdx)); tg.append(s); }
      hdr.append(tg);
      if (hdrIdx >= 0 && cells[hdrIdx] && !isEmptyCardValue(cells[hdrIdx])) {
        const hm = mk('div', 'bp-record-card__header-meta', hdrField ? { 'data-bp-card-field': hdrField } : null);
        hm.append(cloneTableCardCell(cells[hdrIdx], hdrIdx));
        hdr.append(hm);
      }
      art.append(hdr);

      const det = mk('dl', 'bp-record-card__details');
      cells.forEach((cell, ci) => {
        if (ci === titleIdx || ci === subIdx || ci === hdrIdx || ci === actIdx || chipIdxs.includes(ci)) return;
        const lbl = str(headers[ci]?.textContent);
        if (!lbl) return;
        const fk = normalizeRecordCardField(lbl), a = fk ? { 'data-bp-card-field': fk } : null, dd = mk('dd', '', a);
        dd.append(cloneTableCardCell(cell, ci));
        if (!isEmptyCardValue(dd)) det.append(mk('dt', '', a, lbl), dd);
      });
      if (det.children.length) art.append(det);

      const cCells = chipIdxs.filter((i) => cells[i]);
      if (cCells.length) {
        const sec = mk('section', 'bp-record-card__chips-section'), ct = str(ds.bpCardsChipsTitle);
        if (ct) sec.append(mk('p', 'bp-record-card__chips-title', null, ct));
        const chips = mk('div', 'bp-record-card__chips');
        cCells.forEach((i) => {
          const lbl = str(headers[i]?.textContent), fk = normalizeRecordCardField(lbl);
          const chip = mk('span', 'bp-record-card__chip', fk ? { 'data-bp-card-field': fk } : null), val = mk('span', 'bp-record-card__chip-value');
          if (isEmptyCardValue(cells[i])) { chip.classList.add('is-empty'); val.textContent = '—'; }
          else val.append(cloneTableCardCell(cells[i], i));
          chip.append(val);
          if (lbl) chip.append(mk('span', 'bp-record-card__chip-label', null, lbl));
          chips.append(chip);
        });
        sec.append(chips);
        art.append(sec);
      }

      if (actIdx >= 0 && (str(cells[actIdx]?.textContent) || $(cells[actIdx], tableCardInteractiveSelector))) {
        const ftr = mk('footer', 'bp-record-card__footer');
        ftr.append(cloneTableCardCell(cells[actIdx], actIdx));
        art.append(ftr);
      }
      return art;
    }));
  }

  const mobileCardsMedia = window.matchMedia?.('(max-width: 47.999rem)') || null;
  const responsiveTableFrames = new WeakMap();

  function scheduleResponsiveTableCards(table) {
    if (!table?.isConnected) return;
    if (mobileCardsMedia && !mobileCardsMedia.matches) {
      table.dataset.bpCardsDirty = '1';
      return;
    }
    if (responsiveTableFrames.has(table)) return;
    const frameId = requestAnimationFrame(() => {
      responsiveTableFrames.delete(table);
      if (!table.isConnected) return;
      delete table.dataset.bpCardsDirty;
      renderResponsiveTableCards(table);
    });
    responsiveTableFrames.set(table, frameId);
  }

  mobileCardsMedia?.addEventListener?.('change', (e) => {
    if (!e.matches) return;
    $$(D, 'table[data-bp-responsive-cards][data-bp-cards-dirty="1"]').forEach((t) => { delete t.dataset.bpCardsDirty; renderResponsiveTableCards(t); });
  });

  function enhanceResponsiveTable(t) {
    if (!t?.matches?.('table[data-bp-responsive-cards]')) return;
    let shell = t.closest('.bp-table-shell');
    if (!shell && t.parentElement) { shell = t.parentElement; shell.classList.add('bp-table-shell'); }
    if (!shell) return;
    if (!t.id) t.id = `bp-table-${Math.random().toString(36).slice(2)}`;
    t.dataset.bpCardsEnhanced = 'true';
    shell.classList.add('bp-table-shell--responsive');
    if (!mobileCardsMedia || mobileCardsMedia.matches) { delete t.dataset.bpCardsDirty; renderResponsiveTableCards(t); }
    else t.dataset.bpCardsDirty = '1';
    if (!responsiveTableObservers.has(t)) {
      const o = new MutationObserver(() => scheduleResponsiveTableCards(t));
      o.observe(t, { childList: true, subtree: true, characterData: true });
      responsiveTableObservers.set(t, o);
    }
  }

  function enhanceResponsiveTables(root = D) {
    each(root, 'table[data-bp-responsive-cards]', enhanceResponsiveTable);
  }

  const nodeEnhancers = [enhanceSelects, enhanceComboboxes, enhanceMobileNavs, enhanceResponsiveTables, enhanceFilterDropdowns, enhanceFilterPanels, enhanceInputActions, initOtpInputs, pruneEmptyRecordCardFields, syncThemeLogos];
  const pendingAddedNodes = new Set(), pendingDetails = new Set();
  let domMutationFrame = 0;

  function flushDomMutations() {
    domMutationFrame = 0;
    pendingDetails.forEach((d) => { if (d.isConnected) pruneEmptyRecordCardFields(d); });
    pendingDetails.clear();
    pendingAddedNodes.forEach((node) => { if (node.isConnected) nodeEnhancers.forEach((fn) => fn(node)); });
    pendingAddedNodes.clear();
  }

  new MutationObserver((ms) => {
    let work = false;
    for (const m of ms) {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const dd = m.type === 'childList' ? el?.closest?.('.bp-filter-dropdown') : null;
      if (dd) { pendingAddedNodes.add(dd); work = true; }
      const det = el?.closest?.('.bp-record-card__details,.bp-data-card__meta');
      if (det) { pendingDetails.add(det); work = true; }
      for (const n of m.addedNodes) if (n.nodeType === 1) { pendingAddedNodes.add(n); work = true; }
    }
    if (work && !domMutationFrame) domMutationFrame = requestAnimationFrame(flushDomMutations);
  }).observe(D.body || D.documentElement, { childList: true, subtree: true, characterData: true });

  let dropdownPositionFrame = 0;
  const scheduleOpenDropdownSync = (m) => {
    cancelAnimationFrame(dropdownPositionFrame);
    dropdownPositionFrame = requestAnimationFrame(() => { if (m) closeAllDropdowns(m); positionOpenDropdowns(); });
  };

  new MutationObserver((ms) => {
    for (const m of ms) {
      const t = m.target;
      if (!(t instanceof Element)) continue;
      const closed = t.hidden || !t.classList.contains('is-open');
      if (closed && t.matches('.bp-filter-dropdown__menu')) syncFilterDropdownCombo(t, false);
      if (t._bpHome && closed) { unportalMenu(t); continue; }
      const pf = m.attributeName === 'hidden' && t.matches('[data-bp-mobile-filter-source]>*') ? t.closest('.bp-filter-panel.is-open') : null;
      const om = pf || (t.matches('[data-bp-floating-menu]:not([hidden]),.bp-filter-dropdown__menu.is-open,.bp-menu-toggle-state.is-open') ? t : t.matches('.bp-nav-dropdown.is-open') ? $(t, '.nav-dropdown-menu') : null);
      if (om) scheduleOpenDropdownSync(om);
    }
  }).observe(D.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });

