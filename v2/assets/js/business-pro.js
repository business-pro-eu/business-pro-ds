(() => {
  // Text pentru căutare fără majuscule și diacritice (global, folosit și de module).
  const bpFold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  window.bpFold = bpFold;

  const focusableSelector = 'a[href],:is(button,input,select,textarea):not([disabled]),[tabindex]:not([tabindex="-1"])';
  const OPEN_MENU_SEL = '[data-bp-floating-menu]:not([hidden]),.bp-filter-dropdown__menu.is-open,.bp-menu-toggle-state.is-open,.bp-nav-dropdown.is-open>.bp-nav-dropdown__menu';
  const FILTER_SEARCH_SEL = '.bp-dropdown-search,.bp-filter-dropdown__search';
  const D = document;
  const $ = (r, s) => r?.querySelector?.(s) || null;
  const $$ = (r, s) => [...(r?.querySelectorAll?.(s) || [])];
  const rd = Math.round;
  const on = (t, e, f, o) => t.addEventListener(e, f, o);
  const asEl = (e) => (e instanceof Element ? e : null);
  const ga = (e, k) => e?.getAttribute?.(k);
  const sa = (e, k, v) => e?.setAttribute?.(k, v);
  const ra = (e, k) => e?.removeAttribute?.(k);
  const str = (v) => String(v ?? '').trim();
  const selText = (s) => s?.options[s.selectedIndex]?.textContent || '';
  const isEn = () => /^en/i.test(D.documentElement.lang || '');
  const hasPop = typeof HTMLElement === 'function' && Object.hasOwn(HTMLElement.prototype, 'popover');

  let activeDialog, activeTrigger;

  function attr(e, o) {
    if (e && o) Object.entries(o).forEach(([k, v]) => sa(e, k, v));
    return e;
  }

  function mk(tag, cls, attrs, ...kids) {
    const e = D.createElement(tag);
    if (cls) e.className = cls;
    attr(e, attrs);
    if (kids.length) e.append(...kids);
    return e;
  }

  function each(root, sel, fn) {
    if (root?.matches?.(sel)) fn(root);
    root?.querySelectorAll?.(sel).forEach(fn);
  }

  function emit(el) {
    ['input', 'change'].forEach((t) => el.dispatchEvent(new Event(t, { bubbles: true })));
  }

  function vpMetrics() {
    const vw = visualViewport?.width || innerWidth, vh = visualViewport?.height || innerHeight;
    const rs = getComputedStyle(D.documentElement), cg = parseFloat(rs.getPropertyValue('--bp-page-gutter'));
    return { vw, vh, fs: parseFloat(rs.fontSize) || 16, g: Number.isFinite(cg) && cg > 0 ? cg : 8 };
  }

  function bpIcon(...names) {
    return mk('i', `bp-icon ${names.join(' ')}`, { 'aria-hidden': 'true' });
  }
  function selectMenuFor(c) { return c?._bpSelectMenu || $(c, '.bp-select-control__menu'); }

  function closeSelectControl(c) {
    const m = selectMenuFor(c), t = $(c, '.bp-select-control__trigger');
    sa(t, 'aria-expanded', 'false');
    if (t?.tagName === 'INPUT') t.value = selText($(c, 'select.bp-select'));
    if (!m) return;
    m.hidden = true;
    if (c && m.parentElement !== c) c.append(m);
    m.classList.remove('bp-select-control__menu--portal', 'is-opening-up');
    ra(m, 'style');
  }

  function positionSelectMenu(c) {
    const t = $(c, '.bp-select-control__trigger'), m = selectMenuFor(c);
    if (!t || !m || m.hidden) return;
    const r = t.getBoundingClientRect(), { vw, vh, g } = vpMetrics();
    const below = Math.max(0, vh - r.bottom - 4 - g), above = Math.max(0, r.top - 4 - g);
    const up = below < 180 && above > below, w = Math.min(r.width, vw - g * 2);
    const left = Math.min(Math.max(g, r.left), Math.max(g, vw - w - g));
    m.classList.add('bp-select-control__menu--portal');
    m.classList.toggle('is-opening-up', up);
    Object.assign(m.style, { position: 'fixed', right: 'auto', left: `${left}px`, width: `${w}px`, maxHeight: `${Math.max(96, up ? above : below)}px`, top: up ? 'auto' : `${r.bottom + 4}px`, bottom: up ? `${vh - r.top + 4}px` : 'auto' });
  }

  function openSelectControl(c) {
    const m = selectMenuFor(c), t = $(c, '.bp-select-control__trigger');
    if (!c || !m || !t) return;
    closeAllDropdowns(c);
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
    const dark = resolvedTheme() === 'dark', label = `Activează tema ${dark ? 'luminoasă' : 'întunecată'}`;
    syncThemeLogos();
    $$(D, '[data-bp-theme-toggle]').forEach((b) => {
      attr(b, { 'aria-label': label, title: label, 'aria-pressed': String(dark) });
      const i = $(b, '.bp-icon');
      if (i) i.className = `bp-icon bp-icon--${dark ? 'sun' : 'moon'}`;
    });
  }

  function setTheme(theme) {
    if (window.BPTheme?.set) window.BPTheme.set(theme);
    else {
      Object.assign(D.documentElement.dataset, { bpTheme: theme, bpThemeSource: 'manual' });
      try { localStorage.setItem('bp-theme', theme); localStorage.setItem('bp-theme-preference', theme); } catch {}
    }
    syncThemeToggles();
  }

  on(window, 'bp:themechange', syncThemeToggles);
  function closeSelectControls(except = null) { $$(D, '.bp-select-control').forEach((c) => { if (c !== except) closeSelectControl(c); }); }

  function closeComboboxes(except = null) {
    $$(D, '.bp-combobox').forEach((c) => {
      if (c === except) return;
      sa($(c, '.bp-combobox__menu'), 'hidden', '');
      $$(c, '.bp-combobox__toggle,input').forEach((x) => sa(x, 'aria-expanded', 'false'));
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

  const discardTableMutations = (t) => t && responsiveTableObservers.get(t)?.takeRecords();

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

    const host = has('bp-nav-grid') && trig.closest('.bp-app-header__inner');
    if (host) {
      const hr = host.getBoundingClientRect(), top = rd(tr.bottom + 16);
      cl.toggle('bp-nav-grid--single', $$(m, '.bp-nav-grid__section').filter((s) => !s.hidden).length <= 1);
      if (vw >= 768) requestAnimationFrame(() => $(m, '[data-bp-nav-search]')?.focus({ preventScroll: true }));
      const pw = !has('bp-nav-grid--switcher') ? Math.min(vw - 16, 23.5 * fs) : vw >= 768 ? Math.min(hr.width, Math.max(340, rd(22 * fs))) : hr.width;
      return Object.assign(st, {
        left: `${rd(Math.max(8, Math.min(hr.right - pw, vw - 8 - pw)))}px`, right: 'auto',
        width: `${rd(pw)}px`, maxWidth: `${rd(pw)}px`, top: `${top}px`, bottom: 'auto',
        maxHeight: `${Math.max(96, rd(vh - top - g))}px`, overflowY: 'auto',
      });
    }
    Object.assign(st, {
      left: `${left - pr.left}px`, right: 'auto',
      top: pinFM ? `${rd(Math.max(g, vh - g - rect.height) - pr.top)}px` : openUp ? 'auto' : `${yD + 6 - pr.top}px`,
      bottom: openUp ? `${pr.bottom - yU + 6}px` : 'auto',
      maxHeight: `${rd(maxH)}px`, maxWidth: `${rd(maxW)}px`, overflowY: isFM || isFP ? 'hidden' : 'auto',
    });
  }

  function positionOpenDropdowns() {
    $$(D, OPEN_MENU_SEL).forEach((m) => {
      syncFilterDropdownCombo(m, true);
      positionDropdownInViewport(m);
    });
  }
  function menuForFilterTrigger(t) {
    const s = t?.dataset?.bpMenuToggle || '', ac = ga(t, 'aria-controls');
    return s ? $(D, s) : (ac ? D.getElementById(ac) : null);
  }

  function filterMenuItems(m) {
    return m ? [...new Set($$(m, ':is(.bp-dropdown-list,.bp-filter-dropdown__list)>:is(button,a),:scope>:is(.bp-overflow__item,button,a)').filter((i) => !i.closest(FILTER_SEARCH_SEL)))] : [];
  }

  function hiItem(list, idx) {
    list.forEach((e) => e.classList.remove('is-highlighted'));
    if (!list.length) return;
    const el = list.at(idx % list.length);
    el.classList.add('is-highlighted');
    el.scrollIntoView({ block: 'nearest' });
  }

  function bindCombo(inp, m, getItems, open, pick, close) {
    const hi = (x) => x.classList.contains('is-highlighted');
    on(inp, 'keydown', (e) => {
      const k = e.key, act = () => getItems().filter((x) => !x.hidden && !x.disabled);
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (m.hidden) open();
        const a = act(), cur = a.findIndex(hi), d = k === 'ArrowDown';
        hiItem(a, cur < 0 ? (d ? 0 : a.length - 1) : cur + (d ? 1 : -1));
      } else if (!m.hidden && k === 'Enter') {
        const a = act(), t = a.find(hi) || a[0];
        if (t) { e.preventDefault(); pick(t); }
      } else if (!m.hidden && k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    on(m, 'pointerdown', (e) => { if (e.target.closest('button,a')) e.preventDefault(); });
  }

  function mkComboInput(cls, exp = 'false') {
    return mk('input', cls, { type: 'text', size: '1', role: 'combobox', 'aria-expanded': exp, 'aria-haspopup': 'listbox', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
  }

  function mkOpt(cls, val, text, sel, dis) {
    const o = mk('button', cls, { type: 'button', role: 'option', 'aria-selected': String(!!sel) }, text);
    o.dataset.value = val;
    if (dis) o.disabled = true;
    return o;
  }

  function sortFold(items, q, fn) {
    if (!q) return items;
    const a = [], b = [];
    items.forEach((x) => { const t = bpFold(fn(x)); if (t.startsWith(q)) a.push(x); else if (t.includes(q)) b.push(x); });
    return [...a, ...b];
  }

  const FILTER_ALL_LABEL = /^\s*(toate|toți|toti|tot|all|any|oricare)(\b|\d|$)/i;

  const isAllFilterItem = (i) => i.hasAttribute('data-bp-filter-all') || [...i.attributes].some((a) => /^data-(?!bp-)|^value$/.test(a.name) && (!a.value || a.value === 'all')) || FILTER_ALL_LABEL.test(i.textContent || '');

  function syncSingleOptionFilter(node) {
    const d = node?.closest?.('.bp-filter-dropdown');
    if (!d?.closest('.bp-data-toolbar,[data-bp-mobile-filter-source],.bp-toolbar-row,[data-bp-filter-region]') || d.hasAttribute('data-bp-keep-visible')) return;
    const t = $(d, 'button[aria-controls],button[data-bp-menu-toggle]');
    const items = filterMenuItems(menuForFilterTrigger(t) || $(d, '.bp-filter-dropdown__menu'));
    const ours = d.hasAttribute('data-bp-single-option');
    if (d.hidden && !ours) return;
    const real = items.filter((i) => !isAllFilterItem(i)).length;
    const hide = real < items.length && real <= 1 && !t?.classList.contains('is-active') && ga(t, 'aria-expanded') !== 'true';
    if (hide !== ours) { d.hidden = hide; d.toggleAttribute('data-bp-single-option', hide); }
  }

  function syncSingleOptionFilters(r = D) {
    syncSingleOptionFilter(r);
    each(r, '.bp-filter-dropdown', syncSingleOptionFilter);
  }

  const filterDropFor = (m) => m?.closest?.('.bp-filter-dropdown') || m?._bpHome?.parent?.closest?.('.bp-filter-dropdown') || null;

  function resetFilterList(m) {
    filterMenuItems(m).forEach((i) => { i.hidden = false; i.classList.remove('is-highlighted'); });
    $(m, '[data-bp-filter-empty]')?.remove();
  }

  const comboFor = (d, m) => $(d, ':scope>.bp-filter-dropdown__combo') || $(m, ':scope>.bp-filter-dropdown__combo');

  function syncFilterDropdownCombo(m, open) {
    const d = filterDropFor(m), trig = $(d, ':scope>.bp-filter-trigger'), combo = comboFor(d, m);
    if (!combo || !trig) return;
    const inp = $(combo, '.bp-filter-dropdown__input'), show = open && filterMenuItems(m).length > 8;
    if (show && combo.parentElement !== m) m.prepend(combo);
    if (combo.hidden === !show) return;
    combo.hidden = !show;
    inp.value = '';
    resetFilterList(m);
    if (show) { inp.placeholder = isEn() ? 'Search…' : 'Caută…'; requestAnimationFrame(() => inp.focus({ preventScroll: true })); }
  }

  function attachFilterDropdownCombo(d, trig, m) {
    if (!$(trig, '.bp-filter-trigger__chevron')) trig.append(bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron'));
    if (comboFor(d, m) || m.dataset.bpNoSearch === '1' || $(m, FILTER_SEARCH_SEL)) return;
    const inp = mkComboInput('bp-filter-dropdown__input', 'true'), combo = mk('span', 'bp-filter-dropdown__combo', 0, bpIcon('bp-icon--search'), inp);
    combo.hidden = true;
    trig.after(combo);
    const close = () => { closeMenuEl(m); sa(trig, 'aria-expanded', 'false'); trig.focus(); };
    on(combo, 'click', (e) => e.stopPropagation());
    on(inp, 'input', () => {
      const q = bpFold(str(inp.value)), items = filterMenuItems(m);
      const vis = items.filter((i) => { const ok = !q || bpFold(i.textContent || '').includes(q); i.hidden = !ok; return ok; });
      const wrap = $(m, '.bp-dropdown-list,.bp-filter-dropdown__list') || m, emp = $(wrap, '[data-bp-filter-empty]');
      if (!vis.length) { if (!emp) wrap.append(mk('span', 'bp-combobox__empty', { 'data-bp-filter-empty': '' }, 'Niciun rezultat.')); }
      else emp?.remove();
      if (q && vis.length) hiItem(vis, 0);
      else items.forEach((i) => i.classList.remove('is-highlighted'));
      positionDropdownInViewport(m, trig);
    });
    bindCombo(inp, m, () => filterMenuItems(m), () => {}, (el) => el.click(), close);
  }

  function syncFilterMenuSearchVisibility(m) {
    if (!m?.classList?.contains('bp-filter-menu')) return;
    const sw = $(m, FILTER_SEARCH_SEL), sc = $(m, '.bp-dropdown-list,.bp-filter-dropdown__list') || m;
    m.classList.toggle('bp-filter-menu--search-visible', !!sw && (!!$(sw, 'input')?.value || filterMenuItems(m).length > 20));
    m.classList.toggle('bp-filter-menu--scrollable', !!sc && sc.scrollHeight > sc.clientHeight);
  }

  function enhanceFilterMenu(m) {
    if (!m?.matches?.('.bp-filter-dropdown__menu,[data-bp-floating-menu],.bp-overflow__menu') || m.matches('.bp-overflow__menu--compact,.bp-filter-panel,.bp-nav-grid')) return;
    m.classList.add('bp-filter-menu');
    syncFilterMenuSearchVisibility(m);
  }

  function enhanceFilterDropdowns(r = D) {
    each(r, ':is(.bp-data-toolbar,[data-bp-mobile-filter-source],.bp-toolbar-row,[data-bp-filter-region]) button', (trig) => {
      if (trig.matches('.bp-mobile-filter-trigger,.bp-icon-button,[data-bp-dialog-open],[data-bp-theme-toggle]')) return;
      const m = menuForFilterTrigger(trig);
      if (!m) { if (trig.hasAttribute('aria-pressed')) trig.classList.add('bp-button', 'bp-button--sm', 'bp-filter-trigger'); return; }
      trig.classList.add('bp-button', 'bp-button--sm', 'bp-filter-trigger');
      const d = trig.closest('.bp-filter-dropdown');
      if (d && m.matches('.bp-filter-dropdown__menu')) attachFilterDropdownCombo(d, trig, m);
      enhanceFilterMenu(m);
    });
    syncSingleOptionFilters(r);
    enhanceFilterMenu(r.closest?.('.bp-filter-menu'));
  }

  function renderCombobox(inp) {
    const m = $(inp?.closest('.bp-combobox'), '.bp-combobox__menu'), list = inp?.dataset.bpComboboxList ? D.getElementById(inp.dataset.bpComboboxList) : null;
    if (!m) return;
    const seen = new Set(), raw = str(inp.value), q = bpFold(raw), dig = raw.replace(/\D/g, '');
    const all = list ? [...list.options].map((o) => ({ value: str(o.value || o.textContent), label: str(o.label && o.label !== o.value ? o.label : '') })).filter((x) => x.value && !seen.has(x.value) && seen.add(x.value)) : [];
    const items = sortFold(all, q, (x) => `${x.value} ${x.label}${dig.length >= 3 ? ` ${x.label.replace(/\D/g, '')}` : ''}`);
    const nodes = items.map((x) => mkOpt('bp-combobox__option', x.value, x.label ? `${x.value} \u00b7 ${x.label}` : x.value, x.value === inp.value));
    if (!nodes.length) nodes.push(mk('span', 'bp-combobox__empty', null, 'Nu există opțiuni. Poți introduce o valoare nouă.'));
    if (inp.dataset.bpComboboxCreate) { const c = mk('button', 'bp-combobox__option', { type: 'button', role: 'option' }, inp.dataset.bpComboboxCreate); c.dataset.action = 'create'; nodes.push(c); }
    m.replaceChildren(...nodes);
    if (q && items.length) hiItem($$(m, '.bp-combobox__option'), 0);
  }

  function enhanceCombobox(inp) {
    if (!inp?.matches?.('input.bp-input[list]') || inp.parentElement?.classList.contains('bp-combobox')) return;
    const listId = ga(inp, 'list');
    if (!listId) return;
    inp.dataset.bpComboboxList = listId;
    ra(inp, 'list');
    attr(inp, { role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false' });
    const wrap = mk('span', 'bp-combobox'), tog = mk('button', 'bp-icon-button bp-combobox__toggle', { type: 'button', tabindex: '-1', 'aria-label': 'Afișează opțiunile', 'aria-expanded': 'false' }, bpIcon('bp-icon--chevron-down')), m = mk('div', 'bp-combobox__menu', { role: 'listbox', hidden: '' });
    inp.before(wrap);
    wrap.append(inp, tog, m);
    const setExp = (v) => [tog, inp].forEach((x) => sa(x, 'aria-expanded', v));
    const open = () => { closeAllDropdowns(wrap); renderCombobox(inp); m.hidden = false; setExp('true'); requestAnimationFrame(() => positionDropdownInViewport(m, inp)); };
    const close = () => { m.hidden = true; setExp('false'); };
    const pick = (o) => {
      if (o.dataset.action === 'create') { close(); inp.dispatchEvent(new CustomEvent('bp-combobox-create', { bubbles: true, detail: { query: str(inp.value) } })); return; }
      inp.value = o.dataset.value;
      emit(inp);
      close();
    };
    on(tog, 'pointerdown', (e) => { e.preventDefault(); if (m.hidden) { inp.focus(); open(); } else close(); });
    ['focus', 'input'].forEach((ev) => on(inp, ev, open));
    on(inp, 'click', () => m.hidden && open());
    on(inp, 'blur', close);
    bindCombo(inp, m, () => $$(m, '.bp-combobox__option'), open, pick, close);
    on(m, 'click', (e) => { const o = e.target.closest('.bp-combobox__option'); if (o) pick(o); });
  }

  function renderSelectOptions(c, sel, qt) {
    const m = selectMenuFor(c);
    if (!m) return;
    const cur = selText(sel), q = (qt == null || qt === cur) ? '' : bpFold(str(qt));
    const nodes = sortFold([...sel.options], q, (o) => o.textContent || '').map((o) => mkOpt('bp-select-control__option', o.value, o.textContent, o.value === String(sel.value), o.disabled));
    if (!nodes.length) nodes.push(mk('span', 'bp-combobox__empty', null, 'Niciun rezultat.'));
    ($(m, '.bp-select-control__options') || m).replaceChildren(...nodes);
    const vis = $$(m, '.bp-select-control__option').filter((x) => !x.disabled);
    const idx = q ? 0 : vis.findIndex((o) => ga(o, 'aria-selected') === 'true');
    if (idx >= 0) hiItem(vis, idx);
  }

  function syncSelectControl(sel) {
    const c = sel?.closest('.bp-select-control');
    if (!c) return;
    const m = selectMenuFor(c), trig = $(c, '.bp-select-control__trigger'), sizer = $(c, '.bp-select-control__sizer');
    if (trig) {
      if (D.activeElement !== trig || m?.hidden) trig.value = selText(sel);
      trig.disabled = sel.disabled;
      const ph = ga(sel, 'placeholder');
      if (ph) trig.placeholder = ph;
    }
    if (sizer) sizer.textContent = [...sel.options].reduce((a, o) => (o.textContent.length > a.length ? o.textContent : a), '');
    if (m && !m.hidden) renderSelectOptions(c, sel, null);
  }

  function enhanceSelect(sel) {
    if (!sel?.classList?.contains('bp-select') || sel.parentElement?.classList.contains('bp-select-control')) return;
    const ct = sel.classList.contains('bp-select--content'), wrap = mk('span', `bp-select-control${sel.classList.contains('bp-data-toolbar__control') ? ' bp-data-toolbar__control' : ''}${ct ? ' bp-select-control--content' : ''}`);
    const trig = mkComboInput('bp-input bp-select-control__trigger'), ico = bpIcon('bp-icon--chevron-down', 'bp-select-control__icon'), m = mk('div', 'bp-select-control__menu', { role: 'listbox', hidden: '' });
    const al = ga(sel, 'aria-label');
    if (al) sa(trig, 'aria-label', al);
    sel.before(wrap);
    sel.classList.add('bp-sr-only');
    attr(sel, { tabindex: '-1', 'aria-hidden': 'true' });
    wrap.append(sel, trig, ico);
    if (ct) wrap.append(mk('span', 'bp-select-control__sizer', { 'aria-hidden': 'true' }));
    wrap.append(m);
    wrap._bpSelectMenu = m;
    const commit = (val) => { const changed = String(sel.value) !== String(val); sel.value = val; trig.value = selText(sel); if (changed) emit(sel); closeSelectControl(wrap); };
    const open = (qt = null) => { renderSelectOptions(wrap, sel, qt); openSelectControl(wrap); };
    let justFocused;
    on(trig, 'focus', () => { justFocused = 1; syncSelectControl(sel); trig.select(); open(); });
    on(trig, 'mouseup', (e) => { if (justFocused) { e.preventDefault(); justFocused = 0; } });
    on(trig, 'click', () => m.hidden && (trig.select(), open()));
    on(ico, 'pointerdown', (e) => { e.preventDefault(); if (!trig.disabled) m.hidden ? trig.focus() : closeSelectControl(wrap); });
    on(trig, 'input', () => { renderSelectOptions(wrap, sel, trig.value); m.hidden ? openSelectControl(wrap) : positionSelectMenu(wrap); });
    on(trig, 'blur', (e) => {
      if (m.contains(e.relatedTarget)) return;
      const q = bpFold(str(trig.value)), exact = q && [...sel.options].find((o) => !o.disabled && bpFold(str(o.textContent)) === q);
      exact && String(exact.value) !== String(sel.value) ? commit(exact.value) : closeSelectControl(wrap);
    });
    bindCombo(trig, m, () => $$(m, '.bp-select-control__option'), open, (o) => commit(o.dataset.value), () => closeSelectControl(wrap));
    on(m, 'click', (e) => { const o = e.target.closest('.bp-select-control__option'); if (o && !o.disabled) commit(o.dataset.value); });
    on(sel, 'change', () => syncSelectControl(sel));
    syncSelectControl(sel);
  }

  on(D, 'click', (e) => {
    const t = asEl(e.target), lbl = t?.closest('label'), sel = lbl?.control;
    const trig = sel?.matches('select.bp-select') ? $(sel.closest('.bp-select-control'), '.bp-select-control__trigger') : null;
    if (!trig || t.closest('button,a[href],input,textarea,select')) return;
    e.preventDefault();
    const f = t.closest('[tabindex]');
    if (!f || !lbl.contains(f)) trig.focus();
  }, true);

  const enhanceSelects = (r = D) => each(r, 'select.bp-select', enhanceSelect);
  const enhanceComboboxes = (r = D) => each(r, 'input.bp-input[list]', enhanceCombobox);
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
    const n = vis.length, vc = Math.max(1, Math.min(5, n)), five = nav.classList.contains('bp-mobile-nav--5'), full = five || n > 5, rc = five ? 5 : vc;
    const tw = full ? '100%' : `calc(${(rc * 4.25).toFixed(2)}rem + ${Math.max(0, rc - 1)} * var(--bp-mobile-nav-gap))`, ns = nav.style;
    [['visible', vc], ['track-width', tw], ['shell-width', full ? '100%' : `calc(${tw.slice(5, -1)} + (var(--bp-space-1) * 2))`]].forEach(([k, v]) => ns.setProperty(`--bp-mobile-nav-${k}`, String(v)));
    nav.classList.toggle('bp-mobile-nav--scrollable', n > 5);
    requestAnimationFrame(() => vis.find((i) => ga(i, 'aria-current') === 'page')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }));
  }

  function enhanceMobileNavs(root = D) {
    const closestNav = root.closest?.('.bp-mobile-nav');
    if (closestNav) enhanceMobileNav(closestNav);
    each(root, '.bp-mobile-nav', enhanceMobileNav);
  }

  const rtIntSel = 'a,button,input,select,textarea,[tabindex],[role="button"],.bp-interactive-text';
  const responsiveTableObservers = new WeakMap();
  const isEmptyVal = (el) => {
    if (!el) return true;
    const t = str(el.textContent).replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').trim().toLowerCase();
    return /^(?:[-–—]|n\/?a|null|undefined)?$/.test(t) && (t || !$(el, 'button,input,select,textarea,img,video,canvas,svg,.bp-icon,[class*="fa-"]'));
  };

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
    const n = str(bpFold(label)).replace(/\s+/g, ' ');
    return ({ telefon: 'phone', tel: 'phone', 'e-mail': 'email', mail: 'email', site: 'website', web: 'website' })[n] || n.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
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
      return cards.replaceChildren(mk('div', 'bp-empty bp-empty--compact', 0, mk('span', 0, 0, str(rows[0]?.textContent) || 'Nu există înregistrări.')));
    }
    const ds = table.dataset;
    const titleIdx = Math.max(0, +(ds.bpCardsTitleColumn || 0));
    const subIdx = +(ds.bpCardsSubtitleColumn ?? -1);
    const hdrField = normField(ds.bpCardsHeaderField);
    const hdrIdx = hdrField ? headers.findIndex((h) => normField(h.textContent) === hdrField) : +(ds.bpCardsHeaderColumn ?? -1);
    const chipIdxs = (ds.bpCardsChipColumns || '').match(/\d+/g)?.map(Number) || [];
    let actIdx = +(ds.bpCardsActionColumn ?? -1);
    if (actIdx < 0) actIdx = headers.findIndex((h) => /acțiuni|actiuni/i.test(h.textContent || ''));

    cards.replaceChildren(...rows.map((row, ri) => {
      const cells = [...row.cells], art = mk('article', 'bp-record-card', { 'data-bp-table-row': String(ri) });
      const tg = mk('div', 'bp-record-card__title-group', 0, mk('span', 'bp-record-card__title', 0, ...(cells[titleIdx] ? [cloneCell(cells[titleIdx], titleIdx)] : [])));
      if (subIdx >= 0 && cells[subIdx]) tg.append(mk('span', 'bp-record-card__subtitle', 0, cloneCell(cells[subIdx], subIdx)));
      const hdr = mk('header', 'bp-record-card__header', 0, tg);
      if (hdrIdx >= 0 && !isEmptyVal(cells[hdrIdx])) hdr.append(mk('div', 'bp-record-card__header-meta', hdrField ? { 'data-bp-card-field': hdrField } : 0, cloneCell(cells[hdrIdx], hdrIdx)));
      art.append(hdr);

      const det = mk('dl', 'bp-record-card__details');
      cells.forEach((cell, ci) => {
        if ([titleIdx, subIdx, hdrIdx, actIdx, ...chipIdxs].includes(ci)) return;
        const lbl = str(headers[ci]?.textContent);
        if (!lbl) return;
        const fk = normField(lbl), a = fk ? { 'data-bp-card-field': fk } : 0, dd = mk('dd', '', a, cloneCell(cell, ci));
        if (!isEmptyVal(dd)) det.append(mk('dt', '', a, lbl), dd);
      });
      if (det.children.length) art.append(det);

      const cCells = chipIdxs.filter((i) => cells[i]);
      if (cCells.length) {
        const ct = str(ds.bpCardsChipsTitle), chips = mk('div', 'bp-record-card__chips');
        cCells.forEach((i) => {
          const lbl = str(headers[i]?.textContent), fk = normField(lbl);
          const chip = mk('span', 'bp-record-card__chip', fk ? { 'data-bp-card-field': fk } : 0), val = mk('span', 'bp-record-card__chip-value');
          if (isEmptyVal(cells[i])) { chip.classList.add('is-empty'); val.textContent = '—'; }
          else val.append(cloneCell(cells[i], i));
          chip.append(val);
          if (lbl) chip.append(mk('span', 'bp-record-card__chip-label', 0, lbl));
          chips.append(chip);
        });
        art.append(mk('section', 'bp-record-card__chips-section', 0, ...(ct ? [mk('p', 'bp-record-card__chips-title', 0, ct)] : []), chips));
      }
      if (actIdx >= 0 && (str(cells[actIdx]?.textContent) || $(cells[actIdx], rtIntSel))) art.append(mk('footer', 'bp-record-card__footer', 0, cloneCell(cells[actIdx], actIdx)));
      return art;
    }));
  }

  const mobMQ = matchMedia?.('(max-width: 47.999rem)') || null;
  const rtFrames = new WeakMap();
  let rtSeq = 0;
  const runRt = (t) => { delete t.dataset.bpCardsDirty; renderRt(t); };

  function schedRt(table) {
    if (!table?.isConnected) return;
    if (mobMQ && !mobMQ.matches) { table.dataset.bpCardsDirty = '1'; return; }
    if (rtFrames.has(table)) return;
    rtFrames.set(table, requestAnimationFrame(() => { rtFrames.delete(table); if (table.isConnected) runRt(table); }));
  }

  if (mobMQ) on(mobMQ, 'change', (e) => { if (e.matches) $$(D, 'table[data-bp-responsive-cards][data-bp-cards-dirty="1"]').forEach(runRt); });

  function enhanceResponsiveTable(t) {
    if (!t?.matches?.('table[data-bp-responsive-cards]')) return;
    const shell = t.closest('.bp-table-shell') || t.parentElement;
    if (!shell) return;
    t.id ||= `bp-table-${++rtSeq}`;
    t.dataset.bpCardsEnhanced = 'true';
    shell.classList.add('bp-table-shell', 'bp-table-shell--responsive');
    if (mobMQ && !mobMQ.matches) t.dataset.bpCardsDirty = '1';
    else runRt(t);
    if (!responsiveTableObservers.has(t)) {
      const o = new MutationObserver(() => schedRt(t));
      o.observe(t, { childList: true, subtree: true, characterData: true });
      responsiveTableObservers.set(t, o);
    }
  }

  const enhanceResponsiveTables = (r = D) => each(r, 'table[data-bp-responsive-cards]', enhanceResponsiveTable);
  const nodeEnhancers = [enhanceSelects, enhanceComboboxes, enhanceMobileNavs, enhanceResponsiveTables, enhanceFilterDropdowns, enhanceFilterPanels, enhanceRanges, enhanceCarousels, enhanceInputActions, initOtpInputs, pruneEmptyRecordCardFields, syncThemeLogos];
  const pendNodes = new Set(), pendDet = new Set();
  let mutF = 0;

  function flushMut() {
    mutF = 0;
    const run = (s, fn) => { s.forEach((x) => x.isConnected && fn(x)); s.clear(); };
    run(pendDet, pruneEmptyRecordCardFields);
    run(pendNodes, (n) => nodeEnhancers.forEach((fn) => fn(n)));
  }

  new MutationObserver((ms) => {
    for (const m of ms) {
      const el = asEl(m.target) || m.target.parentElement;
      const dd = m.type === 'childList' && el?.closest?.('.bp-filter-dropdown');
      if (dd) pendNodes.add(dd);
      const det = el?.closest?.('.bp-record-card__details,.bp-data-card__meta');
      if (det) pendDet.add(det);
      for (const n of m.addedNodes) if (asEl(n)) pendNodes.add(n);
    }
    if ((pendNodes.size || pendDet.size) && !mutF) mutF = requestAnimationFrame(flushMut);
  }).observe(D.body || D.documentElement, { childList: true, subtree: true, characterData: true });

  let ddF = 0;
  const syncOpenDD = (m) => {
    cancelAnimationFrame(ddF);
    ddF = requestAnimationFrame(() => { if (m) closeAllDropdowns(m); positionOpenDropdowns(); });
  };

  new MutationObserver((ms) => {
    for (const m of ms) {
      const t = asEl(m.target);
      if (!t) continue;
      const closed = t.hidden || !t.classList.contains('is-open');
      if (closed && t.matches('.bp-filter-dropdown__menu')) { syncFilterDropdownCombo(t, false); if (t.closest('.bp-filter-panel.is-open')) syncOpenDD(); }
      if (t._bpHome && closed) { unportalMenu(t); continue; }
      const pf = m.attributeName === 'hidden' && t.matches('[data-bp-mobile-filter-source]>*') ? t.closest('.bp-filter-panel.is-open') : null;
      const om = pf || (t.matches(OPEN_MENU_SEL) ? t : t.matches('.bp-nav-dropdown.is-open') ? $(t, '.nav-dropdown-menu') : null);
      if (om) syncOpenDD(om);
    }
  }).observe(D.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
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
    return new Promise((r) => {
      let done;
      const fin = (v) => { if (!done) { done = 1; r(v); } };
      const ca = mk('button', 'bp-button bp-button--secondary', { type: 'button' }, cancelLabel), ok = mk('button', `bp-button${danger ? ' bp-button--danger' : ''}`, { type: 'button' }, confirmLabel);
      const b = mk('div', 'bp-modal-backdrop', { hidden: '' }, mk('section', 'bp-modal bp-modal--alert', { role: 'alertdialog', 'aria-modal': 'true', 'aria-describedby': 'bpConfirmMessage', ...(title && { 'aria-labelledby': 'bpConfirmTitle' }) },
        mk('div', 'bp-modal__alert-copy', 0, ...(title ? [mk('h2', 'bp-modal__alert-title', { id: 'bpConfirmTitle' }, title)] : []), mk('p', 'bp-modal__alert-msg', { id: 'bpConfirmMessage' }, message)),
        mk('div', 'bp-modal__alert-actions', 0, ca, ok)));
      D.body.append(b);
      b._bpBeforeClose = () => { fin(false); setTimeout(() => b.remove()); };
      on(ca, 'click', () => closeDialog(b));
      on(ok, 'click', () => { fin(true); closeDialog(b); });
      openDialog(b);
      requestAnimationFrame(() => ok.focus());
    });
  }

  const paintRange = (r) => r.style.setProperty('--bp-range', `${((r.value - (+r.min || 0)) / ((+r.max || 100) - (+r.min || 0))) * 100}%`);
  function enhanceRanges(root = D) { each(root, 'input[type="range"]', paintRange); }
  on(D, 'input', (e) => { if (e.target.type === 'range') paintRange(e.target); });

  // Galerie cu puncte de pagină: derularea e nativă (scroll-snap), JS-ul doar adaugă punctele.
  function enhanceCarousels(root = D) {
    each(root, '[data-bp-carousel]', (c) => {
      const t = $(c, '.bp-carousel__track');
      if (!t || $(c, '.bp-page-dots') || t.children.length < 2) return;
      const dots = [...t.children].map((s, i) => mk('button', 0, { type: 'button', 'aria-label': `${isEn() ? 'Image' : 'Imaginea'} ${i + 1}` }));
      const mark = () => { const n = Math.round(t.scrollLeft / (t.clientWidth || 1)); dots.forEach((d, i) => d.setAttribute('aria-current', String(i === n))); };
      dots.forEach((d, i) => on(d, 'click', () => t.scrollTo({ left: i * t.clientWidth, behavior: 'smooth' })));
      on(t, 'scroll', mark, { passive: true });
      c.append(mk('div', 'bp-page-dots', 0, ...dots));
      mark();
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
      host?.closest?.('.bp-data-toolbar') ? host.prepend(slot) : t.before(slot);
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
      sources.forEach((s) => mo.observe(s, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: 'class aria-pressed hidden style'.split(' ') }));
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
      if (m?.matches?.('.bp-filter-dropdown__menu,.bp-menu-toggle-state,.nav-dropdown-menu')) { closeAllDropdowns(m); requestAnimationFrame(positionOpenDropdowns); }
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
    const t = event.target, cl = (s) => t.closest(s), tc = !cl('.bp-menu-portal') && cl('[data-bp-cards-for] [data-bp-proxy-cell]');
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
    const pw = cl('[data-bp-password-toggle]'), inp = pw && $(D, pw.dataset.bpPasswordToggle);
    if (inp) {
      const show = inp.type === 'password', lbl = `${show ? 'Ascunde' : 'Afișează'} parola`, i = $(pw, '.bp-icon');
      inp.type = show ? 'text' : 'password';
      attr(pw, { 'aria-pressed': String(show), 'aria-label': lbl, title: lbl });
      if (i) i.className = `bp-icon bp-icon--eye${show ? '-off' : ''}`;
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
    const ndItem = cl('[data-bp-nav-dock].is-open :is(.bp-sidebar__item,.bp-sidebar__search,.bp-nav-dock__brand)');
    if (ndItem) {
      if (ndItem.matches('button[type="submit"],input[type="submit"]') || ndItem.closest('form')) setTimeout(() => closeNavDocks(), 0);
      else closeNavDocks();
    }
    const dClose = cl('[data-bp-dialog-close]');
    if (dClose) return closeDialog(dClose.closest('.bp-modal-backdrop'));
    const fi = cl('[data-bp-floating-menu] .bp-overflow__item,[data-bp-floating-menu] .bp-nav-grid__item');
    if (fi && !fi.closest('.bp-filter-panel')) {
      if (fi.matches('button[type="submit"],input[type="submit"]') || fi.closest('form')) setTimeout(() => closeFloatingMenus(), 0);
      else closeFloatingMenus();
      return;
    }
    if (!cl('.bp-combobox')) closeComboboxes();
    if (!eventTargetInsideSelect(event)) closeSelectControls();
    if (!cl('[data-bp-floating-root],.bp-menu-portal')) closeFloatingMenus();
    if (!cl('[data-bp-nav-dock]')) closeNavDocks();
    if (!cl('.bp-filter-dropdown,.nav-dropdown,.bp-menu-portal')) closeLegacyDropdowns();
  });

  on(D, 'submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || (form.method || '').toLowerCase() !== 'post') return;
    const action = form.getAttribute('action') || '';
    if (!/(?:^|\/)api\/logout\.php(?:\?|$)/.test(action)) return;
    event.preventDefault();
    const btn = $(form, 'button[type="submit"],input[type="submit"]');
    if (btn) btn.disabled = true;
    // Submit via fetch(redirect:'manual') so CSP form-action 'self' never blocks a cross-origin SSO IdP 302 redirect.
    fetch(action, {
      method: 'POST',
      body: new URLSearchParams(new FormData(form)),
      credentials: 'same-origin',
      redirect: 'manual',
    }).catch(() => {}).finally(() => {
      location.assign('/?logged_out=1&t=' + Date.now());
    });
  });

  // Foaia (fereastra lipită de jos, pe telefon) se închide trasă în jos de antet; închiderea trece prin butonul ei,
  // ca logica paginii să ruleze. Rândul glisat (.bp-swipe) se închide când atingi altceva.
  const sheetClose = '[data-bp-dialog-close],.bp-modal__header :is([data-close],[aria-label="Închide"],[aria-label="Close"],button:has(.bp-icon--x))';
  on(D, 'touchstart', (e) => {
    const et = asEl(e.target);
    $$(D, '.bp-swipe').forEach((r) => { if (r.scrollLeft && !r.contains(et)) r.scrollTo({ left: 0, behavior: 'smooth' }); });
    const m = et?.closest('.bp-modal:not(.bp-modal--alert,.bp-modal--search)'), x = m && $(m, sheetClose);
    if (!x || e.touches.length > 1 || et.closest('input,select,textarea,canvas')) return;
    const box = m.getBoundingClientRect(), from = e.touches[0].clientY;
    if (innerHeight - box.bottom > 24 || (!et.closest('.bp-modal__header') && from - box.top > 44)) return;
    let dy = 0, t = e.timeStamp, v = 0;
    const move = (ev) => {
      const d = Math.max(0, ev.touches[0].clientY - from);
      v = (d - dy) / Math.max(1, ev.timeStamp - t); t = ev.timeStamp; dy = d;
      if (dy < 6) return;
      ev.preventDefault();
      m.style.transition = 'none'; m.style.translate = `0 ${dy}px`;
    };
    const end = (ev) => {
      m.removeEventListener('touchmove', move); m.removeEventListener('touchend', end); m.removeEventListener('touchcancel', end);
      const shut = ev.type === 'touchend' && (dy > Math.min(140, box.height / 3) || (v > 0.5 && dy > 30));
      m.style.transition = 'translate 220ms cubic-bezier(.32,.72,0,1)';
      m.style.translate = shut ? '0 100%' : '';
      setTimeout(() => { if (shut) x.click(); m.style.transition = m.style.translate = ''; }, 230);
    };
    m.addEventListener('touchmove', move, { passive: false });
    m.addEventListener('touchend', end); m.addEventListener('touchcancel', end);
  }, { passive: true });
  on(D, 'click', (e) => { const r = asEl(e.target)?.closest('.bp-swipe__action')?.closest('.bp-swipe'); if (r) r.scrollTo({ left: 0, behavior: 'smooth' }); });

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
        !r || r.bottom < 0 || r.top > vh ? closeSelectControl(c) : positionSelectMenu(c);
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
      $$(nm, '.bp-nav-grid__item').forEach((i) => { if (!(i.hidden = !!q && !bpFold(i.textContent).includes(q))) shown++; });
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
    const [a, z] = e.shiftKey ? [f[0], f.at(-1)] : [f.at(-1), f[0]];
    if (D.activeElement === a) { e.preventDefault(); z.focus(); }
  });
  /* Toast notifications */

  let toastStack;
  const pop = (el, on) => { if (hasPop && el) try { on ? el.matches(':popover-open') || el.showPopover() : el.hidePopover(); } catch {} };

  function showToast(message, type = 'info', duration = 4000, onDismiss) {
    const icons = { success: 'circle-check', danger: 'circle-x', warning: 'triangle-alert', info: 'info' };
    const n = type === 'error' ? 'danger' : type, valid = icons[n] ? n : 'info', content = str(message);
    if (!content) return null;
    const prev = D.activeElement, hn = typeof D.ariaNotify === 'function', err = valid === 'danger';
    const close = mk('button', 'bp-toast__close', { type: 'button', 'aria-label': 'Închide notificarea' }, bpIcon('bp-icon--x'));
    const toast = mk('div', `bp-toast bp-toast--${valid}`, hn ? 0 : { role: err ? 'alert' : 'status', 'aria-live': err ? 'assertive' : 'polite', 'aria-atomic': 'true' }, mk('span', 'bp-toast__icon', 0, bpIcon(`bp-icon--${icons[valid]}`)), mk('span', 'bp-toast__message', 0, content), close);

    let done, timer;
    const dismiss = () => {
      if (done) return;
      done = 1;
      clearTimeout(timer);
      const nx = toast.contains(D.activeElement) && ($$(toastStack, '.bp-toast__close').find((b) => b !== close) || prev);
      toast.classList.replace('is-visible', 'is-leaving');
      setTimeout(() => { toast.remove(); if (!toastStack?.children.length) pop(toastStack); }, 240);
      nx?.focus?.();
      onDismiss?.();
      dispatchEvent(new CustomEvent('bp:toastdismiss', { detail: { element: toast, type: valid } }));
    };

    on(close, 'click', dismiss);
    if (!toastStack?.isConnected) (D.body || D.documentElement).append(toastStack = $(D, '.bp-toast-stack') || mk('div', 'bp-toast-stack', { role: 'region', 'aria-label': 'Notificări', ...(hasPop && { popover: 'manual' }) }));
    while (toastStack.children.length > 2) toastStack.lastChild.remove();
    toastStack.prepend(toast);
    pop(toastStack, 1);
    if (hn) D.ariaNotify(content);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    if (+duration > 0) timer = setTimeout(dismiss, +duration);
    dispatchEvent(new CustomEvent('bp:toast', { detail: { element: toast, dismiss, type: valid } }));
    return { element: toast, dismiss };
  }

  window.BPToast = showToast;

  each(D, '[data-bp-toast]', (el) => {
    const t = el.dataset.bpToast || 'info';
    showToast(el.textContent, t, /info|success/.test(t) ? 4000 : 9000);
    el.remove();
  });

  window.BPDesignSystem = {
    openDialog,
    closeDialog,
    confirm: confirmDialog,
    closeFloatingMenus,
    closeAllDropdowns,
    positionOpenDropdowns,
    setTheme,
    enhanceSelect,
    enhanceSelects,
    syncSelectControl,
    enhanceResponsiveTable,
    enhanceResponsiveTables,
    enhanceMobileNavs,
    enhanceFilterDropdowns,
    enhanceFilterPanels,
    enhanceInputActions,
    initOtpInputs,
    pruneEmptyRecordCardFields,
    toast: showToast
  };
  // OTP 6 cifre peste un singur <input> (data-bp-otp="plain|recovery").
  function initOtpInputs(root = D) {
    each(root, 'input[data-bp-otp]:not([data-bp-otp-ready])', (plain) => {
      const form = plain.form, field = plain.closest('.bp-field'), ds = plain.dataset;
      if (!form || !field) return;
      ds.bpOtpReady = '1';
      const allowRecovery = ds.bpOtp === 'recovery', label = $(field, 'label');
      const otpLabel = ds.bpOtpLabel || str(label?.textContent) || 'Cod de 6 cifre';
      const origAttrs = 'maxlength inputmode autocomplete pattern aria-label'.split(' ').map((k) => [k, ga(plain, k)]);
      const slots = [...Array(6)].map(() => mk('span', 'bp-otp__digit', { 'aria-hidden': 'true' })), wrap = mk('div', 'bp-otp', 0, ...slots);

      const renderSlots = () => {
        if (wrap.hidden) return;
        const val = plain.value, focused = D.activeElement === plain, ss = Math.min(5, plain.selectionStart ?? val.length), se = plain.selectionEnd ?? ss;
        slots.forEach((s, i) => { s.textContent = val[i] || ''; s.classList.toggle('is-active', focused && (se > ss ? i >= ss && i < se : i === ss)); });
      };

      const setOtpMode = (onMode) => {
        wrap.hidden = !onMode;
        if (label) label.hidden = onMode;
        if (onMode) {
          wrap.prepend(plain);
          plain.type = 'text';
          ra(plain, 'maxlength');
          attr(plain, { inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '\\d{6}', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': otpLabel });
        } else {
          wrap.after(plain);
          origAttrs.forEach(([k, v]) => v === null ? ra(plain, k) : sa(plain, k, v));
        }
        plain.required = true;
        renderSlots();
      };

      plain.before(wrap);
      setOtpMode(true);

      let sent;
      on(window, 'pageshow', () => { sent = 0; });

      const digits = (v) => (v || '').replace(/\D/g, '').slice(0, 6);
      const setCaret = (n) => { try { plain.setSelectionRange(n, n); } catch {} };
      const applyDigits = (raw) => {
        const d = digits(raw);
        if (plain.value !== d) { plain.value = d; setCaret(d.length); }
        renderSlots();
        if (d.length === 6 && !sent) form.requestSubmit();
      };

      on(plain, 'input', () => { if (!wrap.hidden) applyDigits(plain.value); });
      on(plain, 'paste', (e) => {
        if (wrap.hidden) return;
        const d = digits(e.clipboardData?.getData('text'));
        if (!d) return;
        e.preventDefault();
        applyDigits(d);
      });
      on(plain, 'focus', () => {
        if (!wrap.hidden && plain.selectionStart === plain.selectionEnd) setCaret(plain.value.length);
        renderSlots();
      });
      'blur keyup click select'.split(' ').forEach((ev) => on(plain, ev, renderSlots));

      on(form, 'submit', (e) => {
        if (sent) return e.preventDefault();
        if (!wrap.hidden) {
          const d = digits(plain.value);
          if (plain.value !== d) plain.value = d;
          renderSlots();
          if (d.length !== 6) { e.preventDefault(); return plain.focus(); }
        }
        sent = 1;
      });

      if (allowRecovery) {
        const labels = [ds.bpOtpRecoveryLabel || 'Folosește un cod de recuperare', ds.bpOtpCodeLabel || 'Folosește codul din aplicație'];
        const toggle = mk('button', 'bp-button bp-button--ghost bp-button--sm bp-otp__switch', { type: 'button' }, labels[0]);
        on(toggle, 'click', () => { const to = wrap.hidden; plain.value = ''; setOtpMode(to); toggle.textContent = labels[to ? 0 : 1]; plain.focus(); });
        field.append(toggle);
      }

      plain.focus();
      renderSlots();
    });
  }

  // Dezactivează butoanele din .bp-input-action cât timp câmpul e gol (cu excepția data-bp-keep-enabled).
  const nativeInputValueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

  function syncInputActionWrap(w) {
    const inp = $(w, '.bp-input');
    if (!inp) return;
    const empty = !inp.value;
    $$(w, '.bp-input-action__button:not([data-bp-keep-enabled])').forEach((b) => {
      if (empty && !b.disabled) { b.disabled = true; b.dataset.bpEd = '1'; }
      else if (!empty && b.dataset.bpEd) { b.disabled = false; delete b.dataset.bpEd; }
    });
  }

  function enhanceInputActionWrap(w) {
    const inp = $(w, '.bp-input');
    if (inp instanceof HTMLInputElement && !inp._bpVh && nativeInputValueDesc?.set) {
      inp._bpVh = 1;
      Object.defineProperty(inp, 'value', { configurable: true, get() { return nativeInputValueDesc.get.call(this); }, set(v) { nativeInputValueDesc.set.call(this, v); syncInputActionWrap(w); } });
    }
    syncInputActionWrap(w);
  }

  // declarație, nu const: e folosită mai sus, în 05 (nodeEnhancers), la încărcarea scriptului
  function enhanceInputActions(r = D) { each(r, '.bp-input-action', enhanceInputActionWrap); }

  ['input', 'change'].forEach((ev) => on(D, ev, (e) => {
    const w = asEl(e.target)?.closest('.bp-input-action');
    if (w) syncInputActionWrap(w);
  }));
  on(D, 'reset', (e) => {
    const f = asEl(e.target);
    if (f) requestAnimationFrame(() => { $$(f, 'select.bp-select').forEach(syncSelectControl); each(f, '.bp-input-action', syncInputActionWrap); });
  });
  nodeEnhancers.forEach((fn) => fn());
  syncThemeToggles();
  on(window, 'load', () => enhanceFilterPanels());

  // Telemetrie opțională către <html data-bp-client-events>.
  (function () {
    const de = D.documentElement, endpoint = ga(de, 'data-bp-client-events'), N = navigator, S = (v) => String(v || '');
    if (!endpoint) return;
    const queue = [];
    let sent = 0, timer = null, model = '';
    const brand = (N.userAgentData?.brands || []).find((i) => /Microsoft Edge|Google Chrome|Chromium/i.test(i.brand));
    const ua = N.userAgent || '';
    const browser = brand?.brand || (/Firefox\//.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Microsoft Edge' : /Chrome\//.test(ua) ? 'Google Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Unknown');
    const displayContext = () => {
      const visual = visualViewport;
      return {
        viewport_width: innerWidth,
        viewport_height: innerHeight,
        visual_width: rd(visual?.width ?? innerWidth),
        visual_height: rd(visual?.height ?? innerHeight),
        screen_width: screen?.width,
        screen_height: screen?.height,
        dpr: devicePixelRatio || 1,
        scale: visual?.scale || 1,
        orientation: innerWidth > innerHeight ? 'landscape' : 'portrait',
        platform: S(N.userAgentData?.platform || N.platform).slice(0, 80),
        model,
        browser,
        input: matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse',
        overflow: de.scrollWidth > de.clientWidth + 1 ? 1 : 0,
        theme: resolvedTheme(),
      };
    };
    const flush = () => {
      timer = null;
      if (!queue.length) return;
      const batch = queue.splice(0, 20), body = JSON.stringify({ events: batch }), type = 'application/json';
      sent += batch.length;
      try { if (N.sendBeacon?.(endpoint, new Blob([body], { type }))) return; } catch (_) {}
      try { fetch(endpoint, { method: 'POST', body, headers: { 'Content-Type': type }, credentials: 'same-origin', keepalive: true }).catch(() => {}); } catch (_) {}
    };
    const push = (type, message, value) => {
      if (sent + queue.length >= 20) return;
      queue.push({ type, page: location.pathname, message: S(message).slice(0, 200), value, display: displayContext() });
      if (!timer) timer = setTimeout(flush, 2000);
    };
    let observations = 0, lastDisplay = '', resizeTimer = null;
    const observeDisplay = () => {
      const snapshot = JSON.stringify(displayContext());
      if (observations >= 5 || snapshot === lastDisplay) return;
      lastDisplay = snapshot;
      observations++;
      push('display', '');
    };
    observeDisplay();
    [window, visualViewport].forEach((x) => x && on(x, 'resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(observeDisplay, 500); }, { passive: true }));
    N.userAgentData?.getHighEntropyValues?.(['model'])?.then((h) => { model = S(h.model).slice(0, 80); observeDisplay(); }, () => {});
    on(window, 'error', (e) => {
      const t = e.target;
      if (t && t !== window && t.tagName) {
        if (/^(IMG|SCRIPT|LINK)$/.test(t.tagName)) push('resource_error', S(t.src || t.href).split('?')[0]);
        return;
      }
      const file = S(e.filename);
      if (!file || /^(chrome|moz|safari)-extension:/.test(file)) return;
      push('js_error', `${e.message || 'error'} @${file.split('/').pop().split('?')[0]}:${e.lineno || 0}`);
    }, true);
    on(window, 'unhandledrejection', (e) => { push('unhandled_rejection', e.reason?.message || e.reason); });
    const base = D.currentScript?.src;
    on(window, 'load', () => {
      setTimeout(() => {
        const nav = performance.getEntriesByType?.('navigation')[0];
        if (nav && nav.loadEventEnd > 4000) push('slow_load', location.pathname, rd(nav.loadEventEnd));
      }, 0);
      setTimeout(observeDisplay, 4000);
      if (base) D.head.append(mk('script', 0, { async: '', src: base.replace(/business-pro(\.min)?\.js/, 'bp-timings.min.js') }));
    });
    // Doar directiva și gazda blocată: fără URL complet, eșantion de script sau query string.
    const cspSeen = new Set();
    on(D, 'securitypolicyviolation', (e) => {
      const blocked = S(e.blockedURI);
      let host = blocked.split(':')[0];
      try { if (blocked.includes('://')) host = new URL(blocked).host; } catch (_) {}
      const message = `${e.effectiveDirective || e.violatedDirective || ''} ${host}${e.disposition === 'report' ? ' (doar raportat)' : ''}`;
      if (cspSeen.size >= 5 || cspSeen.has(message)) return;
      cspSeen.add(message);
      push('csp', message);
    });
    const vitals = {};
    let vitalsSent = false;
    const observe = (type, handle, options) => {
      try {
        if (window.PerformanceObserver?.supportedEntryTypes?.includes(type)) new PerformanceObserver((list) => list.getEntries().forEach(handle)).observe({ type, buffered: true, ...options });
      } catch (_) {}
    };
    observe('largest-contentful-paint', (e) => { vitals.LCP = rd(e.startTime); });
    let shiftSum = 0, shiftStart = 0, shiftLast = 0;
    observe('layout-shift', (e) => {
      if (e.hadRecentInput) return;
      if (!shiftSum || e.startTime - shiftLast > 1000 || e.startTime - shiftStart > 5000) { shiftSum = 0; shiftStart = e.startTime; }
      shiftSum += e.value;
      shiftLast = e.startTime;
      vitals.CLS = Math.max(vitals.CLS || 0, rd(shiftSum * 1000));
    });
    observe('event', (e) => { if (e.interactionId) vitals.INP = Math.max(vitals.INP || 0, rd(e.duration)); }, { durationThreshold: 40 });
    on(D, 'visibilitychange', () => {
      if (D.visibilityState !== 'hidden') return;
      if (!vitalsSent && Object.keys(vitals).length) {
        vitalsSent = true;
        Object.entries(vitals).forEach(([name, value]) => push('vitals', name, value));
      }
      flush();
    });
  })();

  // Afișează bula în afara containerelor care decupează conținutul, cum sunt tabelele cu scroll.
  (() => {
    const M = 8, sel = '.bp-tooltip:has(>.bp-tooltip__bubble),:is(.bp-tooltip,.bp-smart-tip,.bp-info-tip,.bp-tooltip--field)[data-tooltip]';
    let anchor, hovered, focused, bubble, dismissed, visible = 1, leaveT = 0, frame = 0;
    const find = (e) => asEl(e)?.closest(sel) || null, inBub = (e) => e instanceof Node && bubble?.contains(e), tipEl = () => $(anchor, ':scope>.bp-tooltip__bubble');
    const hide = () => { if (!bubble || bubble.hidden) return; pop(bubble); bubble.hidden = true; };
    const pos = () => {
      if (!anchor?.isConnected || !visible || dismissed) return hide();
      const { clientWidth: W, clientHeight: H } = D.documentElement, t = anchor.getBoundingClientRect();
      if (!t.width || t.bottom <= 0 || t.top >= H || t.right <= 0 || t.left >= W) return hide();
      bubble.hidden = false;
      pop(bubble, 1);
      const { width: w, height: h } = bubble.getBoundingClientRect(), above = t.top - M - h, below = t.bottom + M;
      const fA = above >= M, fB = below + h <= H - M, belowOk = fB && (anchor.matches('.bp-tooltip--bottom,.bp-smart-tip--bottom,.bp-tooltip--field,.bp-info-tip') || !fA) || (!fA && !fB && H - t.bottom > t.top);
      const x = anchor.matches('.bp-tooltip--end,.bp-smart-tip--end') ? t.right - w : tipEl() ? (t.left + t.right - w) / 2 : t.left;
      const cl = (v, s, a) => `${rd(Math.max(M, Math.min(v, a - s - M)))}px`, bs = bubble.style;
      bs.setProperty('--bp-tip-left', cl(x, w, W));
      bs.setProperty('--bp-tip-top', cl(belowOk ? below : above, h, H));
    };
    const io = new IntersectionObserver((es) => { const e = es.find((x) => x.target === anchor); if (e) { visible = e.isIntersecting; pos(); } });
    const refresh = () => {
      if (!anchor || !bubble || dismissed) return;
      const inl = tipEl();
      if (inl) { const c = inl.cloneNode(true); $$(c, '[id]').forEach((x) => ra(x, 'id')); bubble.replaceChildren(...c.childNodes); }
      else bubble.textContent = ga(anchor, 'data-tooltip') || '';
      pos();
    };
    const mo = new MutationObserver(refresh);
    const sync = () => {
      const next = hovered || focused;
      if (next === anchor) return;
      mo.disconnect();
      if (anchor) { io.unobserve(anchor); ra(anchor, 'data-bp-tooltip-managed'); }
      hide();
      anchor = next; dismissed = false; visible = true;
      if (!anchor) return;
      const inl = tipEl(), txt = ga(anchor, 'data-tooltip');
      if (!inl && !txt?.trim()) return;
      if (!bubble) bubble = mk('div', 'bp-tooltip--floating', { 'data-bp-tooltip-portal': '', 'aria-hidden': 'true', hidden: '', ...(hasPop && { popover: 'manual' }) });
      const host = (hasPop && anchor.closest('dialog[open]')) || D.body;
      if (bubble.parentElement !== host) host.append(bubble);
      sa(anchor, 'data-bp-tooltip-managed', '');
      mo.observe(anchor, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-tooltip', 'hidden'] });
      io.observe(anchor);
      refresh();
    };
    on(D, 'pointerover', (e) => { if (e.pointerType === 'touch') return; if (inBub(e.target)) { clearTimeout(leaveT); hovered = anchor; return; } const tip = find(e.target); if (tip) { clearTimeout(leaveT); hovered = tip; sync(); } });
    on(D, 'pointerout', (e) => { if (e.pointerType === 'touch' || !hovered || hovered.contains(e.relatedTarget) || inBub(e.relatedTarget)) return; clearTimeout(leaveT); leaveT = setTimeout(() => { hovered = null; sync(); }, 150); });
    on(D, 'focusin', (e) => { focused = e.target.matches?.(':focus-visible') ? find(e.target) : null; if (focused) hovered = null; sync(); });
    on(D, 'focusout', (e) => { if (!focused?.contains(e.relatedTarget)) { focused = null; sync(); } });
    on(D, 'keydown', (e) => { if (e.key === 'Escape' && bubble && !bubble.hidden) { dismissed = 1; hide(); } });
    const sched = () => { if (anchor?.hasAttribute('data-bp-tooltip-managed') && !frame) frame = requestAnimationFrame(() => { frame = 0; pos(); }); };
    on(D, 'scroll', sched, { capture: true, passive: true });
    on(window, 'resize', sched, { passive: true });
  })();

  function installPwaRefresh() {
    if (!$(D, 'link[rel="manifest"]') || (!matchMedia('(display-mode: standalone),(display-mode: minimal-ui)').matches && navigator.standalone !== true)) return;
    const ro = !isEn(), label = ro ? 'Reîmprospătează pagina' : 'Refresh page', edited = new WeakSet();
    'input change'.split(' ').forEach((t) => on(D, t, (e) => { if (e.target.form && (e.isTrusted || navigator.userActivation?.isActive)) edited.add(e.target.form); }, true));
    'reset submit'.split(' ').forEach((t) => on(window, t, (e) => { if (!e.defaultPrevented) edited.delete(e.target); }));
    const btnEl = mk('button', 'bp-icon-button bp-overflow__trigger', { type: 'button', 'aria-label': label, title: label }, bpIcon('bp-icon--refresh-cw'));
    on(btnEl, 'click', async () => {
      if ([...D.forms].some((f) => edited.has(f) && f.getClientRects().length) && !(await confirmDialog({ message: ro ? 'Modificările nesalvate se vor pierde.' : 'Unsaved changes will be lost.', confirmLabel: label, cancelLabel: ro ? 'Anulează' : 'Cancel', danger: true }))) return;
      dispatchEvent(new Event('bp:page-refresh'));
      location.reload();
    });
    D.body.append(mk('div', 'bp-pwa-refresh', 0, btnEl));
  }
  D.body ? installPwaRefresh() : on(D, 'DOMContentLoaded', installPwaRefresh, { once: true });

  dispatchEvent(new CustomEvent('bp:ready', { detail: { version: D.documentElement.dataset.bpVersion || '' } }));
})();
