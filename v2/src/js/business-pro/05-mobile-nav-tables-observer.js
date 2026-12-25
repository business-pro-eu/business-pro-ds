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
    const tw = full ? '100%' : `calc(${(rc * 4.25).toFixed(2)}rem + ${Math.max(0, rc - 1)} * var(--bp-mobile-nav-gap))`, ns = nav.style;
    ns.setProperty('--bp-mobile-nav-visible', String(vc));
    ns.setProperty('--bp-mobile-nav-track-width', tw);
    ns.setProperty('--bp-mobile-nav-shell-width', full ? '100%' : `calc(${tw.slice(5, -1)} + (var(--bp-space-1) * 2))`);
    nav.classList.toggle('bp-mobile-nav--scrollable', n > 5);
    requestAnimationFrame(() => vis.find((i) => ga(i, 'aria-current') === 'page')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }));
  }

  function enhanceMobileNavs(root = D) {
    const closestNav = root.closest?.('.bp-mobile-nav');
    if (closestNav) enhanceMobileNav(closestNav);
    each(root, '.bp-mobile-nav', enhanceMobileNav);
  }

  const rtIntSel = 'a, button, input, select, textarea, [tabindex], [role="button"], .bp-interactive-text';
  const responsiveTableObservers = new WeakMap();
  const emptyVals = new Set(['', '-', '–', '—', 'n/a', 'na', 'null', 'undefined']);

  function isEmptyVal(el) {
    if (!el) return true;
    const t = String(el.textContent || '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ').trim().toLowerCase();
    return emptyVals.has(t) || (!t && !$(el, 'button,input,select,textarea,img,video,canvas,svg,.bp-icon,[class*="fa-"]'));
  }

  function pruneEmptyRecordCardFields(r = D) {
    each(r, '.bp-record-card__details,.bp-data-card__meta', (list) => {
      $$(list, ':scope>dt').forEach((l) => { const v = l.nextElementSibling; if (v?.matches('dd') && isEmptyVal(v)) { l.remove(); v.remove(); } });
      if (!$(list, ':scope>dt')) list.remove();
    });
  }

  function cloneCell(cell, idx) {
    const w = mk('span', 'bp-table-card-value', { 'data-bp-proxy-cell': String(idx) });
    [...cell.childNodes].forEach((n) => w.append(n.cloneNode(true)));
    $$(w, '.bp-select-control').forEach((c) => {
      const s = $(c, ':scope>select');
      if (!s) return;
      s.classList.remove('bp-sr-only');
      ra(s, 'tabindex');
      ra(s, 'aria-hidden');
      c.replaceWith(s);
    });
    $$(w, '[id],[for]').forEach((n) => { ra(n, 'id'); ra(n, 'for'); });
    $$(w, rtIntSel).forEach((n, i) => { n.dataset.bpProxyInteractive = String(i); });
    return w;
  }

  function normField(label) {
    const n = bpFold(label).trim().replace(/\s+/g, ' ');
    return ({ telefon: 'phone', tel: 'phone', 'e-mail': 'email', mail: 'email', site: 'website', web: 'website' })[n] || n.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function renderRt(table) {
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
    const titleIdx = Math.max(0, +(ds.bpCardsTitleColumn || 0));
    const subIdx = ds.bpCardsSubtitleColumn === undefined ? -1 : +ds.bpCardsSubtitleColumn;
    const hdrField = normField(ds.bpCardsHeaderField || '');
    const hdrIdx = hdrField ? headers.findIndex((h) => normField(h.textContent || '') === hdrField) : +(ds.bpCardsHeaderColumn ?? -1);
    const chipIdxs = String(ds.bpCardsChipColumns || '').split(',').map((v) => v.trim()).filter(Boolean).map(Number).filter((v) => Number.isInteger(v) && v >= 0);
    let actIdx = +(ds.bpCardsActionColumn ?? -1);
    if (actIdx < 0) actIdx = headers.findIndex((h) => /acțiuni|actiuni/i.test(h.textContent || ''));

    cards.replaceChildren(...rows.map((row, ri) => {
      const cells = [...row.cells], art = mk('article', 'bp-record-card', { 'data-bp-table-row': String(ri) });
      const hdr = mk('header', 'bp-record-card__header'), tg = mk('div', 'bp-record-card__title-group'), ttl = mk('span', 'bp-record-card__title');
      if (cells[titleIdx]) ttl.append(cloneCell(cells[titleIdx], titleIdx));
      tg.append(ttl);
      if (subIdx >= 0 && cells[subIdx]) { const s = mk('span', 'bp-record-card__subtitle'); s.append(cloneCell(cells[subIdx], subIdx)); tg.append(s); }
      hdr.append(tg);
      if (hdrIdx >= 0 && cells[hdrIdx] && !isEmptyVal(cells[hdrIdx])) {
        const hm = mk('div', 'bp-record-card__header-meta', hdrField ? { 'data-bp-card-field': hdrField } : null);
        hm.append(cloneCell(cells[hdrIdx], hdrIdx));
        hdr.append(hm);
      }
      art.append(hdr);

      const det = mk('dl', 'bp-record-card__details');
      cells.forEach((cell, ci) => {
        if (ci === titleIdx || ci === subIdx || ci === hdrIdx || ci === actIdx || chipIdxs.includes(ci)) return;
        const lbl = str(headers[ci]?.textContent);
        if (!lbl) return;
        const fk = normField(lbl), a = fk ? { 'data-bp-card-field': fk } : null, dd = mk('dd', '', a);
        dd.append(cloneCell(cell, ci));
        if (!isEmptyVal(dd)) det.append(mk('dt', '', a, lbl), dd);
      });
      if (det.children.length) art.append(det);

      const cCells = chipIdxs.filter((i) => cells[i]);
      if (cCells.length) {
        const sec = mk('section', 'bp-record-card__chips-section'), ct = str(ds.bpCardsChipsTitle);
        if (ct) sec.append(mk('p', 'bp-record-card__chips-title', null, ct));
        const chips = mk('div', 'bp-record-card__chips');
        cCells.forEach((i) => {
          const lbl = str(headers[i]?.textContent), fk = normField(lbl);
          const chip = mk('span', 'bp-record-card__chip', fk ? { 'data-bp-card-field': fk } : null), val = mk('span', 'bp-record-card__chip-value');
          if (isEmptyVal(cells[i])) { chip.classList.add('is-empty'); val.textContent = '—'; }
          else val.append(cloneCell(cells[i], i));
          chip.append(val);
          if (lbl) chip.append(mk('span', 'bp-record-card__chip-label', null, lbl));
          chips.append(chip);
        });
        sec.append(chips);
        art.append(sec);
      }

      if (actIdx >= 0 && (str(cells[actIdx]?.textContent) || $(cells[actIdx], rtIntSel))) {
        const ftr = mk('footer', 'bp-record-card__footer');
        ftr.append(cloneCell(cells[actIdx], actIdx));
        art.append(ftr);
      }
      return art;
    }));
  }

  const mobMQ = window.matchMedia?.('(max-width: 47.999rem)') || null;
  const rtFrames = new WeakMap();

  function schedRt(table) {
    if (!table?.isConnected) return;
    if (mobMQ && !mobMQ.matches) {
      table.dataset.bpCardsDirty = '1';
      return;
    }
    if (rtFrames.has(table)) return;
    const frameId = requestAnimationFrame(() => {
      rtFrames.delete(table);
      if (!table.isConnected) return;
      delete table.dataset.bpCardsDirty;
      renderRt(table);
    });
    rtFrames.set(table, frameId);
  }

  mobMQ?.addEventListener?.('change', (e) => {
    if (!e.matches) return;
    $$(D, 'table[data-bp-responsive-cards][data-bp-cards-dirty="1"]').forEach((t) => { delete t.dataset.bpCardsDirty; renderRt(t); });
  });

  function enhanceResponsiveTable(t) {
    if (!t?.matches?.('table[data-bp-responsive-cards]')) return;
    let shell = t.closest('.bp-table-shell');
    if (!shell && t.parentElement) { shell = t.parentElement; shell.classList.add('bp-table-shell'); }
    if (!shell) return;
    if (!t.id) t.id = `bp-table-${Math.random().toString(36).slice(2)}`;
    t.dataset.bpCardsEnhanced = 'true';
    shell.classList.add('bp-table-shell--responsive');
    if (!mobMQ || mobMQ.matches) { delete t.dataset.bpCardsDirty; renderRt(t); }
    else t.dataset.bpCardsDirty = '1';
    if (!responsiveTableObservers.has(t)) {
      const o = new MutationObserver(() => schedRt(t));
      o.observe(t, { childList: true, subtree: true, characterData: true });
      responsiveTableObservers.set(t, o);
    }
  }

  function enhanceResponsiveTables(root = D) {
    each(root, 'table[data-bp-responsive-cards]', enhanceResponsiveTable);
  }

  const nodeEnhancers = [enhanceSelects, enhanceComboboxes, enhanceMobileNavs, enhanceResponsiveTables, enhanceFilterDropdowns, enhanceFilterPanels, enhanceInputActions, initOtpInputs, pruneEmptyRecordCardFields, syncThemeLogos];
  const pendNodes = new Set(), pendDet = new Set();
  let mutF = 0;

  function flushMut() {
    mutF = 0;
    pendDet.forEach((d) => { if (d.isConnected) pruneEmptyRecordCardFields(d); });
    pendDet.clear();
    pendNodes.forEach((node) => { if (node.isConnected) nodeEnhancers.forEach((fn) => fn(node)); });
    pendNodes.clear();
  }

  new MutationObserver((ms) => {
    let work = false;
    for (const m of ms) {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const dd = m.type === 'childList' ? el?.closest?.('.bp-filter-dropdown') : null;
      if (dd) { pendNodes.add(dd); work = true; }
      const det = el?.closest?.('.bp-record-card__details,.bp-data-card__meta');
      if (det) { pendDet.add(det); work = true; }
      for (const n of m.addedNodes) if (n.nodeType === 1) { pendNodes.add(n); work = true; }
    }
    if (work && !mutF) mutF = requestAnimationFrame(flushMut);
  }).observe(D.body || D.documentElement, { childList: true, subtree: true, characterData: true });

  let ddF = 0;
  const syncOpenDD = (m) => {
    cancelAnimationFrame(ddF);
    ddF = requestAnimationFrame(() => { if (m) closeAllDropdowns(m); positionOpenDropdowns(); });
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
      if (om) syncOpenDD(om);
    }
  }).observe(D.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });

