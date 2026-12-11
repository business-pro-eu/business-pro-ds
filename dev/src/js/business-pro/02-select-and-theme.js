  function selectMenuFor(control) {
    return control?._bpSelectMenu || control?.querySelector('.bp-select-control__menu') || null;
  }

  function restoreSelectMenu(control) {
    const menu = selectMenuFor(control);
    if (!control || !menu) return;
    if (menu.parentElement !== control) control.appendChild(menu);
    menu.classList.remove('bp-select-control__menu--portal', 'is-opening-up');
    menu.removeAttribute('style');
  }

  function closeSelectControl(control) {
    const menu = selectMenuFor(control);
    if (menu) menu.hidden = true;
    control?.querySelector('.bp-select-control__trigger')?.setAttribute('aria-expanded', 'false');
    restoreSelectMenu(control);
  }

  function positionSelectMenu(control) {
    const trigger = control?.querySelector('.bp-select-control__trigger');
    const menu = selectMenuFor(control);
    if (!trigger || !menu || menu.hidden) return;

    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.visualViewport?.width || window.innerWidth;
    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    const rootStyles = getComputedStyle(document.documentElement);
    const cssGutter = Number.parseFloat(rootStyles.getPropertyValue('--bp-page-gutter'));
    const gutter = Number.isFinite(cssGutter) && cssGutter > 0 ? cssGutter : 8;
    const gap = 4;
    const below = Math.max(0, viewportHeight - rect.bottom - gap - gutter);
    const above = Math.max(0, rect.top - gap - gutter);
    const openUp = below < 180 && above > below;
    const width = Math.min(rect.width, viewportWidth - gutter * 2);
    const left = Math.min(Math.max(gutter, rect.left), Math.max(gutter, viewportWidth - width - gutter));

    menu.classList.add('bp-select-control__menu--portal');
    menu.classList.toggle('is-opening-up', openUp);
    Object.assign(menu.style, {
      position: 'fixed',
      right: 'auto',
      left: `${left}px`,
      width: `${width}px`,
      maxHeight: `${Math.max(96, openUp ? above : below)}px`,
      top: openUp ? 'auto' : `${rect.bottom + gap}px`,
      bottom: openUp ? `${viewportHeight - rect.top + gap}px` : 'auto',
    });
  }

  function openSelectControl(control) {
    const menu = selectMenuFor(control);
    const trigger = control?.querySelector('.bp-select-control__trigger');
    if (!control || !menu || !trigger) return;
    closeAllDropdowns(control);
    // Apply fixed positioning before the menu becomes visible so it never
    // joins the body flow layout: a transient in-flow menu can toggle the
    // page scrollbar, firing a visualViewport resize that instantly closes it.
    menu.classList.add('bp-select-control__menu--portal');
    menu.style.position = 'fixed';
    menu.hidden = false;
    document.body.appendChild(menu);
    trigger.setAttribute('aria-expanded', 'true');
    positionSelectMenu(control);
    menu.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
  }

  function resolvedTheme() {
    if (window.BPTheme?.resolved) return window.BPTheme.resolved;
    if (document.documentElement.dataset.bpTheme === 'dark') return 'dark';
    if (document.documentElement.dataset.bpTheme === 'light') return 'light';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function syncThemeLogos(root = document) {
    const theme = resolvedTheme();
    const logos = [];
    if (root instanceof Element && root.matches('img[data-bp-logo-light][data-bp-logo-dark]')) {
      logos.push(root);
    }
    root.querySelectorAll?.('img[data-bp-logo-light][data-bp-logo-dark]').forEach((logo) => logos.push(logo));
    logos.forEach((logo) => {
      const nextSrc = theme === 'dark' ? logo.dataset.bpLogoDark : logo.dataset.bpLogoLight;
      if (nextSrc && logo.getAttribute('src') !== nextSrc) {
        logo.setAttribute('src', nextSrc);
      }
    });
  }

  function syncThemeToggles() {
    const theme = resolvedTheme();
    syncThemeLogos();
    document.querySelectorAll('[data-bp-theme-toggle]').forEach((button) => {
      const nextLabel = theme === 'dark' ? 'Activează tema luminoasă' : 'Activează tema întunecată';
      button.setAttribute('aria-label', nextLabel);
      button.setAttribute('title', nextLabel);
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      const icon = button.querySelector('.bp-icon');
      icon?.classList.toggle('bp-icon--sun', theme === 'dark');
      icon?.classList.toggle('bp-icon--moon', theme !== 'dark');
    });
  }

  function setTheme(theme) {
    if (window.BPTheme?.set) {
      window.BPTheme.set(theme);
    } else {
      document.documentElement.dataset.bpTheme = theme;
      document.documentElement.dataset.bpThemeSource = 'manual';
      try {
        localStorage.setItem(themeStorageKey, theme);
        localStorage.setItem('bp-theme-preference', theme);
      } catch (error) {
        // The selected theme still applies for the current page.
      }
    }
    syncThemeToggles();
  }

  // Search inside a navigation panel (.bp-nav-grid with an input[data-bp-nav-search]): filters its items by text, ignoring case and diacritics.
  document.addEventListener('input', (event) => {
    const input = event.target instanceof Element ? event.target.closest('[data-bp-nav-search]') : null;
    if (!input) return;
    const menu = input.closest('.bp-nav-grid');
    if (!menu) return;
    const fold = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const query = fold(input.value);
    let shown = 0;
    menu.querySelectorAll('.bp-nav-grid__item').forEach((item) => {
      const match = !query || fold(item.textContent).includes(query);
      item.hidden = !match;
      if (match) shown += 1;
    });
    menu.querySelectorAll('.bp-nav-grid__section').forEach((section) => {
      section.hidden = !section.querySelector('.bp-nav-grid__item:not([hidden])');
    });
    const empty = menu.querySelector('[data-bp-nav-empty]');
    if (empty) empty.hidden = shown > 0;
  });

  window.addEventListener('bp:themechange', syncThemeToggles);

