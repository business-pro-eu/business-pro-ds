(() => {
  // Text pentru căutare fără majuscule și diacritice (global, folosit și de module).
  const bpFold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  window.bpFold = bpFold;

  const focusableSelector = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const OPEN_MENU_SEL = '[data-bp-floating-menu]:not([hidden]),.bp-filter-dropdown__menu.is-open,.bp-menu-toggle-state.is-open,.bp-nav-dropdown.is-open>.bp-nav-dropdown__menu';
  const FILTER_SEARCH_SEL = '.bp-dropdown-search,.bp-filter-dropdown__search';
  const D = document;
  const $ = (r, s) => r?.querySelector?.(s) || null;
  const $$ = (r, s) => [...(r?.querySelectorAll?.(s) || [])];
  const rd = Math.round;
  const on = (t, e, f, o) => t.addEventListener(e, f, o);
  const ga = (e, k) => e?.getAttribute?.(k);
  const sa = (e, k, v) => e?.setAttribute?.(k, v);
  const ra = (e, k) => e?.removeAttribute?.(k);
  const str = (v) => String(v ?? '').trim();
  const selText = (s) => s?.options[s.selectedIndex]?.textContent || '';

  let activeDialog = null;
  let activeTrigger = null;
  const themeStorageKey = 'bp-theme';

  function attr(e, o) {
    if (e && o) Object.entries(o).forEach(([k, v]) => sa(e, k, v));
    return e;
  }

  function mk(tag, cls, attrs, text) {
    const e = D.createElement(tag);
    if (cls) e.className = cls;
    attr(e, attrs);
    if (text) e.textContent = text;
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
    const vw = window.visualViewport?.width || innerWidth;
    const vh = window.visualViewport?.height || innerHeight;
    const rs = getComputedStyle(D.documentElement);
    const cg = parseFloat(rs.getPropertyValue('--bp-page-gutter'));
    return { vw, vh, fs: parseFloat(rs.fontSize) || 16, g: Number.isFinite(cg) && cg > 0 ? cg : 8 };
  }

  function bpIcon(...names) {
    return mk('i', `bp-icon ${names.join(' ')}`, { 'aria-hidden': 'true' });
  }
  function selectMenuFor(c) { return c?._bpSelectMenu || $(c, '.bp-select-control__menu'); }

  function restoreSelectMenu(c) {
    const m = selectMenuFor(c);
    if (!c || !m) return;
    if (m.parentElement !== c) c.append(m);
    m.classList.remove('bp-select-control__menu--portal', 'is-opening-up');
    ra(m, 'style');
  }

  function closeSelectControl(c) {
    const m = selectMenuFor(c), t = $(c, '.bp-select-control__trigger');
    if (m) m.hidden = true;
    sa(t, 'aria-expanded', 'false');
    if (t?.tagName === 'INPUT') t.value = selText($(c, 'select.bp-select'));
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

  on(window, 'bp:themechange', syncThemeToggles);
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
  function menuForFilterTrigger(t) {
    const s = t?.dataset?.bpMenuToggle || '', ac = ga(t, 'aria-controls');
    return s ? $(D, s) : (ac ? D.getElementById(ac) : null);
  }

  function filterMenuItems(m) {
    if (!m) return [];
    return [...new Set($$(m, '.bp-dropdown-list>button,.bp-dropdown-list>a,.bp-filter-dropdown__list>button,.bp-filter-dropdown__list>a,:scope>.bp-overflow__item,:scope>button,:scope>a').filter((i) => !i.closest(FILTER_SEARCH_SEL)))];
  }

  function hiItem(list, idx) {
    list.forEach((e) => e.classList.remove('is-highlighted'));
    if (!list.length) return;
    const el = list[((idx % list.length) + list.length) % list.length];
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
        const a = act(), cur = a.findIndex(hi);
        hiItem(a, cur < 0 ? (k === 'ArrowDown' ? 0 : a.length - 1) : cur + (k === 'ArrowDown' ? 1 : -1));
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

  const FILTER_ALL_LABEL = /^\s*(toate|toți|toti|tot|all|any|oricare)\b/i;

  function syncSingleOptionFilter(node) {
    const d = node?.closest?.('.bp-filter-dropdown');
    if (!d?.closest('.bp-data-toolbar,[data-bp-mobile-filter-source],.bp-toolbar-row,[data-bp-filter-region]') || d.hasAttribute('data-bp-keep-visible')) return;
    const t = $(d, 'button[aria-controls],button[data-bp-menu-toggle]');
    const items = filterMenuItems(menuForFilterTrigger(t) || $(d, '.bp-filter-dropdown__menu'));
    const ours = d.hasAttribute('data-bp-single-option');
    if (d.hidden && !ours) return;
    const isAll = (i) => i.hasAttribute('data-bp-filter-all') || [...i.attributes].some((a) => /^(data-.*)?value$/.test(a.name) && (a.value === 'all' || a.value === '')) || FILTER_ALL_LABEL.test(i.textContent || '');
    const real = items.filter((i) => !isAll(i)).length;
    const hide = items.length > 0 && real < items.length && real <= 1 && !t?.classList.contains('is-active') && ga(t, 'aria-expanded') !== 'true';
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
    if (!combo || !trig || open !== combo.hidden) return;
    const inp = $(combo, '.bp-filter-dropdown__input');
    if (open) { m.prepend(combo); inp.placeholder = trig.textContent.trim(); }
    else trig.after(combo);
    combo.hidden = !open;
    trig.style.opacity = open ? '0' : '';
    inp.value = '';
    resetFilterList(m);
    if (open) inp.focus({ preventScroll: true });
  }

  function attachFilterDropdownCombo(d, trig, m) {
    if (!$(trig, '.bp-filter-trigger__chevron')) trig.append(bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron'));
    if (comboFor(d, m) || m.dataset.bpNoSearch === '1' || $(m, FILTER_SEARCH_SEL)) return;
    const combo = mk('span', 'bp-filter-dropdown__combo'), inp = mkComboInput('bp-filter-dropdown__input', 'true'), chev = bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron');
    combo.hidden = true;
    combo.append(bpIcon('bp-icon--search'), inp, chev);
    trig.after(combo);
    const close = () => { closeMenuEl(m); sa(trig, 'aria-expanded', 'false'); trig.focus(); };
    on(combo, 'click', (e) => e.stopPropagation());
    on(chev, 'pointerdown', (e) => { e.preventDefault(); close(); });
    on(inp, 'input', () => {
      const q = bpFold(inp.value.trim()), items = filterMenuItems(m);
      const vis = items.filter((i) => { const ok = !q || bpFold(i.textContent || '').includes(q); i.hidden = !ok; return ok; });
      const wrap = $(m, '.bp-filter-dropdown__list,.bp-dropdown-list') || m, emp = $(wrap, '[data-bp-filter-empty]');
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
    each(r, '.bp-data-toolbar button,[data-bp-mobile-filter-source] button,.bp-toolbar-row button,[data-bp-filter-region] button', (trig) => {
      if (trig.matches('.bp-mobile-filter-trigger,.bp-icon-button,[data-bp-dialog-open],[data-bp-theme-toggle]')) return;
      const m = menuForFilterTrigger(trig);
      if (!m) { if (trig.hasAttribute('aria-pressed')) trig.classList.add('bp-button', 'bp-button--sm', 'bp-filter-trigger'); return; }
      trig.classList.add('bp-button', 'bp-button--sm', 'bp-filter-trigger');
      const d = trig.closest('.bp-filter-dropdown');
      if (d && m.matches('.bp-filter-dropdown__menu')) attachFilterDropdownCombo(d, trig, m);
      enhanceFilterMenu(m);
    });
    syncSingleOptionFilters(r);
    const m = r.matches?.('.bp-filter-menu,.bp-filter-dropdown__menu,[data-bp-floating-menu],.bp-overflow__menu') ? r : r.closest?.('.bp-filter-menu');
    if (m?.classList?.contains('bp-filter-menu')) enhanceFilterMenu(m);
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
    const wrap = mk('span', 'bp-combobox'), tog = mk('button', 'bp-icon-button bp-combobox__toggle', { type: 'button', tabindex: '-1', 'aria-label': 'Afișează opțiunile', 'aria-expanded': 'false' }), m = mk('div', 'bp-combobox__menu', { role: 'listbox' });
    tog.append(bpIcon('bp-icon--chevron-down'));
    m.hidden = true;
    inp.before(wrap);
    wrap.append(inp, tog, m);
    const setExp = (v) => { sa(tog, 'aria-expanded', v); sa(inp, 'aria-expanded', v); };
    const open = () => { closeAllDropdowns(wrap); renderCombobox(inp); m.hidden = false; setExp('true'); requestAnimationFrame(() => positionDropdownInViewport(m, inp)); };
    const close = () => { m.hidden = true; setExp('false'); };
    const pick = (o) => {
      if (o.dataset.action === 'create') { close(); inp.dispatchEvent(new CustomEvent('bp-combobox-create', { bubbles: true, detail: { query: str(inp.value) } })); return; }
      inp.value = o.dataset.value;
      emit(inp);
      close();
    };
    on(tog, 'pointerdown', (e) => { e.preventDefault(); if (m.hidden) { inp.focus(); open(); } else close(); });
    on(inp, 'focus', open);
    on(inp, 'click', () => { if (m.hidden) open(); });
    on(inp, 'input', open);
    on(inp, 'blur', close);
    bindCombo(inp, m, () => $$(m, '.bp-combobox__option'), open, pick, close);
    on(m, 'click', (e) => { const o = e.target.closest('.bp-combobox__option'); if (o) pick(o); });
  }

  function renderSelectOptions(c, sel, qt) {
    const m = selectMenuFor(c);
    if (!m) return;
    const cur = selText(sel), q = (qt == null || qt === cur) ? '' : bpFold(qt.trim());
    const nodes = sortFold([...sel.options], q, (o) => o.textContent || '').map((o) => mkOpt('bp-select-control__option', o.value, o.textContent, o.value === String(sel.value), o.disabled));
    if (!nodes.length) nodes.push(mk('span', 'bp-combobox__empty', null, 'Niciun rezultat.'));
    m.replaceChildren(...nodes);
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
    if (m?.hidden) renderSelectOptions(c, sel, null);
  }

  function enhanceSelect(sel) {
    if (!sel?.classList?.contains('bp-select') || sel.parentElement?.classList.contains('bp-select-control')) return;
    const wrap = mk('span', `bp-select-control${sel.classList.contains('bp-data-toolbar__control') ? ' bp-data-toolbar__control' : ''}${sel.classList.contains('bp-select--content') ? ' bp-select-control--content' : ''}`);
    const trig = mkComboInput('bp-input bp-select-control__trigger'), ico = bpIcon('bp-icon--chevron-down', 'bp-select-control__icon'), m = mk('div', 'bp-select-control__menu', { role: 'listbox' });
    m.hidden = true;
    sel.before(wrap);
    sel.classList.add('bp-sr-only');
    attr(sel, { tabindex: '-1', 'aria-hidden': 'true' });
    wrap.append(sel, trig, ico);
    if (sel.classList.contains('bp-select--content')) wrap.append(mk('span', 'bp-select-control__sizer', { 'aria-hidden': 'true' }));
    wrap.append(m);
    wrap._bpSelectMenu = m;
    const commit = (val) => { if (String(sel.value) !== String(val)) { sel.value = val; emit(sel); } trig.value = selText(sel); closeSelectControl(wrap); };
    const open = (qt = null) => { renderSelectOptions(wrap, sel, qt); openSelectControl(wrap); };
    let justFocused = false;
    on(trig, 'focus', () => { justFocused = true; syncSelectControl(sel); trig.select(); open(null); });
    on(trig, 'mouseup', (e) => { if (justFocused) { e.preventDefault(); justFocused = false; } });
    on(trig, 'click', () => { if (m.hidden) { trig.select(); open(null); } });
    on(ico, 'pointerdown', (e) => { e.preventDefault(); if (!trig.disabled) { if (m.hidden) trig.focus(); else closeSelectControl(wrap); } });
    on(trig, 'input', () => { renderSelectOptions(wrap, sel, trig.value); if (m.hidden) openSelectControl(wrap); else positionSelectMenu(wrap); });
    on(trig, 'blur', () => {
      const q = bpFold(trig.value.trim()), exact = q ? [...sel.options].find((o) => !o.disabled && bpFold(o.textContent.trim()) === q) : null;
      if (exact && String(exact.value) !== String(sel.value)) commit(exact.value);
      else closeSelectControl(wrap);
    });
    bindCombo(trig, m, () => $$(m, '.bp-select-control__option'), () => open(null), (o) => commit(o.dataset.value), () => closeSelectControl(wrap));
    on(m, 'click', (e) => { const o = e.target.closest('.bp-select-control__option'); if (o && !o.disabled) commit(o.dataset.value); });
    on(sel, 'change', () => syncSelectControl(sel));
    syncSelectControl(sel);
  }

  on(D, 'click', (e) => {
    const t = e.target instanceof Element ? e.target : null, lbl = t?.closest('label'), sel = lbl?.control;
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
      if (m.classList.contains('bp-filter-dropdown__menu') || !t?.matches('.bp-button:not(.bp-icon-button)')) return;
      if (!$(t, '.bp-icon--chevron-down')) t.append(bpIcon('bp-icon--chevron-down'));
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
  /* Toast notifications */

  let toastStack = null;

  function getToastStack() {
    if (toastStack?.isConnected) return toastStack;
    toastStack = mk('div', 'bp-toast-stack', { 'aria-label': 'Notificări' });
    (D.body || D.documentElement).append(toastStack);
    return toastStack;
  }

  function showToast(message, type = 'info', duration = 4000, onDismiss) {
    const icons = { success: 'circle-check', danger: 'circle-x', warning: 'triangle-alert', info: 'info' };
    const norm = type === 'error' ? 'danger' : type, valid = icons[norm] ? norm : 'info', content = str(message);
    if (!content) return null;
    const toast = mk('div', `bp-toast bp-toast--${valid}`, { role: valid === 'danger' ? 'alert' : 'status', 'aria-live': valid === 'danger' ? 'assertive' : 'polite', 'aria-atomic': 'true' });
    const close = mk('button', 'bp-toast__close', { type: 'button', 'aria-label': 'Închide notificarea' });
    close.append(bpIcon('bp-icon--x'));
    toast.append(bpIcon(`bp-icon--${icons[valid]}`), mk('span', 'bp-toast__message', null, content), close);

    let dismissed = false, timer = null;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timer);
      toast.classList.replace('is-visible', 'is-leaving');
      setTimeout(() => toast.remove(), 240);
      onDismiss?.();
      dispatchEvent(new CustomEvent('bp:toastdismiss', { detail: { element: toast, type: valid } }));
    };

    on(close, 'click', dismiss);
    getToastStack().append(toast);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    if (+duration > 0) timer = setTimeout(dismiss, +duration);
    dispatchEvent(new CustomEvent('bp:toast', { detail: { element: toast, dismiss, type: valid } }));
    return { element: toast, dismiss };
  }

  window.BPToast = showToast;

  $$(D, '[data-bp-toast]').forEach((el) => {
    const type = el.dataset.bpToast || 'info';
    showToast(el.textContent, type, type === 'success' || type === 'info' ? 4000 : 9000);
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
    const LEN = 6;
    each(root, 'input[data-bp-otp]:not([data-bp-otp-ready])', (plain) => {
      const form = plain.form, field = plain.closest('.bp-field');
      if (!form || !field) return;
      plain.dataset.bpOtpReady = '1';
      const allowRecovery = plain.dataset.bpOtp === 'recovery', label = $(field, 'label');
      const otpLabel = plain.dataset.bpOtpLabel || str(label?.textContent) || (`Cod de ${LEN} cifre`);
      const origAttrs = ['maxlength', 'inputmode', 'autocomplete', 'pattern', 'aria-label'].map((k) => [k, ga(plain, k)]);
      const wrap = mk('div', 'bp-otp');
      const slots = Array.from({ length: LEN }, () => { const s = mk('span', 'bp-otp__digit', { 'aria-hidden': 'true' }); wrap.append(s); return s; });

      const renderSlots = () => {
        if (wrap.hidden) return;
        const val = plain.value, focused = D.activeElement === plain;
        const ss = Math.min(LEN - 1, typeof plain.selectionStart === 'number' ? plain.selectionStart : val.length);
        const se = typeof plain.selectionEnd === 'number' ? plain.selectionEnd : ss;
        slots.forEach((s, i) => { s.textContent = val[i] || ''; s.classList.toggle('is-active', focused && (se > ss ? i >= ss && i < se : i === ss)); });
      };

      const setOtpMode = (onMode) => {
        wrap.hidden = !onMode;
        if (label) label.hidden = onMode;
        if (onMode) {
          wrap.prepend(plain);
          Object.assign(plain, { type: 'text', inputMode: 'numeric', autocomplete: 'one-time-code' });
          ra(plain, 'maxlength');
          attr(plain, { pattern: `\\d{${LEN}}`, autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': otpLabel });
        } else {
          wrap.after(plain);
          origAttrs.forEach(([k, v]) => v === null ? ra(plain, k) : sa(plain, k, v));
        }
        plain.required = true;
        renderSlots();
      };

      plain.before(wrap);
      setOtpMode(true);

      let sent = false;
      on(window, 'pageshow', () => { sent = false; });

      const digits = (v) => String(v || '').replace(/\D/g, '').slice(0, LEN);
      const setCaret = (n) => { try { plain.setSelectionRange(n, n); } catch (_) {} };
      const applyDigits = (raw) => {
        const d = digits(raw);
        if (plain.value !== d) { plain.value = d; setCaret(d.length); }
        renderSlots();
        if (d.length === LEN && !sent) form.requestSubmit();
      };

      on(plain, 'input', () => { if (!wrap.hidden) applyDigits(plain.value); });
      on(plain, 'paste', (e) => {
        if (wrap.hidden) return;
        const d = digits((e.clipboardData || window.clipboardData)?.getData('text'));
        if (!d) return;
        e.preventDefault();
        applyDigits(d);
      });
      on(plain, 'focus', () => {
        if (!wrap.hidden && plain.selectionStart === plain.selectionEnd) setCaret(plain.value.length);
        renderSlots();
      });
      ['blur', 'keyup', 'click', 'select'].forEach((ev) => on(plain, ev, renderSlots));

      on(form, 'submit', (e) => {
        if (sent) return e.preventDefault();
        if (!wrap.hidden) {
          const d = digits(plain.value);
          if (plain.value !== d) plain.value = d;
          renderSlots();
          if (d.length !== LEN) { e.preventDefault(); return plain.focus(); }
        }
        sent = true;
      });

      if (allowRecovery) {
        const labels = [plain.dataset.bpOtpRecoveryLabel || 'Folosește un cod de recuperare', plain.dataset.bpOtpCodeLabel || 'Folosește codul din aplicație'];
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
    const empty = inp.value === '';
    $$(w, '.bp-input-action__button:not([data-bp-keep-enabled])').forEach((b) => {
      if (empty && !b.disabled) { b.disabled = true; b.dataset.bpEmptyDisabled = '1'; }
      else if (!empty && b.dataset.bpEmptyDisabled) { b.disabled = false; delete b.dataset.bpEmptyDisabled; }
    });
  }

  function enhanceInputActionWrap(w) {
    if (!w?.classList?.contains('bp-input-action')) return;
    const inp = $(w, '.bp-input');
    if (inp instanceof HTMLInputElement && !inp._bpValueHooked && nativeInputValueDesc?.set) {
      inp._bpValueHooked = true;
      Object.defineProperty(inp, 'value', { configurable: true, get() { return nativeInputValueDesc.get.call(this); }, set(v) { nativeInputValueDesc.set.call(this, v); syncInputActionWrap(w); } });
    }
    syncInputActionWrap(w);
  }

  function enhanceInputActions(r = D) { each(r, '.bp-input-action', enhanceInputActionWrap); }

  ['input', 'change'].forEach((ev) => on(D, ev, (e) => {
    const w = e.target instanceof Element ? e.target.closest('.bp-input-action') : null;
    if (w) syncInputActionWrap(w);
  }));
  on(D, 'reset', (e) => {
    const f = e.target instanceof Element ? e.target : null;
    if (f) requestAnimationFrame(() => { $$(f, 'select.bp-select').forEach(syncSelectControl); each(f, '.bp-input-action', syncInputActionWrap); });
  });
  nodeEnhancers.forEach((fn) => fn());
  syncThemeToggles();
  on(window, 'load', () => enhanceFilterPanels());

  // Telemetrie opțională către <html data-bp-client-events>.
  (function () {
    const de = D.documentElement, endpoint = ga(de, 'data-bp-client-events');
    if (!endpoint) return;
    const queue = [];
    let sent = 0, timer = null, model = '';
    const brands = navigator.userAgentData?.brands || [];
    const brand = brands.find((i) => /Microsoft Edge|Google Chrome|Chromium/i.test(i.brand));
    const ua = navigator.userAgent || '';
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
        platform: String(navigator.userAgentData?.platform || navigator.platform || '').slice(0, 80),
        model,
        browser,
        input: matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse',
        overflow: de.scrollWidth > de.clientWidth + 1 ? 1 : 0,
        theme: resolvedTheme(),
      };
    };
    const flush = () => {
      timer = null;
      if (!queue.length) { return; }
      const batch = queue.splice(0, 20);
      sent += batch.length;
      const body = JSON.stringify({ events: batch });
      try {
        if (navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }))) { return; }
      } catch (e) { /* încearcă fetch */ }
      try { fetch(endpoint, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', keepalive: true }).catch(() => {}); } catch (e) { /* telemetria nu strică pagina */ }
    };
    const push = (type, message, value) => {
      if (sent + queue.length >= 20) { return; }
      queue.push({ type, page: location.pathname, message: String(message || '').slice(0, 200), value, display: displayContext() });
      if (!timer) { timer = window.setTimeout(flush, 2000); }
    };
    let observations = 0;
    let lastDisplay = '';
    let resizeTimer = null;
    const observeDisplay = () => {
      const snapshot = JSON.stringify(displayContext());
      if (observations >= 5 || snapshot === lastDisplay) return;
      lastDisplay = snapshot;
      observations++;
      push('display', '');
    };
    const scheduleDisplay = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(observeDisplay, 500);
    };
    observeDisplay();
    on(window, 'resize', scheduleDisplay, { passive: true });
    on(visualViewport, 'resize', scheduleDisplay, { passive: true });
    try {
      navigator.userAgentData?.getHighEntropyValues?.(['model']).then((h) => { model = String(h.model || '').slice(0, 80); observeDisplay(); }).catch(() => {});
    } catch (_) {}
    on(window, 'error', (e) => {
      const t = e.target;
      if (t && t !== window && t.tagName) {
        if (['IMG', 'SCRIPT', 'LINK'].includes(t.tagName)) push('resource_error', String(t.src || t.href || '').split('?')[0]);
        return;
      }
      const file = String(e.filename || '');
      if (!file || /^(chrome|moz|safari)-extension:/.test(file)) return;
      push('js_error', `${e.message || 'error'} @${file.split('/').pop().split('?')[0]}:${e.lineno || 0}`);
    }, true);
    on(window, 'unhandledrejection', (e) => { push('unhandled_rejection', e.reason?.message || e.reason); });
    on(window, 'load', () => {
      setTimeout(() => {
        const nav = performance.getEntriesByType?.('navigation')[0];
        if (nav && nav.loadEventEnd > 4000) push('slow_load', location.pathname, rd(nav.loadEventEnd));
      }, 0);
      setTimeout(observeDisplay, 4000);
    });
    // Doar directiva și gazda blocată: fără URL complet, eșantion de script sau query string.
    const cspSeen = new Set();
    on(D, 'securitypolicyviolation', (e) => {
      const blocked = String(e.blockedURI || '');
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
        if (typeof PerformanceObserver !== 'function' || !PerformanceObserver.supportedEntryTypes?.includes(type)) return;
        new PerformanceObserver((list) => list.getEntries().forEach(handle)).observe({ type, buffered: true, ...options });
      } catch (error) { /* browser fără suport */ }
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
    const base = D.currentScript?.src;
    if (base) on(window, 'load', () => D.head.append(Object.assign(D.createElement('script'), { async: true, src: base.replace(/business-pro(\.min)?\.js/, 'bp-timings.min.js') })));
  })();

  // Afișează bula în afara containerelor care decupează conținutul, cum sunt tabelele cu scroll.
  (() => {
    const M = 8, sel = '.bp-tooltip:has(>.bp-tooltip__bubble),:is(.bp-tooltip,.bp-smart-tip,.bp-info-tip,.bp-tooltip--field)[data-tooltip]';
    const native = typeof HTMLElement.prototype.showPopover === 'function';
    let anchor = null, hovered = null, focused = null, bubble = null, dismissed = false, visible = true, leaveT = 0, frame = 0;
    const find = (e) => e instanceof Element ? e.closest(sel) : null;
    const inBub = (e) => e instanceof Node && bubble?.contains(e);
    const hide = () => { if (!bubble || bubble.hidden) return; if (native) bubble.hidePopover(); bubble.hidden = true; };
    const pos = () => {
      if (!anchor?.isConnected || !visible || dismissed) return hide();
      const { clientWidth: W, clientHeight: H } = D.documentElement, t = anchor.getBoundingClientRect();
      if (!t.width || t.bottom <= 0 || t.top >= H || t.right <= 0 || t.left >= W) return hide();
      bubble.hidden = false;
      if (native && !bubble.matches(':popover-open')) bubble.showPopover();
      const { width: w, height: h } = bubble.getBoundingClientRect(), above = t.top - M - h, below = t.bottom + M;
      const fA = above >= M, fB = below + h <= H - M, belowOk = fB && (anchor.matches('.bp-tooltip--bottom,.bp-smart-tip--bottom,.bp-tooltip--field,.bp-info-tip') || !fA) || (!fA && !fB && H - t.bottom > t.top);
      const x = anchor.matches('.bp-tooltip--end,.bp-smart-tip--end') ? t.right - w : $(anchor, ':scope>.bp-tooltip__bubble') ? (t.left + t.right - w) / 2 : t.left;
      const cl = (v, s, a) => `${rd(Math.max(M, Math.min(v, a - s - M)))}px`, bs = bubble.style;
      bs.setProperty('--bp-tip-left', cl(x, w, W));
      bs.setProperty('--bp-tip-top', cl(belowOk ? below : above, h, H));
    };
    const io = new IntersectionObserver((es) => { const e = es.find((x) => x.target === anchor); if (e) { visible = e.isIntersecting; pos(); } });
    const refresh = () => {
      if (!anchor || !bubble || dismissed) return;
      const inl = $(anchor, ':scope>.bp-tooltip__bubble');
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
      const inl = $(anchor, ':scope>.bp-tooltip__bubble'), txt = ga(anchor, 'data-tooltip');
      if (!inl && !txt?.trim()) return;
      if (!bubble) { bubble = mk('div', 'bp-tooltip--floating', { 'data-bp-tooltip-portal': '', 'aria-hidden': 'true', ...(native ? { popover: 'manual' } : {}) }); bubble.hidden = true; }
      const host = (native && anchor.closest('dialog[open]')) || D.body;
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
    on(D, 'keydown', (e) => { if (e.key === 'Escape' && bubble && !bubble.hidden) { dismissed = true; hide(); } });
    const sched = () => { if (anchor?.hasAttribute('data-bp-tooltip-managed') && !frame) frame = requestAnimationFrame(() => { frame = 0; pos(); }); };
    on(D, 'scroll', sched, { capture: true, passive: true });
    on(window, 'resize', sched, { passive: true });
  })();

  function installPwaRefresh() {
    if (!$(D, 'link[rel="manifest"]') || (!matchMedia('(display-mode: standalone),(display-mode: minimal-ui)').matches && navigator.standalone !== true)) return;
    const ro = D.documentElement.lang.toLowerCase().startsWith('ro'), label = ro ? 'Reîmprospătează pagina' : 'Refresh page', edited = new WeakSet();
    ['input', 'change'].forEach((t) => on(D, t, (e) => { if (e.target.form && (e.isTrusted || navigator.userActivation?.isActive)) edited.add(e.target.form); }, true));
    ['reset', 'submit'].forEach((t) => on(window, t, (e) => { if (!e.defaultPrevented) edited.delete(e.target); }));
    const btn = mk('button', 'bp-icon-button bp-overflow__trigger', { type: 'button', 'aria-label': label, title: label });
    btn.append(bpIcon('bp-icon--refresh-cw'));
    on(btn, 'click', async () => {
      if ([...D.forms].some((f) => edited.has(f) && f.getClientRects().length) && !(await confirmDialog({ message: ro ? 'Modificările nesalvate se vor pierde.' : 'Unsaved changes will be lost.', confirmLabel: label, cancelLabel: ro ? 'Anulează' : 'Cancel', danger: true }))) return;
      dispatchEvent(new Event('bp:page-refresh'));
      location.reload();
    });
    const c = mk('div', 'bp-pwa-refresh');
    c.append(btn);
    D.body.append(c);
  }
  if (D.body) installPwaRefresh();
  else on(D, 'DOMContentLoaded', installPwaRefresh, { once: true });

  dispatchEvent(new CustomEvent('bp:ready', { detail: { version: D.documentElement.dataset.bpVersion || '' } }));
})();
