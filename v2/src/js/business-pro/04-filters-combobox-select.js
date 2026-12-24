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
    on(inp, 'keydown', (e) => {
      const k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (m.hidden) open();
        const list = getItems().filter((x) => !x.hidden && !x.disabled);
        const cur = list.findIndex((x) => x.classList.contains('is-highlighted'));
        hiItem(list, cur < 0 ? (k === 'ArrowDown' ? 0 : list.length - 1) : cur + (k === 'ArrowDown' ? 1 : -1));
      } else if (k === 'Enter' && !m.hidden) {
        const list = getItems().filter((x) => !x.hidden && !x.disabled);
        const t = list.find((x) => x.classList.contains('is-highlighted')) || list[0];
        if (t) { e.preventDefault(); pick(t); }
      } else if (k === 'Escape' && !m.hidden) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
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

  function syncFilterDropdownCombo(m, open) {
    const d = filterDropFor(m), combo = $(d, ':scope>.bp-filter-dropdown__combo'), trig = $(d, ':scope>.bp-filter-trigger');
    if (!combo || !trig) return;
    const inp = $(combo, '.bp-filter-dropdown__input');
    if (open && combo.hidden) {
      combo.style.minWidth = d.closest('.bp-filter-panel') ? '' : `${Math.max(rd(trig.getBoundingClientRect().width), 160)}px`;
      inp.placeholder = trig.textContent.trim();
      inp.value = '';
      trig.hidden = true;
      combo.hidden = false;
      resetFilterList(m);
      inp.focus({ preventScroll: true });
    } else if (!open && !combo.hidden) {
      combo.hidden = true;
      trig.hidden = false;
      inp.value = '';
      resetFilterList(m);
    }
  }

  function attachFilterDropdownCombo(d, trig, m) {
    if (!$(trig, '.bp-filter-trigger__chevron')) trig.append(bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron'));
    if ($(d, ':scope>.bp-filter-dropdown__combo') || m.dataset.bpNoSearch === '1' || $(m, FILTER_SEARCH_SEL)) return;
    const combo = mk('span', 'bp-filter-dropdown__combo'), inp = mkComboInput('bp-filter-dropdown__input', 'true'), chev = bpIcon('bp-icon--chevron-down', 'bp-filter-trigger__chevron');
    combo.hidden = true;
    combo.append(bpIcon('bp-icon--search'), inp, chev);
    trig.after(combo);
    const close = () => { m.classList.remove('is-open'); m.hidden = true; sa(trig, 'aria-expanded', 'false'); syncFilterDropdownCombo(m, false); trig.focus(); };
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
      positionDropdownInViewport(m, combo);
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
    inp.removeAttribute('list');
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
    const cur = sel.options[sel.selectedIndex]?.textContent || '', q = (qt == null || qt === cur) ? '' : bpFold(qt.trim());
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
      if (D.activeElement !== trig || m?.hidden) trig.value = sel.options[sel.selectedIndex]?.textContent || '';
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
    const commit = (val) => { if (String(sel.value) !== String(val)) { sel.value = val; emit(sel); } trig.value = sel.options[sel.selectedIndex]?.textContent || ''; closeSelectControl(wrap); };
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
