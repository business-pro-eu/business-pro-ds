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

