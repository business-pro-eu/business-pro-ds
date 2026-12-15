(() => {
  const focusableSelector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  let activeDialog = null;
  let activeTrigger = null;
  const themeStorageKey = 'bp-theme';

  function bpIcon(...names) {
    const icon = document.createElement('i');
    icon.classList.add('bp-icon', ...names);
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }

  function textElement(tagName, className, text = '') {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    return element;
  }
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
  function closeSelectControls(except = null) {
    document.querySelectorAll('.bp-select-control').forEach((control) => {
      if (control === except) return;
      closeSelectControl(control);
    });
  }

  function closeComboboxes(except = null) {
    document.querySelectorAll('.bp-combobox').forEach((control) => {
      if (control === except) return;
      control.querySelector('.bp-combobox__menu')?.setAttribute('hidden', '');
      control.querySelector('.bp-combobox__toggle')?.setAttribute('aria-expanded', 'false');
    });
  }

  function closeLegacyDropdowns(except = null) {
    document.querySelectorAll('.bp-filter-dropdown__menu.is-open, .bp-menu-toggle-state.is-open').forEach((menu) => {
      if (menu === except || menu.contains(except)) return;
      menu.classList.remove('is-open');
      menu.hidden = true;
      document.querySelectorAll(`[data-bp-menu-toggle="#${menu.id}"], [aria-controls="${menu.id}"]`).forEach((toggle) => {
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
    document.querySelectorAll('.bp-nav-dropdown.is-open').forEach((root) => {
      const menu = root.querySelector('.nav-dropdown-menu');
      if (root === except || menu === except || root.contains(except)) return;
      root.classList.remove('is-open');
      root.querySelector('[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
    });
  }

  function closeAllDropdowns(except = null) {
    closeSelectControls(except?.closest?.('.bp-select-control') || null);
    closeComboboxes(except?.closest?.('.bp-combobox') || null);
    // A filter dropdown opened inside the filter panel must not close the panel it belongs to.
    closeFloatingMenus(except?.matches?.('[data-bp-floating-menu]') ? except : (except ? visibleDropdownTrigger(except)?.closest?.('.bp-filter-panel') || null : null));
    closeLegacyDropdowns(except);
  }

  function eventTargetInsideSelect(event) {
    const target = event?.target;
    return !!target?.closest?.('.bp-select-control, .bp-select-control__menu--portal');
  }

  function visibleDropdownTrigger(menu) {
    if (!menu) return null;
    if (menu.id) {
      const attrId = menu.id.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const matches = [...document.querySelectorAll(`[data-bp-menu-toggle="#${attrId}"], [aria-controls="${attrId}"]`)];
      // A table row and its responsive card both carry the trigger: anchor to the one on screen.
      const explicit = matches.find((el) => el.getClientRects().length) || matches[0];
      if (explicit) return explicit;
    }
    return menu.closest('.bp-overflow, .bp-filter-dropdown, .nav-dropdown, .bp-select-control, .bp-combobox')?.querySelector('button, [role="button"], .nav-link, a, input') || menu.parentElement;
  }

  // Menus opened inside the mobile filter sheet are moved to <body> while open: the sheet clips its content
  // (overflow + rounded corners), which would cut the menu. They go back to their place when closed.
  const PORTAL_RESET_PROPERTIES = ['left', 'top', 'right', 'bottom', 'maxHeight', 'maxWidth', 'overflowY'];

  function portalMenu(menu, trigger = null) {
    if (menu._bpHome) return;
    let target = null;
    if (menu.parentElement?.closest?.('.bp-filter-panel')) {
      target = document.body;
    } else if (
      menu.closest?.('.bp-table-shell--responsive') && !menu.getClientRects().length
      && trigger?.isConnected && trigger.getClientRects().length
    ) {
      // The menu lives in a table that is hidden on small screens (shown as cards): open it inside the
      // visible card, next to the trigger, so it stays within the same click handlers.
      target = trigger.closest('.bp-overflow') || trigger.parentElement;
    }
    if (!target) return;
    const table = menu.closest('table[data-bp-responsive-cards]');
    menu._bpHome = { parent: menu.parentNode, next: menu.nextSibling, table };
    menu.classList.add('bp-menu-portal');
    target.appendChild(menu);
    discardTableMutations(table);
  }

  // Moving a menu in or out of a card-enabled table is not a data change: drop the queued mutation so the
  // cards are not rebuilt (which would destroy the card the menu was just opened in).
  function discardTableMutations(table) {
    if (table && typeof responsiveTableObservers !== 'undefined') responsiveTableObservers.get(table)?.takeRecords();
  }

  function unportalMenu(menu) {
    const home = menu._bpHome;
    if (!home) return;
    delete menu._bpHome;
    menu.classList.remove('bp-menu-portal');
    PORTAL_RESET_PROPERTIES.forEach((property) => menu.style.removeProperty(property));
    home.parent.insertBefore(menu, home.next && home.next.parentNode === home.parent ? home.next : null);
    discardTableMutations(home.table);
  }

  function unportalAllMenus() {
    document.querySelectorAll('.bp-menu-portal').forEach(unportalMenu);
  }

  function positionDropdownInViewport(menu, trigger = visibleDropdownTrigger(menu)) {
    if (!menu || !trigger || !menu.isConnected) return;
    portalMenu(menu, trigger);
    const isHidden = menu.hidden || getComputedStyle(menu).display === 'none' || getComputedStyle(menu).visibility === 'hidden';
    if (isHidden) return;
    syncFilterMenuSearchVisibility(menu);

    const viewportWidth = window.visualViewport?.width || window.innerWidth;
    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    const rootStyles = getComputedStyle(document.documentElement);
    const rootFontSize = parseFloat(rootStyles.fontSize) || 16;
    const cssGutter = Number.parseFloat(rootStyles.getPropertyValue('--bp-page-gutter'));
    const gutter = Number.isFinite(cssGutter) && cssGutter > 0 ? cssGutter : 8;
    const gap = 6;
    const menuComputedStyle = getComputedStyle(menu);
    const isFixed = menu.hasAttribute('data-bp-floating-menu') || menuComputedStyle.position === 'fixed';
    const offsetParent = isFixed ? null : (menu.offsetParent || menu.parentElement || document.body);
    const parentRect = isFixed ? { left: 0, top: 0, bottom: viewportHeight } : offsetParent.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const isFilterMenu = menu.classList.contains('bp-filter-menu');
    const maxMenuWidth = Math.min(viewportWidth - gutter * 2, isFilterMenu ? 400 : viewportWidth - gutter * 2);

    ['right', 'left', 'top', 'bottom', 'maxHeight', 'overflowY'].forEach((property) => {
      menu.style.removeProperty(property);
    });
    menu.style.removeProperty('maxWidth');

    // A menu marked data-bp-menu-match-trigger is exactly as wide as its trigger (the language selector).
    if (menu.hasAttribute('data-bp-menu-match-trigger')) {
      menu.style.width = `${Math.round(triggerRect.width)}px`;
      menu.style.minWidth = '0';
    }
    let rect = menu.getBoundingClientRect();
    const menuWidth = Math.min(rect.width || menu.offsetWidth || 260, maxMenuWidth);
    const alignStart = menu.dataset.bpMenuAlign === 'start'
      || menu.classList.contains('bp-overflow__menu--start')
      || menu.classList.contains('bp-filter-dropdown__menu')
      || menu.classList.contains('bp-filter-menu')
      || (menu.classList.contains('bp-overflow__menu--actions')
        && menu.dataset.bpMenuAlign !== 'end'
        && (triggerRect.left + (triggerRect.width / 2)) < (viewportWidth / 2));
    const idealLeft = alignStart ? triggerRect.left : triggerRect.right - menuWidth;
    const leftInViewport = Math.min(
      Math.max(gutter, idealLeft),
      Math.max(gutter, viewportWidth - menuWidth - gutter)
    );
    const below = Math.max(0, viewportHeight - triggerRect.bottom - gap - gutter);
    const above = Math.max(0, triggerRect.top - gap - gutter);
    // Under a list (the bottom toolbar) a menu opens upward whenever there is room above; elsewhere only when it does not fit below.
    const preferUp = !!trigger.closest?.('.bp-data-toolbar--bottom');
    const openUp = preferUp ? above > 0 && (above >= rect.height || above > below) : rect.height > below && above > below;
    // The list itself shows at most ten rows (CSS: --bp-menu-visible-rows); the menu only has to fit the viewport.
    const maxHeight = Math.max(96, Math.min(openUp ? above : below, viewportHeight - gutter * 2));

    Object.assign(menu.style, {
      left: `${Math.round(leftInViewport - parentRect.left)}px`,
      right: 'auto',
      top: openUp ? 'auto' : `${Math.round(triggerRect.bottom + gap - parentRect.top)}px`,
      bottom: openUp ? `${Math.round(parentRect.bottom - triggerRect.top + gap)}px` : 'auto',
      maxHeight: `${Math.round(maxHeight)}px`,
      maxWidth: `${Math.round(maxMenuWidth)}px`,
      overflowY: isFilterMenu ? 'hidden' : 'auto',
    });

    // The navigation and filter panels span the content area (the header card, respectively the toolbar card), 16px under the trigger.
    if (menu.matches('.bp-nav-grid, .bp-filter-panel')) {
      const host = menu.matches('.bp-nav-grid') ? trigger.closest('.bp-app-header__inner') : trigger.closest('.bp-data-toolbar');
      if (host) {
        const hostRect = host.getBoundingClientRect();
        const panelTop = Math.round(triggerRect.bottom + 16);
        let panelWidth = hostRect.width;
        if (menu.matches('.bp-nav-grid')) {
          // One section: its title is redundant. The panel is two columns wide (23.5rem, a phone screen minus 8px on each side), against the right edge, so a button is as wide on desktop as on mobile.
          const sections = Array.from(menu.querySelectorAll('.bp-nav-grid__section')).filter((section) => !section.hidden);
          menu.classList.toggle('bp-nav-grid--single', sections.length <= 1);
          if (viewportWidth >= 768) requestAnimationFrame(() => menu.querySelector('[data-bp-nav-search]')?.focus({ preventScroll: true }));
          if (!menu.matches('.bp-nav-grid--switcher')) {
            panelWidth = Math.min(viewportWidth - 16, 23.5 * rootFontSize);
          } else if (viewportWidth >= 768) {
            panelWidth = Math.min(hostRect.width, Math.max(340, Math.round(22 * rootFontSize)));
          }
        }
        if (menu.matches('.bp-filter-panel') && viewportWidth >= 768) {
          // Only as wide as its filters need (never wider than the toolbar), against the left edge.
          const sources = Array.from(menu.querySelectorAll('[data-bp-mobile-filter-source]'));
          const columns = Math.max(1, ...sources.map((source) => Array.from(source.children).filter((child) => !child.hidden).length));
          const gap = parseFloat(sources[0] ? getComputedStyle(sources[0]).columnGap : '8') || 8;
          const chrome = parseFloat(menuComputedStyle.paddingLeft) + parseFloat(menuComputedStyle.paddingRight) + parseFloat(menuComputedStyle.borderLeftWidth) + parseFloat(menuComputedStyle.borderRightWidth);
          panelWidth = Math.min(hostRect.width, Math.ceil(chrome + columns * 12 * rootFontSize + (columns - 1) * gap) + 1);
        }
        // The filter panel under a list opens upward, 16px above its button.
        const panelUp = preferUp && menu.matches('.bp-filter-panel');
        menu.classList.toggle('is-opening-up', panelUp);
        Object.assign(menu.style, {
          left: `${Math.round(menu.matches('.bp-nav-grid') ? Math.max(8, Math.min(hostRect.right - panelWidth, viewportWidth - 8 - panelWidth)) : hostRect.left)}px`,
          right: 'auto',
          width: `${Math.round(panelWidth)}px`,
          maxWidth: `${Math.round(panelWidth)}px`,
          top: panelUp ? 'auto' : `${panelTop}px`,
          bottom: panelUp ? `${Math.round(viewportHeight - triggerRect.top + 16)}px` : 'auto',
          maxHeight: panelUp
            ? `${Math.max(96, Math.round(triggerRect.top - 16 - gutter))}px`
            : `${Math.max(96, Math.round(viewportHeight - panelTop - gutter))}px`,
        });
      }
    }
  }

  function positionOpenDropdowns() {
    document.querySelectorAll('[data-bp-floating-menu]:not([hidden]), .bp-filter-dropdown__menu.is-open, .bp-menu-toggle-state.is-open, .bp-nav-dropdown.is-open > .bp-nav-dropdown__menu').forEach((menu) => {
      positionDropdownInViewport(menu);
    });
  }
  function menuForFilterTrigger(trigger) {
    const selector = trigger?.dataset?.bpMenuToggle || '';
    if (selector) return document.querySelector(selector);
    const controls = trigger?.getAttribute?.('aria-controls') || '';
    return controls ? document.getElementById(controls) : null;
  }

  function filterMenuItems(menu) {
    if (!menu) return [];
    const items = [
      ...menu.querySelectorAll('.bp-dropdown-list > button, .bp-dropdown-list > a, .bp-filter-dropdown__list > button, .bp-filter-dropdown__list > a, :scope > .bp-overflow__item, :scope > button, :scope > a')
    ].filter((item) => !item.closest('.bp-dropdown-search, .bp-filter-dropdown__search'));
    return [...new Set(items)];
  }

  // Regula „un filtru cu o singură opțiune nu se afișează": nu are ce să filtreze. Se aplică filtrelor din bare de unelte care au o
  // opțiune „Toate" (semnătura unui filtru): rămâne cel mult o opțiune reală, deci se ascunde, în afară de cazul în care are o valoare
  // aplicată (`is-active`, ca să poată fi golit) sau e marcat `data-bp-keep-visible`. Ascunderea o face DS-ul (`data-bp-single-option`),
  // deci tot DS-ul o scoate când apar opțiuni; ce a ascuns platforma prin `hidden` rămâne neatins.
  const FILTER_ALL_LABEL = /^\s*(toate|toți|toti|tot|all|any|oricare)\b/i;

  function filterItemIsAll(item) {
    if (item.hasAttribute('data-bp-filter-all')) return true;
    for (const attr of item.attributes) {
      if ((attr.name === 'value' || attr.name === 'data-value' || /^data-.*value$/.test(attr.name)) && (attr.value === 'all' || attr.value === '')) return true;
    }
    return FILTER_ALL_LABEL.test(item.textContent || '');
  }

  function syncSingleOptionFilter(node) {
    const dropdown = node?.closest?.('.bp-filter-dropdown');
    if (!dropdown || !dropdown.closest('.bp-data-toolbar, [data-bp-mobile-filter-source], .bp-toolbar-row, [data-bp-filter-region]')) return;
    if (dropdown.hasAttribute('data-bp-keep-visible')) return;
    const trigger = dropdown.querySelector('button[aria-controls], button[data-bp-menu-toggle]');
    const menu = menuForFilterTrigger(trigger) || dropdown.querySelector('.bp-filter-dropdown__menu');
    const items = filterMenuItems(menu);
    const ours = dropdown.hasAttribute('data-bp-single-option');
    if (dropdown.hidden && !ours) return;
    const real = items.filter((item) => !filterItemIsAll(item));
    const nothingToChoose = items.length > 0 && real.length < items.length && real.length <= 1
      && !trigger?.classList.contains('is-active') && trigger?.getAttribute('aria-expanded') !== 'true';
    if (nothingToChoose) {
      dropdown.hidden = true;
      dropdown.setAttribute('data-bp-single-option', '');
    } else if (ours) {
      dropdown.hidden = false;
      dropdown.removeAttribute('data-bp-single-option');
    }
  }

  function syncSingleOptionFilters(root = document) {
    if (root.matches?.('.bp-filter-dropdown')) syncSingleOptionFilter(root);
    root.querySelectorAll?.('.bp-filter-dropdown').forEach(syncSingleOptionFilter);
    if (!root.matches?.('.bp-filter-dropdown')) syncSingleOptionFilter(root);
  }

  // More options than this and the menu gets a search box; up to ten rows show at once (scrollbar beyond that).
  const FILTER_MENU_SEARCH_MIN = 20;

  function ensureFilterMenuSearch(menu) {
    if (!menu) return;
    // Filter menus are lookup lists, not action menus: they keep their search even though the legacy markup also tags them as --actions.
    if ((menu.matches?.('.bp-overflow__menu--actions') && !menu.matches('.bp-filter-dropdown__menu')) || menu.dataset.bpNoSearch === '1') {
      menu.querySelector('.bp-dropdown-search, .bp-filter-dropdown__search')?.remove();
      menu.dataset.bpFilterSearchEnhanced = '0';
      return;
    }
    if (menu.dataset.bpFilterSearchEnhanced === '1' && menu.querySelector('.bp-dropdown-search, .bp-filter-dropdown__search')) return;
    const existingSearch = menu.querySelector('.bp-dropdown-search input, .bp-filter-dropdown__search input');
    const items = filterMenuItems(menu);
    if (existingSearch || items.length <= FILTER_MENU_SEARCH_MIN) {
      menu.dataset.bpFilterSearchEnhanced = existingSearch ? '1' : '0';
      return;
    }

    const searchWrap = document.createElement('div');
    searchWrap.className = 'bp-dropdown-search';
    const searchInput = document.createElement('input');
    searchInput.className = 'bp-input';
    searchInput.type = 'search';
    searchInput.dataset.bpFilterMenuSearch = '';
    searchInput.placeholder = 'Caută...';
    searchInput.autocomplete = 'off';
    searchWrap.appendChild(searchInput);
    menu.prepend(searchWrap);
    menu.dataset.bpFilterSearchEnhanced = '1';
  }

  function syncFilterMenuSearchVisibility(menu) {
    if (!menu?.classList?.contains('bp-filter-menu')) return;
    const searchWrap = menu.querySelector('.bp-dropdown-search, .bp-filter-dropdown__search');
    const scrollArea = menu.querySelector('.bp-dropdown-list, .bp-filter-dropdown__list') || menu;
    if (!searchWrap || !scrollArea) {
      // No search box (short list): the list can still scroll, and the scroll class keeps the gap next to the scrollbar.
      menu.classList.remove('bp-filter-menu--search-visible');
      menu.classList.toggle('bp-filter-menu--scrollable', !!scrollArea && scrollArea.scrollHeight > scrollArea.clientHeight);
      return;
    }

    // By count: a long list (more than FILTER_MENU_SEARCH_MIN options) is slow to scan by scrolling.
    menu.classList.remove('bp-filter-menu--search-visible', 'bp-filter-menu--scrollable');
    const visibleHeight = scrollArea.clientHeight;
    const needsScroll = scrollArea.scrollHeight > visibleHeight;
    // Once the user typed a query the list shrinks by design; the box must stay so the query can be edited or cleared.
    const typed = !!searchWrap.querySelector('input')?.value;
    const needsSearch = typed || filterMenuItems(menu).length > FILTER_MENU_SEARCH_MIN;
    menu.classList.toggle('bp-filter-menu--search-visible', needsSearch);
    menu.classList.toggle('bp-filter-menu--scrollable', needsScroll);
  }

  function enhanceFilterMenu(menu) {
    if (!menu?.matches?.('.bp-filter-dropdown__menu, [data-bp-floating-menu], .bp-overflow__menu')) return;
    // Long grouped menus (compact) are plain action menus: no filter search, and no 416px cap.
    if (menu.matches('.bp-overflow__menu--compact, .bp-filter-panel, .bp-nav-grid')) return;
    menu.classList.add('bp-filter-menu');
    ensureFilterMenuSearch(menu);
    syncFilterMenuSearchVisibility(menu);
  }

  function enhanceFilterDropdowns(root = document) {
    const candidates = [];
    if (root.matches?.('.bp-data-toolbar button, [data-bp-mobile-filter-source] button, .bp-toolbar-row button, [data-bp-filter-region] button')) {
      candidates.push(root);
    }
    root.querySelectorAll?.('.bp-data-toolbar button, [data-bp-mobile-filter-source] button, .bp-toolbar-row button, [data-bp-filter-region] button').forEach((button) => candidates.push(button));

    candidates.forEach((trigger) => {
      if (trigger.matches('.bp-mobile-filter-trigger, .bp-icon-button, [data-bp-dialog-open], [data-bp-theme-toggle]')) return;
      const menu = menuForFilterTrigger(trigger);
      if (!menu) {
        if (trigger.hasAttribute('aria-pressed')) {
          trigger.classList.add('bp-button', 'bp-button--sm', 'bp-filter-trigger');
        }
        return;
      }
      trigger.classList.add('bp-button', 'bp-button--sm', 'bp-filter-trigger');
      enhanceFilterMenu(menu);
    });

    syncSingleOptionFilters(root);

    const menu = root.matches?.('.bp-filter-menu, .bp-filter-dropdown__menu, [data-bp-floating-menu], .bp-overflow__menu') ? root : root.closest?.('.bp-filter-menu');
    if (menu?.classList?.contains('bp-filter-menu')) {
      delete menu.dataset.bpFilterSearchEnhanced;
      ensureFilterMenuSearch(menu);
      syncFilterMenuSearchVisibility(menu);
    }
  }

  // Optiunile din datalist: { value, label }. `label` (atributul label al <option>) e un text auxiliar de cautare, de ex. CUI-ul unui partener.
  function comboboxItems(input) {
    const listId = input?.dataset.bpComboboxList || '';
    const list = listId ? document.getElementById(listId) : null;
    if (!list) return [];
    const seen = new Set();
    return [...list.options]
      .map((option) => ({ value: String(option.value || option.textContent || '').trim(), label: String(option.label && option.label !== option.value ? option.label : '').trim() }))
      .filter((item) => item.value && !seen.has(item.value) && seen.add(item.value));
  }

  function renderCombobox(input) {
    const control = input?.closest('.bp-combobox');
    const menu = control?.querySelector('.bp-combobox__menu');
    if (!menu) return;
    const raw = String(input.value || '').trim();
    const query = raw.toLocaleLowerCase();
    const digits = raw.replace(/\D/g, '');
    const items = comboboxItems(input).filter((item) => !query
      || item.value.toLocaleLowerCase().includes(query)
      || item.label.toLocaleLowerCase().includes(query)
      || (digits.length >= 3 && item.label.replace(/\D/g, '').includes(digits)));
    const nodes = items.map((item) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'bp-combobox__option';
      option.dataset.value = item.value;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(item.value === input.value));
      option.textContent = item.label ? `${item.value} \u00b7 ${item.label}` : item.value;
      return option;
    });
    if (!nodes.length) {
      nodes.push(textElement('span', 'bp-combobox__empty', 'Nu există opțiuni. Poți introduce o valoare nouă.'));
    }
    // data-bp-combobox-create="Text": optiune de adaugare; la click se emite `bp-combobox-create` pe camp, cu valoarea scrisa.
    const createLabel = input.dataset.bpComboboxCreate;
    if (createLabel) {
      const create = document.createElement('button');
      create.type = 'button';
      create.className = 'bp-combobox__option';
      create.dataset.action = 'create';
      create.setAttribute('role', 'option');
      create.textContent = createLabel;
      nodes.push(create);
    }
    menu.replaceChildren(...nodes);
  }

  function enhanceCombobox(input) {
    if (!input?.matches?.('input.bp-input[list]') || input.parentElement?.classList.contains('bp-combobox')) {
      return;
    }
    const listId = input.getAttribute('list');
    if (!listId) return;
    input.dataset.bpComboboxList = listId;
    input.removeAttribute('list');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');

    const wrapper = document.createElement('span');
    wrapper.className = 'bp-combobox';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'bp-icon-button bp-combobox__toggle';
    toggle.setAttribute('aria-label', 'Afișează opțiunile');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.appendChild(bpIcon('bp-icon--list'));
    wrapper.appendChild(toggle);

    const menu = document.createElement('div');
    menu.className = 'bp-combobox__menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    wrapper.appendChild(menu);

    const open = () => {
      closeAllDropdowns(wrapper);
      renderCombobox(input);
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      input.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => positionDropdownInViewport(menu, toggle));
    };
    const close = () => {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      input.setAttribute('aria-expanded', 'false');
    };

    toggle.addEventListener('click', () => {
      if (menu.hidden) open();
      else close();
      input.focus();
    });
    input.addEventListener('focus', open);
    input.addEventListener('input', open);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        open();
        menu.querySelector('.bp-combobox__option')?.focus();
      } else if (event.key === 'Escape') {
        close();
      }
    });
    menu.addEventListener('click', (event) => {
      const option = event.target.closest('.bp-combobox__option');
      if (!option) return;
      if (option.dataset.action === 'create') {
        close();
        input.dispatchEvent(new CustomEvent('bp-combobox-create', { bubbles: true, detail: { query: String(input.value || '').trim() } }));
        return;
      }
      input.value = option.dataset.value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      close();
      input.focus();
    });
    menu.addEventListener('keydown', (event) => {
      const options = [...menu.querySelectorAll('.bp-combobox__option')];
      const index = options.indexOf(document.activeElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        options[(index + 1) % options.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        options[(index - 1 + options.length) % options.length]?.focus();
      } else if (event.key === 'Escape') {
        close();
        input.focus();
      }
    });
  }

  function syncSelectControl(select) {
    const control = select?.closest('.bp-select-control');
    if (!control) return;
    const menu = selectMenuFor(control);
    const sourceOptions = [...select.options];
    const renderedOptions = [...(menu?.querySelectorAll('.bp-select-control__option') || [])];
    const optionsChanged = sourceOptions.length !== renderedOptions.length
      || sourceOptions.some((option, index) => (
        renderedOptions[index]?.dataset.value !== option.value
        || renderedOptions[index]?.textContent !== option.textContent
        || renderedOptions[index]?.disabled !== option.disabled
    ));
    if (menu && optionsChanged) {
      menu.replaceChildren();
      sourceOptions.forEach((sourceOption) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'bp-select-control__option';
        option.dataset.value = sourceOption.value;
        option.setAttribute('role', 'option');
        option.disabled = sourceOption.disabled;
        option.textContent = sourceOption.textContent;
        menu.appendChild(option);
      });
    }
    const selectedOption = select.options[select.selectedIndex];
    const trigger = control.querySelector('.bp-select-control__trigger');
    if (trigger) {
      trigger.querySelector('.bp-select-control__value').textContent = selectedOption?.textContent || '';
      trigger.disabled = select.disabled;
    }
    const sizer = control.querySelector('.bp-select-control__sizer');
    if (sizer) {
      sizer.textContent = sourceOptions.reduce((longest, option) => (
        option.textContent.length > longest.length ? option.textContent : longest
      ), '');
    }
    control.querySelectorAll('.bp-select-control__option').forEach((option) => {
      option.setAttribute('aria-selected', String(option.dataset.value === String(select.value)));
    });
  }

  function enhanceSelect(select) {
    if (!select?.classList?.contains('bp-select') || select.parentElement?.classList.contains('bp-select-control')) {
      return;
    }
    const wrapper = document.createElement('span');
    wrapper.className = 'bp-select-control';
    if (select.classList.contains('bp-data-toolbar__control')) {
      wrapper.classList.add('bp-data-toolbar__control');
    }
    if (select.classList.contains('bp-select--content')) {
      wrapper.classList.add('bp-select-control--content');
    }
    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);
    select.classList.add('bp-sr-only');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'bp-select-control__trigger';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.appendChild(textElement('span', 'bp-select-control__value'));
    wrapper.appendChild(trigger);

    if (select.classList.contains('bp-select--content')) {
      const sizer = document.createElement('span');
      sizer.className = 'bp-select-control__sizer';
      sizer.setAttribute('aria-hidden', 'true');
      wrapper.appendChild(sizer);
    }

    const menu = document.createElement('div');
    menu.className = 'bp-select-control__menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    wrapper.appendChild(menu);
    wrapper._bpSelectMenu = menu;

    trigger.addEventListener('click', () => {
      syncSelectControl(select);
      const shouldOpen = menu.hidden;
      closeSelectControls(shouldOpen ? wrapper : null);
      if (shouldOpen) openSelectControl(wrapper);
      else closeSelectControl(wrapper);
    });

    trigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        trigger.click();
      }
    });

    menu.addEventListener('click', (event) => {
      const option = event.target.closest('.bp-select-control__option');
      if (!option || option.disabled) return;
      select.value = option.dataset.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      syncSelectControl(select);
      closeSelectControls();
      trigger.focus();
    });

    menu.addEventListener('keydown', (event) => {
      const options = [...menu.querySelectorAll('.bp-select-control__option:not(:disabled)')];
      const currentIndex = options.indexOf(document.activeElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        options[(currentIndex + 1) % options.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        options[(currentIndex - 1 + options.length) % options.length]?.focus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeSelectControls();
        trigger.focus();
      }
    });

    select.addEventListener('change', () => syncSelectControl(select));
    syncSelectControl(select);
  }

  // A click on a field's label reaches the visually hidden native select, and the browser then opens its own list beside ours.
  // The focus goes to our trigger instead; buttons, links and fields that sit inside the label keep their own click.
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const label = target?.closest('label');
    const select = label?.control;
    const trigger = select?.matches('select.bp-select') ? select.closest('.bp-select-control')?.querySelector('.bp-select-control__trigger') : null;
    if (!trigger || target.closest('button, a[href], input, textarea, select')) return;
    event.preventDefault();
    // An element of the label that takes the focus itself (an info tip) keeps it.
    const focusable = target.closest('[tabindex]');
    if (!focusable || !label.contains(focusable)) trigger.focus();
  }, true);

  function enhanceSelects(root = document) {
    if (root.matches?.('select.bp-select')) {
      enhanceSelect(root);
    }
    root.querySelectorAll?.('select.bp-select').forEach(enhanceSelect);
  }

  function enhanceComboboxes(root = document) {
    if (root.matches?.('input.bp-input[list]')) {
      enhanceCombobox(root);
    }
    root.querySelectorAll?.('input.bp-input[list]').forEach(enhanceCombobox);
  }
  function enhanceMobileNav(nav) {
    if (!nav?.classList?.contains('bp-mobile-nav')) return;
    let track = nav.querySelector(':scope > .bp-mobile-nav__track');
    if (!track) {
      const items = [...nav.children].filter((child) => child.classList.contains('bp-mobile-nav__item'));
      if (!items.length) return;

      track = document.createElement('div');
      track.className = 'bp-mobile-nav__track';
      items.forEach((item) => track.appendChild(item));

      nav.replaceChildren(track);
      nav.classList.add('bp-mobile-nav--enhanced');
    }

    const visibleItems = [...track.querySelectorAll('.bp-mobile-nav__item')]
      .filter((item) => !item.hidden && item.getAttribute('aria-hidden') !== 'true' && getComputedStyle(item).display !== 'none');
    const itemCount = visibleItems.length;
    const visibleCount = Math.max(1, Math.min(5, itemCount));
    const isFiveItemNav = nav.classList.contains('bp-mobile-nav--5');
    const reservedCount = isFiveItemNav ? 5 : visibleCount;
    const isFullWidth = isFiveItemNav || itemCount > 5;
    const itemWidthRem = 4.25;
    const gapTerms = Array.from({ length: Math.max(0, reservedCount - 1) }, () => 'var(--bp-mobile-nav-gap)').join(' + ');
    const trackWidth = isFullWidth ? '100%' : `calc(${(reservedCount * itemWidthRem).toFixed(2)}rem${gapTerms ? ` + ${gapTerms}` : ''})`;
    nav.style.setProperty('--bp-mobile-nav-visible', String(visibleCount));
    nav.style.setProperty('--bp-mobile-nav-track-width', trackWidth);
    nav.style.setProperty('--bp-mobile-nav-shell-width', isFullWidth ? '100%' : `calc(${trackWidth.replace(/^calc\((.*)\)$/, '$1')} + (var(--bp-space-1) * 2))`);
    nav.classList.toggle('bp-mobile-nav--scrollable', itemCount > 5);
    requestAnimationFrame(() => {
      visibleItems.find((item) => item.getAttribute('aria-current') === 'page')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    });
  }

  function enhanceMobileNavs(root = document) {
    const closestNav = root.closest?.('.bp-mobile-nav');
    if (closestNav) enhanceMobileNav(closestNav);
    if (root.matches?.('.bp-mobile-nav')) enhanceMobileNav(root);
    root.querySelectorAll?.('.bp-mobile-nav').forEach(enhanceMobileNav);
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

  function pruneEmptyRecordCardFields(root = document) {
    const lists = [];
    if (root.matches?.('.bp-record-card__details, .bp-data-card__meta')) lists.push(root);
    root.querySelectorAll?.('.bp-record-card__details, .bp-data-card__meta').forEach((list) => lists.push(list));
    lists.forEach((list) => {
      [...list.querySelectorAll(':scope > dt')].forEach((label) => {
        const value = label.nextElementSibling;
        if (!value?.matches('dd') || !isEmptyCardValue(value)) return;
        label.remove();
        value.remove();
      });
      if (!list.querySelector(':scope > dt')) list.remove();
    });
  }

  function cloneTableCardCell(cell, cellIndex) {
    const wrapper = document.createElement('span');
    wrapper.className = 'bp-table-card-value';
    wrapper.dataset.bpProxyCell = String(cellIndex);
    [...cell.childNodes].forEach((node) => wrapper.appendChild(node.cloneNode(true)));
    wrapper.querySelectorAll('.bp-select-control').forEach((control) => {
      const select = control.querySelector(':scope > select');
      if (!select) return;
      select.classList.remove('bp-sr-only');
      control.replaceWith(select);
    });
    wrapper.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    wrapper.querySelectorAll('[for]').forEach((node) => node.removeAttribute('for'));
    wrapper.querySelectorAll(tableCardInteractiveSelector).forEach((node, index) => {
      node.dataset.bpProxyInteractive = String(index);
    });
    return wrapper;
  }

  function normalizeRecordCardField(label) {
    const normalized = String(label || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ');
    if (['phone', 'telefon', 'tel'].includes(normalized)) return 'phone';
    if (['email', 'e-mail', 'mail'].includes(normalized)) return 'email';
    if (['website', 'site', 'web'].includes(normalized)) return 'website';
    return normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function renderResponsiveTableCards(table) {
    const shell = table?.closest('.bp-table-shell');
    if (!shell) return;
    let cards = shell.nextElementSibling;
    if (!cards?.matches?.(`[data-bp-cards-for="${table.id}"]`)) {
      cards = document.createElement('div');
      cards.className = 'bp-data-cards bp-data-cards--grid';
      cards.dataset.bpCardsFor = table.id;
      shell.after(cards);
    }

    const headers = [...table.querySelectorAll('thead th')];
    const rows = [...table.querySelectorAll('tbody tr')];
    if (!rows.length || (rows.length === 1 && rows[0].cells.length === 1 && rows[0].cells[0].hasAttribute('colspan'))) {
      const message = rows[0]?.textContent?.trim() || 'Nu există înregistrări.';
      const empty = document.createElement('div');
      empty.className = 'bp-empty bp-empty--compact';
      empty.appendChild(textElement('span', '', message));
      cards.replaceChildren(empty);
      return;
    }

    const titleIndex = Math.max(0, Number(table.dataset.bpCardsTitleColumn || 0));
    const subtitleIndex = table.dataset.bpCardsSubtitleColumn === undefined ? -1 : Number(table.dataset.bpCardsSubtitleColumn);
    const headerField = normalizeRecordCardField(table.dataset.bpCardsHeaderField || '');
    const configuredHeaderIndex = Number(table.dataset.bpCardsHeaderColumn ?? -1);
    const headerIndex = headerField
      ? headers.findIndex((header) => normalizeRecordCardField(header.textContent || '') === headerField)
      : configuredHeaderIndex;
    const chipIndexes = String(table.dataset.bpCardsChipColumns || '').split(',')
      .map((value) => value.trim()).filter(Boolean).map(Number).filter((value) => Number.isInteger(value) && value >= 0);
    let actionIndex = Number(table.dataset.bpCardsActionColumn ?? -1);
    if (actionIndex < 0) {
      actionIndex = headers.findIndex((header) => /acțiuni|actiuni/i.test(header.textContent || ''));
    }

    cards.replaceChildren(...rows.map((row, rowIndex) => {
      const cells = [...row.cells];
      const article = document.createElement('article');
      article.className = 'bp-record-card';
      article.dataset.bpTableRow = String(rowIndex);

      const header = document.createElement('header');
      header.className = 'bp-record-card__header';
      const titleGroup = document.createElement('div');
      titleGroup.className = 'bp-record-card__title-group';
      const title = document.createElement('span');
      title.className = 'bp-record-card__title';
      if (cells[titleIndex]) title.appendChild(cloneTableCardCell(cells[titleIndex], titleIndex));
      titleGroup.appendChild(title);
      if (subtitleIndex >= 0 && cells[subtitleIndex]) {
        const subtitle = document.createElement('span');
        subtitle.className = 'bp-record-card__subtitle';
        subtitle.appendChild(cloneTableCardCell(cells[subtitleIndex], subtitleIndex));
        titleGroup.appendChild(subtitle);
      }
      header.appendChild(titleGroup);
      if (headerIndex >= 0 && cells[headerIndex] && !isEmptyCardValue(cells[headerIndex])) {
        const headerMeta = document.createElement('div');
        headerMeta.className = 'bp-record-card__header-meta';
        if (headerField) headerMeta.dataset.bpCardField = headerField;
        headerMeta.appendChild(cloneTableCardCell(cells[headerIndex], headerIndex));
        header.appendChild(headerMeta);
      }
      article.appendChild(header);

      const details = document.createElement('dl');
      details.className = 'bp-record-card__details';
      cells.forEach((cell, cellIndex) => {
        if (cellIndex === titleIndex || cellIndex === subtitleIndex || cellIndex === headerIndex || cellIndex === actionIndex || chipIndexes.includes(cellIndex)) return;
        const label = String(headers[cellIndex]?.textContent || '').trim();
        if (!label) return;
        const fieldKey = normalizeRecordCardField(label);
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        if (fieldKey) {
          dt.dataset.bpCardField = fieldKey;
          dd.dataset.bpCardField = fieldKey;
        }
        dd.appendChild(cloneTableCardCell(cell, cellIndex));
        if (isEmptyCardValue(dd)) return;
        details.append(dt, dd);
      });
      if (details.children.length) article.appendChild(details);

      // Short badge columns share one row of equal slots under a titled separator; an empty value keeps its slot with a dash.
      const chipCells = chipIndexes.filter((index) => cells[index]);
      if (chipCells.length) {
        const section = document.createElement('section');
        section.className = 'bp-record-card__chips-section';
        const chipsTitle = String(table.dataset.bpCardsChipsTitle || '').trim();
        if (chipsTitle) section.appendChild(textElement('p', 'bp-record-card__chips-title', chipsTitle));
        const chips = document.createElement('div');
        chips.className = 'bp-record-card__chips';
        chipCells.forEach((index) => {
          const chip = document.createElement('span');
          chip.className = 'bp-record-card__chip';
          const label = String(headers[index]?.textContent || '').trim();
          const fieldKey = normalizeRecordCardField(label);
          if (fieldKey) chip.dataset.bpCardField = fieldKey;
          const value = document.createElement('span');
          value.className = 'bp-record-card__chip-value';
          if (isEmptyCardValue(cells[index])) {
            chip.classList.add('is-empty');
            value.textContent = '—';
          } else {
            value.appendChild(cloneTableCardCell(cells[index], index));
          }
          chip.appendChild(value);
          if (label) chip.appendChild(textElement('span', 'bp-record-card__chip-label', label));
          chips.appendChild(chip);
        });
        section.appendChild(chips);
        article.appendChild(section);
      }

      if (actionIndex >= 0 && (cells[actionIndex]?.textContent?.trim() || cells[actionIndex]?.querySelector(tableCardInteractiveSelector))) {
        const footer = document.createElement('footer');
        footer.className = 'bp-record-card__footer';
        footer.appendChild(cloneTableCardCell(cells[actionIndex], actionIndex));
        article.appendChild(footer);
      }
      return article;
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

  mobileCardsMedia?.addEventListener?.('change', (event) => {
    if (!event.matches) return;
    document.querySelectorAll('table[data-bp-responsive-cards][data-bp-cards-dirty="1"]').forEach((table) => {
      delete table.dataset.bpCardsDirty;
      renderResponsiveTableCards(table);
    });
  });

  function enhanceResponsiveTable(table) {
    if (!table?.matches?.('table[data-bp-responsive-cards]')) return;
    let shell = table.closest('.bp-table-shell');
    if (!shell && table.parentElement) {
      shell = table.parentElement;
      shell.classList.add('bp-table-shell');
    }
    if (!shell) return;
    if (!table.id) table.id = `bp-table-${Math.random().toString(36).slice(2)}`;
    table.dataset.bpCardsEnhanced = 'true';
    shell.classList.add('bp-table-shell--responsive');
    if (!mobileCardsMedia || mobileCardsMedia.matches) {
      delete table.dataset.bpCardsDirty;
      renderResponsiveTableCards(table);
    } else {
      table.dataset.bpCardsDirty = '1';
    }
    if (!responsiveTableObservers.has(table)) {
      const observer = new MutationObserver(() => scheduleResponsiveTableCards(table));
      // Observe the table rather than its initial tbody. Applications may replace the
      // entire tbody while changing views, filters or pagination.
      observer.observe(table, { childList: true, subtree: true, characterData: true });
      responsiveTableObservers.set(table, observer);
    }
  }

  function enhanceResponsiveTables(root = document) {
    if (root.matches?.('table[data-bp-responsive-cards]')) enhanceResponsiveTable(root);
    root.querySelectorAll?.('table[data-bp-responsive-cards]').forEach(enhanceResponsiveTable);
  }

  enhanceSelects();
  enhanceComboboxes();
  enhanceMobileNavs();
  enhanceResponsiveTables();
  enhanceFilterDropdowns();
  pruneEmptyRecordCardFields();
  syncThemeToggles();

  // Procesare în batch (rAF) a mutațiilor DOM pentru a evita scanări repetate la inserări în buclă.
  const pendingAddedNodes = new Set();
  const pendingDetails = new Set();
  let domMutationFrame = 0;

  function flushDomMutations() {
    domMutationFrame = 0;
    pendingDetails.forEach((details) => {
      if (details.isConnected) pruneEmptyRecordCardFields(details);
    });
    pendingDetails.clear();
    pendingAddedNodes.forEach((node) => {
      if (!node.isConnected) return;
      enhanceSelects(node);
      enhanceComboboxes(node);
      enhanceMobileNavs(node);
      enhanceResponsiveTables(node);
      enhanceFilterDropdowns(node);
      enhanceFilterPanels(node);
      enhanceInputActions(node);
      initOtpInputs(node);
      pruneEmptyRecordCardFields(node);
      syncThemeLogos(node);
    });
    pendingAddedNodes.clear();
  }

  new MutationObserver((mutations) => {
    let hasWork = false;
    for (const mutation of mutations) {
      const mutationElement = mutation.target.nodeType === Node.ELEMENT_NODE
        ? mutation.target
        : mutation.target.parentElement;
      const changedDropdown = mutation.type === 'childList' ? mutationElement?.closest?.('.bp-filter-dropdown') : null;
      if (changedDropdown) {
        pendingAddedNodes.add(changedDropdown);
        hasWork = true;
      }
      const changedDetails = mutationElement?.closest?.('.bp-record-card__details, .bp-data-card__meta');
      if (changedDetails) {
        pendingDetails.add(changedDetails);
        hasWork = true;
      }
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          pendingAddedNodes.add(node);
          hasWork = true;
        }
      }
    }
    if (hasWork && !domMutationFrame) {
      domMutationFrame = requestAnimationFrame(flushDomMutations);
    }
  }).observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });

  let dropdownPositionFrame = 0;
  const scheduleOpenDropdownSync = (menu) => {
    cancelAnimationFrame(dropdownPositionFrame);
    dropdownPositionFrame = requestAnimationFrame(() => {
      if (menu) closeAllDropdowns(menu);
      positionOpenDropdowns();
    });
  };

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target;
      if (!(target instanceof Element)) continue;
      if (target._bpHome && (target.hidden || !target.classList.contains('is-open'))) {
        unportalMenu(target);
        continue;
      }
      const openedMenu = target.matches('[data-bp-floating-menu]:not([hidden]), .bp-filter-dropdown__menu.is-open, .bp-menu-toggle-state.is-open')
        ? target
        : target.matches('.bp-nav-dropdown.is-open')
          ? target.querySelector('.nav-dropdown-menu')
          : null;
      if (openedMenu) scheduleOpenDropdownSync(openedMenu);
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  function openDialog(dialog, trigger = document.activeElement) {
    if (!dialog) return;
    activeDialog = dialog;
    activeTrigger = trigger;
    dialog.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      dialog.querySelector('[autofocus], input, select, textarea, button, a[href]')?.focus();
    });
  }

  function closeDialog(dialog = activeDialog) {
    if (!dialog) return;
    closeSelectControls();
    dialog._bpBeforeClose?.();
    dialog.hidden = true;
    document.body.style.overflow = '';
    activeDialog = null;
    activeTrigger?.focus?.();
    activeTrigger = null;
  }

  // Confirmare în stilul DS, în locul lui window.confirm: BPDesignSystem.confirm({ message, title?, confirmLabel, cancelLabel, danger }) -> Promise<boolean>.
  // Fără titlu: doar mesajul și cele două butoane (fără antet și fără butonul de închidere).
  function confirmDialog({ title = '', message = '', confirmLabel = 'Confirmă', cancelLabel = 'Anulează', danger = false } = {}) {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'bp-modal-backdrop';
      backdrop.hidden = true;
      const dialog = document.createElement('section');
      dialog.className = 'bp-modal bp-modal--compact';
      dialog.setAttribute('role', 'alertdialog');
      dialog.setAttribute('aria-modal', 'true');
      if (title) dialog.setAttribute('aria-labelledby', 'bpConfirmTitle');
      dialog.setAttribute('aria-describedby', 'bpConfirmMessage');
      const make = (tag, className, attrs = {}) => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
        return el;
      };
      if (title) {
        const header = make('header', 'bp-modal__header');
        const titleWrap = make('div');
        const heading = make('h2', 'bp-heading-2', { id: 'bpConfirmTitle' });
        heading.textContent = title;
        titleWrap.appendChild(heading);
        const closeButton = make('button', 'bp-icon-button', { type: 'button', 'data-bp-dialog-close': '', 'aria-label': 'Închide' });
        closeButton.appendChild(make('i', 'bp-icon bp-icon--x', { 'aria-hidden': 'true' }));
        header.append(titleWrap, closeButton);
        dialog.appendChild(header);
      }
      const body = make('div', 'bp-modal__body');
      const text = make('p', '', { id: 'bpConfirmMessage' });
      text.textContent = message;
      body.appendChild(text);
      const footer = make('footer', 'bp-modal__footer');
      const cancelButton = make('button', 'bp-button', { type: 'button' });
      cancelButton.textContent = cancelLabel;
      const okButton = make('button', 'bp-button', { type: 'button' });
      okButton.textContent = confirmLabel;
      footer.append(cancelButton, okButton);
      dialog.append(body, footer);
      if (danger) okButton.classList.add('bp-button--danger');
      backdrop.appendChild(dialog);
      document.body.appendChild(backdrop);
      let settled = false;
      const finish = (value) => { if (!settled) { settled = true; resolve(value); } };
      // Orice închidere (Anulează, X, Escape) rezolvă cu false; „Confirmă" rezolvă înainte să închidă.
      backdrop._bpBeforeClose = () => { finish(false); setTimeout(() => backdrop.remove(), 0); };
      cancelButton.addEventListener('click', () => closeDialog(backdrop));
      okButton.addEventListener('click', () => { finish(true); closeDialog(backdrop); });
      openDialog(backdrop);
      requestAnimationFrame(() => okButton.focus());
    });
  }

  // Filter panel: the "Filtre" button opens a dropdown (the same floating menu as the navigation) that holds the
  // toolbar's filters. The filters keep their ids, so the application code keeps working unchanged.
  let filterPanelSeq = 0;
  function enhanceFilterPanels(root = document) {
    const triggers = [
      ...(root.matches?.('[data-bp-mobile-filter-open]') ? [root] : []),
      ...(root.querySelectorAll?.('[data-bp-mobile-filter-open]') || []),
    ];
    triggers.forEach((trigger) => {
      const sources = String(trigger.dataset.bpMobileFilterOpen || '').split(',')
        .map((selector) => selector.trim()).filter(Boolean)
        .map((selector) => document.querySelector(selector)).filter(Boolean);
      if (!sources.length) return;
      const wrap = document.createElement('div');
      wrap.className = 'bp-overflow';
      wrap.setAttribute('data-bp-floating-root', '');
      const menu = document.createElement('div');
      menu.className = 'bp-overflow__menu bp-overflow__menu--start bp-filter-panel';
      menu.id = `bp-filter-panel-${++filterPanelSeq}`;
      menu.setAttribute('data-bp-floating-menu', '');
      menu.setAttribute('aria-label', trigger.dataset.bpMobileFilterTitle || 'Filtre');
      menu.hidden = true;
      // In a toolbar the "Filtre" button is always the first control, whatever its place in the markup.
      const host = trigger.parentElement;
      if (host?.closest?.('.bp-data-toolbar')) host.prepend(wrap);
      else trigger.before(wrap);
      wrap.append(trigger, menu);
      menu.append(...sources);
      // The "Filtre" button looks like a selected filter while at least one filter inside the panel is active.
      const syncActive = () => trigger.classList.toggle('is-active', sources.some((source) => source.querySelector('.bp-filter-trigger.is-active, .bp-filter-trigger[aria-pressed="true"]')));
      syncActive();
      sources.forEach((source) => new MutationObserver(syncActive).observe(source, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] }));
      trigger.removeAttribute('data-bp-mobile-filter-open');
      trigger.dataset.bpMenuToggle = `#${menu.id}`;
      trigger.setAttribute('aria-controls', menu.id);
      trigger.setAttribute('aria-haspopup', 'true');
      trigger.setAttribute('aria-expanded', 'false');
    });
  }

  function closeFloatingMenus(except = null) {
    document.querySelectorAll('[data-bp-floating-menu]').forEach((menu) => {
      if (menu === except) return;
      menu.hidden = true;
      document.querySelectorAll(`[data-bp-menu-toggle="#${menu.id}"]`).forEach((toggle) => {
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Handle menu triggers before application-level click handlers can stop
  // propagation. This keeps the shared overflow component reliable in legacy
  // applications that still own document or toolbar click listeners.
  document.addEventListener('click', (event) => {
    const legacyToggle = event.target.closest('[aria-controls], .nav-dropdown > [data-menu]');
    if (legacyToggle && !legacyToggle.closest('[data-bp-menu-toggle]')) {
      const menuId = legacyToggle.getAttribute('aria-controls') || '';
      const menu = menuId ? document.getElementById(menuId) : legacyToggle.closest('.nav-dropdown')?.querySelector('.nav-dropdown-menu');
      if (menu?.matches?.('.bp-filter-dropdown__menu, .bp-menu-toggle-state, .nav-dropdown-menu')) {
        closeAllDropdowns(menu);
        requestAnimationFrame(positionOpenDropdowns);
        setTimeout(positionOpenDropdowns, 0);
      }
    }

    const floatingToggle = event.target.closest('[data-bp-menu-toggle]');
    if (!floatingToggle) return;
    const selector = floatingToggle.dataset.bpMenuToggle;
    const menu = selector ? document.querySelector(selector) : null;
    if (!menu) return;
    event.preventDefault();
    event.stopPropagation();
    const willOpen = menu.hidden;
    closeAllDropdowns(willOpen ? menu : null);
    menu.hidden = !willOpen;
    menu.classList.toggle('is-open', willOpen);
    floatingToggle.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      requestAnimationFrame(() => {
        enhanceFilterMenu(menu);
        syncFilterMenuSearchVisibility(menu);
        positionDropdownInViewport(menu, floatingToggle);
        const autofocus = menu.querySelector('[data-bp-menu-autofocus]');
        if (!autofocus?.closest('.bp-dropdown-search, .bp-filter-dropdown__search') || menu.classList.contains('bp-filter-menu--search-visible')) {
          autofocus?.focus({ preventScroll: true });
          autofocus?.select?.();
        }
      });
    }
  }, true);

  document.addEventListener('click', (event) => {
    const tableCardTarget = event.target.closest('.bp-menu-portal') ? null : event.target.closest('[data-bp-cards-for] [data-bp-proxy-cell]');
    if (tableCardTarget) {
      const cards = tableCardTarget.closest('[data-bp-cards-for]');
      const table = document.getElementById(cards?.dataset.bpCardsFor || '');
      const rowIndex = Number(tableCardTarget.closest('[data-bp-table-row]')?.dataset.bpTableRow || -1);
      const cellIndex = Number(tableCardTarget.dataset.bpProxyCell || -1);
      const originalCell = table?.tBodies?.[0]?.rows?.[rowIndex]?.cells?.[cellIndex];
      const interactive = event.target.closest('[data-bp-proxy-interactive]');
      if (originalCell) {
        if (interactive?.matches('input, select, textarea')) return;
        event.preventDefault();
        event.stopPropagation();
        if (interactive) {
          originalCell.querySelectorAll(tableCardInteractiveSelector)[Number(interactive.dataset.bpProxyInteractive || 0)]?.click();
        } else {
          originalCell.click();
        }
      }
      return;
    }

    const themeToggle = event.target.closest('[data-bp-theme-toggle]');
    if (themeToggle) {
      setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
      return;
    }

    const passwordToggle = event.target.closest('[data-bp-password-toggle]');
    if (passwordToggle) {
      const input = document.querySelector(passwordToggle.dataset.bpPasswordToggle);
      if (input) {
        const showPassword = input.type === 'password';
        input.type = showPassword ? 'text' : 'password';
        passwordToggle.setAttribute('aria-pressed', String(showPassword));
        passwordToggle.setAttribute('aria-label', showPassword ? 'Ascunde parola' : 'Afișează parola');
        passwordToggle.setAttribute('title', showPassword ? 'Ascunde parola' : 'Afișează parola');
        const icon = passwordToggle.querySelector('.bp-icon');
        icon?.classList.toggle('bp-icon--eye', !showPassword);
        icon?.classList.toggle('bp-icon--eye-off', showPassword);
      }
      return;
    }

    const dialogOpen = event.target.closest('[data-bp-dialog-open]');
    if (dialogOpen) {
      // A dialog opened from a menu item (e.g. «Acțiuni») closes that menu, like any other menu item does.
      if (dialogOpen.closest('[data-bp-floating-menu]')) closeFloatingMenus();
      openDialog(document.querySelector(dialogOpen.dataset.bpDialogOpen), dialogOpen);
      return;
    }

    // data-bp-print: opens the browser print dialog (the print rules hide the app chrome).
    if (event.target.closest('[data-bp-print]')) {
      window.print();
      return;
    }

    const dialogClose = event.target.closest('[data-bp-dialog-close]');
    if (dialogClose) {
      closeDialog(dialogClose.closest('.bp-modal-backdrop'));
      return;
    }

    const floatingItem = event.target.closest('[data-bp-floating-menu] .bp-overflow__item, [data-bp-floating-menu] .bp-nav-grid__item');
    // Options of the filters inside the filter panel keep the panel open, so several filters can be set in a row.
    if (floatingItem && !floatingItem.closest('.bp-filter-panel')) {
      closeFloatingMenus();
      return;
    }

    if (!event.target.closest('.bp-combobox')) closeComboboxes();
    if (!eventTargetInsideSelect(event)) closeSelectControls();
    const inFilterPortal = event.target.closest('.bp-menu-portal')?._bpHome?.parent?.closest?.('.bp-filter-panel');
    if (!event.target.closest('[data-bp-floating-root]') && !inFilterPortal) closeFloatingMenus();
    if (!event.target.closest('.bp-filter-dropdown, .nav-dropdown, .bp-menu-portal')) closeLegacyDropdowns();
  });

  let viewportSyncFrame = 0;
  function hasOpenPortalSelect() {
    return !!document.querySelector('.bp-select-control__menu--portal:not([hidden])');
  }
  function hasOpenFloatingDropdown() {
    return !!document.querySelector('[data-bp-floating-menu]:not([hidden]), .bp-filter-dropdown__menu.is-open, .bp-menu-toggle-state.is-open, .bp-nav-dropdown.is-open > .bp-nav-dropdown__menu');
  }
  function scheduleViewportSync() {
    if (!hasOpenPortalSelect() && !hasOpenFloatingDropdown()) return;
    if (viewportSyncFrame) return;
    viewportSyncFrame = requestAnimationFrame(() => {
      viewportSyncFrame = 0;
      if (hasOpenPortalSelect()) closeSelectControls();
      if (hasOpenFloatingDropdown()) positionOpenDropdowns();
    });
  }

  document.addEventListener('scroll', (event) => {
    if (event.target instanceof Element && event.target.closest('.bp-select-control__menu--portal')) return;
    scheduleViewportSync();
  }, { capture: true, passive: true });

  window.addEventListener('resize', scheduleViewportSync, { passive: true });
  window.visualViewport?.addEventListener('resize', scheduleViewportSync, { passive: true });

  document.addEventListener('input', (event) => {
    const filterSearch = event.target.closest('[data-bp-filter-menu-search]');
    if (filterSearch) {
      const menu = filterSearch.closest('.bp-filter-menu');
      const query = String(filterSearch.value || '').trim().toLocaleLowerCase();
      filterMenuItems(menu).forEach((item) => {
        const text = String(item.textContent || '').toLocaleLowerCase();
        item.hidden = !!query && !text.includes(query);
      });
      positionOpenDropdowns();
      return;
    }

    const control = event.target.closest('[data-bp-cards-for] [data-bp-proxy-interactive]');
    if (!control?.matches('input, select, textarea')) return;
    const cards = control.closest('[data-bp-cards-for]');
    const table = document.getElementById(cards?.dataset.bpCardsFor || '');
    const proxyCell = control.closest('[data-bp-proxy-cell]');
    const rowIndex = Number(control.closest('[data-bp-table-row]')?.dataset.bpTableRow || -1);
    const cellIndex = Number(proxyCell?.dataset.bpProxyCell || -1);
    const originalCell = table?.tBodies?.[0]?.rows?.[rowIndex]?.cells?.[cellIndex];
    const original = originalCell?.querySelectorAll(tableCardInteractiveSelector)[Number(control.dataset.bpProxyInteractive || 0)];
    if (!original) return;
    if ('checked' in control) original.checked = control.checked;
    original.value = control.value;
    original.dispatchEvent(new Event('input', { bubbles: true }));
    original.dispatchEvent(new Event('change', { bubbles: true }));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeSelectControls();
      closeComboboxes();
      closeLegacyDropdowns();
      if (activeDialog) closeDialog();
      else closeFloatingMenus();
      return;
    }

    if (event.key !== 'Tab' || !activeDialog) return;
    const focusable = [...activeDialog.querySelectorAll(focusableSelector)].filter((element) => !element.hidden);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  /* ── Toast notifications ─────────────────────────────────────────── */

  let toastStack = null;

  function getToastStack() {
    if (toastStack?.isConnected) return toastStack;
    toastStack = document.createElement('div');
    toastStack.className = 'bp-toast-stack';
    toastStack.setAttribute('aria-label', 'Notificări');
    (document.body || document.documentElement).appendChild(toastStack);
    return toastStack;
  }

  /**
   * Afișează o notificare temporară.
   * @param {string} message Mesaj text simplu; nu este interpretat ca HTML.
   * @param {'success'|'danger'|'error'|'warning'|'info'} type Tip semantic.
   * @param {number} duration Milisecunde până la închidere; 0 păstrează mesajul deschis.
   * @param {Function} onDismiss Callback apelat o singură dată la închidere.
   * @returns {{ element: HTMLElement, dismiss: Function } | null}
   */
  function showToast(message, type = 'info', duration = 4000, onDismiss) {
    const normalizedType = type === 'error' ? 'danger' : type;
    const validType = ['success', 'danger', 'warning', 'info'].includes(normalizedType) ? normalizedType : 'info';
    const content = String(message ?? '').trim();
    if (!content) return null;

    const icons = {
      success: 'bp-icon--circle-check',
      danger: 'bp-icon--circle-x',
      warning: 'bp-icon--triangle-alert',
      info: 'bp-icon--info'
    };
    const toast = document.createElement('div');
    toast.className = `bp-toast bp-toast--${validType}`;
    toast.setAttribute('role', validType === 'danger' ? 'alert' : 'status');
    toast.setAttribute('aria-live', validType === 'danger' ? 'assertive' : 'polite');
    toast.setAttribute('aria-atomic', 'true');

    const icon = bpIcon(icons[validType]);
    const text = textElement('span', 'bp-toast__message', content);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'bp-toast__close';
    close.setAttribute('aria-label', 'Închide notificarea');
    close.appendChild(bpIcon('bp-icon--x'));
    toast.append(icon, text, close);

    let dismissed = false;
    let timer = null;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      if (timer) window.clearTimeout(timer);
      toast.classList.remove('is-visible');
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 240);
      if (typeof onDismiss === 'function') onDismiss();
      window.dispatchEvent(new CustomEvent('bp:toastdismiss', { detail: { element: toast, type: validType } }));
    };

    close.addEventListener('click', dismiss);
    getToastStack().appendChild(toast);
    window.requestAnimationFrame(() => toast.classList.add('is-visible'));
    if (Number(duration) > 0) timer = window.setTimeout(dismiss, Number(duration));
    window.dispatchEvent(new CustomEvent('bp:toast', { detail: { element: toast, dismiss, type: validType } }));
    return { element: toast, dismiss };
  }

  enhanceFilterPanels();

  // API global simplu pentru aplicațiile care încarcă DS-ul ca script clasic.
  window.BPToast = showToast;

  // data-bp-toast="success|danger|warning|info" on a server-rendered alert: shown as a toast instead (the alert stays visible without JavaScript).
  document.querySelectorAll('[data-bp-toast]').forEach((el) => {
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
  // Cod de 6 cifre în 6 celule vizuale peste un singur <input> real: input[data-bp-otp="plain"] (doar cod) sau "recovery" (cod sau cod de recuperare, cu comutator).
  // Un singur <input autocomplete="one-time-code"> permite completarea automată atomică (Safari Mail/SMS, manageri de parole) fără sărituri de focus.
  // Fără JS rămâne câmpul simplu. Etichete (opțional): data-bp-otp-label, data-bp-otp-recovery-label, data-bp-otp-code-label.
  function initOtpInputs(root = document) {
    const LEN = 6;
    const inputs = [];
    if (root instanceof Element && root.matches('input[data-bp-otp]:not([data-bp-otp-ready])')) {
      inputs.push(root);
    }
    root.querySelectorAll?.('input[data-bp-otp]:not([data-bp-otp-ready])').forEach((el) => inputs.push(el));
    inputs.forEach((plain) => {
      const form = plain.form;
      const field = plain.closest('.bp-field');
      if (!form || !field) return;
      plain.dataset.bpOtpReady = '1';
      const allowRecovery = plain.dataset.bpOtp === 'recovery';
      const label = field.querySelector('label');
      const otpLabel = plain.dataset.bpOtpLabel || label?.textContent?.trim() || ('Cod de ' + LEN + ' cifre');
      const origAttrs = {
        maxlength: plain.getAttribute('maxlength'),
        inputmode: plain.getAttribute('inputmode'),
        autocomplete: plain.getAttribute('autocomplete'),
        pattern: plain.getAttribute('pattern'),
        ariaLabel: plain.getAttribute('aria-label')
      };

      const wrap = document.createElement('div');
      wrap.className = 'bp-otp';
      const slots = [];
      for (let i = 0; i < LEN; i += 1) {
        const slot = document.createElement('span');
        slot.className = 'bp-otp__digit';
        slot.setAttribute('aria-hidden', 'true');
        wrap.appendChild(slot);
        slots.push(slot);
      }

      const restoreAttr = (name, val) => {
        if (val === null) plain.removeAttribute(name);
        else plain.setAttribute(name, val);
      };

      const renderSlots = () => {
        if (wrap.hidden) return;
        const val = plain.value;
        const focused = document.activeElement === plain;
        let selStart = typeof plain.selectionStart === 'number' ? plain.selectionStart : val.length;
        let selEnd = typeof plain.selectionEnd === 'number' ? plain.selectionEnd : selStart;
        if (selStart > LEN - 1) selStart = LEN - 1;
        slots.forEach((slot, i) => {
          slot.textContent = val[i] || '';
          const active = focused && (selEnd > selStart ? (i >= selStart && i < selEnd) : i === selStart);
          slot.classList.toggle('is-active', active);
        });
      };

      const setOtpMode = (enabled) => {
        if (enabled) {
          wrap.hidden = false;
          wrap.prepend(plain);
          if (label) label.hidden = true;
          plain.type = 'text';
          plain.inputMode = 'numeric';
          plain.autocomplete = 'one-time-code';
          plain.removeAttribute('maxlength');
          plain.setAttribute('pattern', '\\d{' + LEN + '}');
          plain.setAttribute('autocorrect', 'off');
          plain.setAttribute('autocapitalize', 'none');
          plain.setAttribute('spellcheck', 'false');
          plain.setAttribute('enterkeyhint', 'done');
          plain.setAttribute('aria-label', otpLabel);
          plain.required = true;
        } else {
          wrap.hidden = true;
          wrap.after(plain);
          if (label) label.hidden = false;
          restoreAttr('maxlength', origAttrs.maxlength);
          restoreAttr('inputmode', origAttrs.inputmode);
          restoreAttr('autocomplete', origAttrs.autocomplete);
          restoreAttr('pattern', origAttrs.pattern);
          restoreAttr('aria-label', origAttrs.ariaLabel);
          plain.required = true;
        }
        renderSlots();
      };

      plain.parentNode.insertBefore(wrap, plain);
      setOtpMode(true);

      // Un cod se trimite o singură dată: auto-trimiterea la a 6-a cifră + Enter/autofill ar produce a doua cerere, fără sesiune.
      let sent = false;
      window.addEventListener('pageshow', () => { sent = false; });

      const applyDigits = (raw) => {
        const digits = String(raw || '').replace(/\D/g, '').slice(0, LEN);
        if (plain.value !== digits) {
          plain.value = digits;
          try { plain.setSelectionRange(digits.length, digits.length); } catch (_) { /* ignore */ }
        }
        renderSlots();
        if (digits.length === LEN && !sent) form.requestSubmit();
      };

      plain.addEventListener('input', () => {
        if (!wrap.hidden) applyDigits(plain.value);
      });
      plain.addEventListener('paste', (event) => {
        if (wrap.hidden) return;
        const text = (event.clipboardData || window.clipboardData)?.getData('text') || '';
        const digits = text.replace(/\D/g, '').slice(0, LEN);
        if (!digits) return;
        event.preventDefault();
        plain.value = digits;
        try { plain.setSelectionRange(digits.length, digits.length); } catch (_) { /* ignore */ }
        renderSlots();
        if (digits.length === LEN && !sent) form.requestSubmit();
      });
      plain.addEventListener('focus', () => {
        if (!wrap.hidden && plain.selectionStart === plain.selectionEnd) {
          const end = plain.value.length;
          try { plain.setSelectionRange(end, end); } catch (_) { /* ignore */ }
        }
        renderSlots();
      });
      ['blur', 'keyup', 'click', 'select'].forEach((evt) => {
        plain.addEventListener(evt, renderSlots);
      });

      form.addEventListener('submit', (event) => {
        if (sent) { event.preventDefault(); return; }
        if (!wrap.hidden) {
          const digits = plain.value.replace(/\D/g, '').slice(0, LEN);
          if (plain.value !== digits) plain.value = digits;
          renderSlots();
          if (digits.length !== LEN) { event.preventDefault(); plain.focus(); return; }
        }
        sent = true;
      });

      if (allowRecovery) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'bp-button bp-button--ghost bp-button--sm bp-otp__switch';
        const labels = [plain.dataset.bpOtpRecoveryLabel || 'Folosește un cod de recuperare', plain.dataset.bpOtpCodeLabel || 'Folosește codul din aplicație'];
        toggle.textContent = labels[0];
        toggle.addEventListener('click', () => {
          const toOtp = wrap.hidden;
          plain.value = '';
          setOtpMode(toOtp);
          toggle.textContent = labels[toOtp ? 0 : 1];
          plain.focus();
        });
        field.appendChild(toggle);
      }

      plain.focus();
      renderSlots();
    });
  }
  initOtpInputs();

  // Butoanele din câmp (arată parola, copiază) rămân dezactivate cât timp câmpul este gol. Cele care completează câmpul
  // (ex: generare parolă) se marchează cu data-bp-keep-enabled. Pentru valori setate din JS fără eveniment, interceptăm
  // setter-ul nativ `value` pe fiecare câmp din `.bp-input-action` (reactiv, fără polling cu setInterval).
  const nativeInputValueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

  function syncInputActionWrap(wrap) {
    if (!wrap) return;
    const input = wrap.querySelector('.bp-input');
    if (!input) return;
    const empty = input.value === '';
    wrap.querySelectorAll('.bp-input-action__button:not([data-bp-keep-enabled])').forEach((button) => {
      if (empty && !button.disabled) {
        button.disabled = true;
        button.dataset.bpEmptyDisabled = '1';
      } else if (!empty && button.dataset.bpEmptyDisabled) {
        button.disabled = false;
        delete button.dataset.bpEmptyDisabled;
      }
    });
  }

  function enhanceInputActionWrap(wrap) {
    if (!wrap?.classList?.contains('bp-input-action')) return;
    const input = wrap.querySelector('.bp-input');
    if (input instanceof HTMLInputElement && !input._bpValueHooked && nativeInputValueDesc?.set) {
      input._bpValueHooked = true;
      Object.defineProperty(input, 'value', {
        configurable: true,
        get() { return nativeInputValueDesc.get.call(this); },
        set(next) {
          nativeInputValueDesc.set.call(this, next);
          syncInputActionWrap(wrap);
        },
      });
    }
    syncInputActionWrap(wrap);
  }

  function enhanceInputActions(root = document) {
    if (root.matches?.('.bp-input-action')) enhanceInputActionWrap(root);
    root.querySelectorAll?.('.bp-input-action').forEach(enhanceInputActionWrap);
  }

  const syncInputActionButtons = (root = document) => {
    if (root.matches?.('.bp-input-action')) syncInputActionWrap(root);
    root.querySelectorAll?.('.bp-input-action').forEach(syncInputActionWrap);
  };

  document.addEventListener('input', (event) => {
    const wrap = event.target instanceof Element ? event.target.closest('.bp-input-action') : null;
    if (wrap) syncInputActionWrap(wrap);
  });
  document.addEventListener('change', (event) => {
    const wrap = event.target instanceof Element ? event.target.closest('.bp-input-action') : null;
    if (wrap) syncInputActionWrap(wrap);
  });
  document.addEventListener('reset', (event) => {
    const form = event.target instanceof Element ? event.target : null;
    if (!form) return;
    window.requestAnimationFrame(() => {
      form.querySelectorAll('select.bp-select').forEach(syncSelectControl);
      syncInputActionButtons(form);
    });
  });
  enhanceInputActions();

  // Telemetrie de diagnostic: erori JavaScript, încărcări lente, depășire orizontală, încălcări CSP și Web Vitals, trimise către endpointul din <html data-bp-client-events="…">.
  // Fără atribut nu colectăm nimic. Max. 20 evenimente/pagină, inclusiv cel mult 5 observații de ecran și 5 încălcări CSP.
  (function () {
    const endpoint = document.documentElement.getAttribute('data-bp-client-events');
    if (!endpoint) { return; }
    const queue = [];
    let sent = 0;
    let timer = null;
    let model = '';
    // Familie de browser pentru reproducerea testului; nu păstrăm user-agent-ul brut.
    const brands = navigator.userAgentData?.brands || [];
    const brand = brands.find(item => /Microsoft Edge/i.test(item.brand)) || brands.find(item => /Google Chrome/i.test(item.brand)) || brands.find(item => /Chromium/i.test(item.brand));
    const ua = navigator.userAgent || '';
    const browser = brand?.brand || (/Firefox\//.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Microsoft Edge' : /Chrome\//.test(ua) ? 'Google Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Unknown');
    const displayContext = () => {
      const visual = window.visualViewport;
      return {
        viewport_width: window.innerWidth,
        viewport_height: window.innerHeight,
        visual_width: Math.round(visual?.width ?? window.innerWidth),
        visual_height: Math.round(visual?.height ?? window.innerHeight),
        screen_width: window.screen?.width,
        screen_height: window.screen?.height,
        dpr: window.devicePixelRatio || 1,
        scale: visual?.scale || 1,
        orientation: window.innerWidth > window.innerHeight ? 'landscape' : 'portrait',
        platform: String(navigator.userAgentData?.platform || navigator.platform || '').slice(0, 80),
        model,
        browser,
        input: window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse',
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 ? 1 : 0,
        theme: document.documentElement.getAttribute('data-bp-theme') === 'dark' || (document.documentElement.getAttribute('data-bp-theme') !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light',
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
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(observeDisplay, 500);
    };
    observeDisplay();
    window.addEventListener('resize', scheduleDisplay, { passive: true });
    window.visualViewport?.addEventListener('resize', scheduleDisplay, { passive: true });
    // UA-CH poate lipsi, refuza cererea sau întoarce un model gol. Nu ghicim modelul din rezoluție.
    try {
      if (typeof navigator.userAgentData?.getHighEntropyValues === 'function') {
        navigator.userAgentData.getHighEntropyValues(['model']).then(hints => {
          model = String(hints.model || '').slice(0, 80);
          observeDisplay();
        }).catch(() => {});
      }
    } catch (e) { /* informațiile despre ecran rămân disponibile */ }
    window.addEventListener('error', (e) => {
      const t = e.target;
      if (t && t !== window && t.tagName) {
        if (['IMG', 'SCRIPT', 'LINK'].includes(t.tagName)) { push('resource_error', String(t.src || t.href || '').split('?')[0]); }
        return;
      }
      const file = String(e.filename || '');
      if (!file || /^(chrome|moz|safari)-extension:/.test(file)) { return; }   // extensii de browser, nu codul nostru
      push('js_error', (e.message || 'error') + ' @' + file.split('/').pop().split('?')[0] + ':' + (e.lineno || 0));
    }, true);
    window.addEventListener('unhandledrejection', (e) => { push('unhandled_rejection', e.reason && e.reason.message ? e.reason.message : e.reason); });
    window.addEventListener('load', () => {
      window.setTimeout(() => {
        const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
        if (nav && nav.loadEventEnd > 4000) { push('slow_load', location.pathname, Math.round(nav.loadEventEnd)); }
      }, 0);
    });
    // Depășirea apare adesea după ce datele ajung în pagină: o mai verificăm o dată, la câteva secunde după încărcare.
    window.addEventListener('load', () => { window.setTimeout(observeDisplay, 4000); });
    // Doar directiva și gazda blocată: fără URL complet, eșantion de script sau query string.
    const cspSeen = new Set();
    document.addEventListener('securitypolicyviolation', (e) => {
      const blocked = String(e.blockedURI || '');
      let host = blocked.split(':')[0];
      try { if (blocked.includes('://')) host = new URL(blocked).host; } catch (error) { /* rămâne schema */ }
      const message = `${e.effectiveDirective || e.violatedDirective || ''} ${host}${e.disposition === 'report' ? ' (doar raportat)' : ''}`;
      if (cspSeen.size >= 5 || cspSeen.has(message)) return;
      cspSeen.add(message);
      push('csp', message);
    });
    // Web Vitals (LCP, INP, CLS ×1000) din PerformanceObserver, trimise o singură dată, când pagina e ascunsă.
    const vitals = {};
    let vitalsSent = false;
    const observe = (type, handle, options) => {
      try {
        if (typeof window.PerformanceObserver !== 'function' || !window.PerformanceObserver.supportedEntryTypes?.includes(type)) return;
        new window.PerformanceObserver(list => list.getEntries().forEach(handle)).observe({ type, buffered: true, ...options });
      } catch (error) { /* browser fără suport */ }
    };
    observe('largest-contentful-paint', entry => { vitals.LCP = Math.round(entry.startTime); });
    let shiftSum = 0, shiftStart = 0, shiftLast = 0;
    observe('layout-shift', entry => {
      if (entry.hadRecentInput) return;
      // Fereastra CLS: mutări la cel mult 1 s una de alta și 5 s în total; contează fereastra cea mai mare.
      if (!shiftSum || entry.startTime - shiftLast > 1000 || entry.startTime - shiftStart > 5000) { shiftSum = 0; shiftStart = entry.startTime; }
      shiftSum += entry.value;
      shiftLast = entry.startTime;
      vitals.CLS = Math.max(vitals.CLS || 0, Math.round(shiftSum * 1000));
    });
    observe('event', entry => { if (entry.interactionId) vitals.INP = Math.max(vitals.INP || 0, Math.round(entry.duration)); }, { durationThreshold: 40 });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'hidden') return;
      if (!vitalsSent && Object.keys(vitals).length) {
        vitalsSent = true;
        Object.entries(vitals).forEach(([name, value]) => push('vitals', name, value));
      }
      flush();
    });
    // Timpii detaliați (resurse, cadre lungi, interacțiuni): scriptul separat vine după încărcare, numai cu telemetria pornită.
    const base = document.currentScript?.src;
    if (base) window.addEventListener('load', () => document.head.append(Object.assign(document.createElement('script'), { async: true, src: base.replace(/business-pro(\.min)?\.js/, 'bp-timings.min.js') })));
  })();

  // Afișează bula în afara containerelor care decupează conținutul, cum sunt tabelele cu scroll.
  (function () {
    const margin = 8;
    const selector = '.bp-tooltip:has(> .bp-tooltip__bubble), :is(.bp-tooltip, .bp-smart-tip, .bp-info-tip, .bp-tooltip--field)[data-tooltip]';
    let anchor = null, hovered = null, focused = null, bubble = null;
    let dismissed = false, anchorVisible = true;
    let leaveTimer = 0, frame = 0;

    const find = (element) => element instanceof Element ? element.closest(selector) : null;
    const inBubble = (element) => element instanceof Node && bubble?.contains(element);
    const native = typeof HTMLElement.prototype.showPopover === 'function';

    const hide = () => {
      if (!bubble || bubble.hidden) return;
      if (native) bubble.hidePopover();
      bubble.hidden = true;
    };

    const position = () => {
      if (!anchor?.isConnected || !anchorVisible || dismissed) { hide(); return; }
      const trigger = anchor.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      if (!trigger.width || trigger.bottom <= 0 || trigger.top >= height || trigger.right <= 0 || trigger.left >= width) {
        hide();
        return;
      }
      bubble.hidden = false;
      if (native && !bubble.matches(':popover-open')) bubble.showPopover();
      const { width: w, height: h } = bubble.getBoundingClientRect();
      const above = trigger.top - margin - h;
      const below = trigger.bottom + margin;
      const preferBelow = anchor.matches('.bp-tooltip--bottom, .bp-smart-tip--bottom, .bp-tooltip--field, .bp-info-tip');
      const fitsAbove = above >= margin;
      const fitsBelow = below + h <= height - margin;
      const useBelow = fitsBelow && (preferBelow || !fitsAbove)
        || !fitsAbove && !fitsBelow && height - trigger.bottom > trigger.top;
      const x = anchor.matches('.bp-tooltip--end, .bp-smart-tip--end') ? trigger.right - w
        : anchor.querySelector(':scope > .bp-tooltip__bubble') ? (trigger.left + trigger.right - w) / 2 : trigger.left;
      const clamp = (value, size, available) => Math.round(Math.max(margin, Math.min(value, available - size - margin)));
      bubble.style.setProperty('--bp-tip-left', clamp(x, w, width) + 'px');
      bubble.style.setProperty('--bp-tip-top', clamp(useBelow ? below : above, h, height) + 'px');
    };

    const observer = new IntersectionObserver((entries) => {
      const entry = entries.find(item => item.target === anchor);
      if (!entry) return;
      anchorVisible = entry.isIntersecting;
      position();
    });

    // Sursa accesibilă rămâne lângă control; portalul vizual urmărește schimbările ei.
    const refreshContent = () => {
      if (!anchor || !bubble || dismissed) return;
      const inline = anchor.querySelector(':scope > .bp-tooltip__bubble');
      if (inline) {
        const copy = inline.cloneNode(true);
        copy.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
        bubble.replaceChildren(...copy.childNodes);
      } else {
        bubble.textContent = anchor.getAttribute('data-tooltip') || '';
      }
      position();
    };
    const contentObserver = new MutationObserver(refreshContent);

    const sync = () => {
      const next = hovered || focused;
      if (next === anchor) return;
      contentObserver.disconnect();
      if (anchor) {
        observer.unobserve(anchor);
        anchor.removeAttribute('data-bp-tooltip-managed');
      }
      hide();
      anchor = next;
      dismissed = false;
      anchorVisible = true;
      if (!anchor) return;

      const inline = anchor.querySelector(':scope > .bp-tooltip__bubble');
      const text = anchor.getAttribute('data-tooltip');
      if (!inline && !text?.trim()) return;
      if (!bubble) {
        bubble = document.createElement('div');
        bubble.className = 'bp-tooltip--floating';
        bubble.setAttribute('data-bp-tooltip-portal', '');
        bubble.setAttribute('aria-hidden', 'true');
        if (native) bubble.setAttribute('popover', 'manual');
        bubble.hidden = true;
      }
      const host = (native && anchor.closest('dialog[open]')) || document.body;
      if (bubble.parentElement !== host) host.append(bubble);
      anchor.setAttribute('data-bp-tooltip-managed', '');
      contentObserver.observe(anchor, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-tooltip', 'hidden'] });
      observer.observe(anchor);
      refreshContent();
    };

    document.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'touch') return;
      if (inBubble(event.target)) {
        clearTimeout(leaveTimer);
        hovered = anchor;
        return;
      }
      const tip = find(event.target);
      if (!tip) return;
      clearTimeout(leaveTimer);
      hovered = tip;
      sync();
    });
    document.addEventListener('pointerout', (event) => {
      if (event.pointerType === 'touch' || !hovered || hovered.contains(event.relatedTarget) || inBubble(event.relatedTarget)) return;
      clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(() => { hovered = null; sync(); }, 150);
    });
    document.addEventListener('focusin', (event) => {
      focused = event.target.matches?.(':focus-visible') ? find(event.target) : null;
      if (focused) hovered = null;
      sync();
    });
    document.addEventListener('focusout', (event) => {
      if (focused?.contains(event.relatedTarget)) return;
      focused = null;
      sync();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !bubble || bubble.hidden) return;
      dismissed = true;
      hide();
    });
    const schedulePosition = () => {
      if (!anchor?.hasAttribute('data-bp-tooltip-managed') || frame) return;
      frame = window.requestAnimationFrame(() => { frame = 0; position(); });
    };
    document.addEventListener('scroll', schedulePosition, { capture: true, passive: true });
    window.addEventListener('resize', schedulePosition, { passive: true });
  })();

  function installPwaRefresh() {
    if (!document.querySelector('link[rel="manifest"]')) return;
    if (!window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches && navigator.standalone !== true) return;

    const romanian = document.documentElement.lang.toLowerCase().startsWith('ro');
    const label = romanian ? 'Reîmprospătează pagina' : 'Refresh page';
    const editedForms = new WeakSet();
    for (const type of ['input', 'change']) {
      document.addEventListener(type, (event) => {
        // Custom controls dispatch input and change themselves during the user's activation.
        if (event.target.form && (event.isTrusted || navigator.userActivation?.isActive)) {
          editedForms.add(event.target.form);
        }
      }, true);
    }
    for (const type of ['reset', 'submit']) {
      window.addEventListener(type, (event) => {
        if (!event.defaultPrevented) editedForms.delete(event.target);
      });
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bp-icon-button bp-overflow__trigger';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.append(bpIcon('bp-icon--refresh-cw'));
    button.addEventListener('click', async () => {
      if (Array.from(document.forms).some(form => editedForms.has(form) && form.getClientRects().length > 0)) {
        const confirmed = await confirmDialog({
          message: romanian ? 'Modificările nesalvate se vor pierde.' : 'Unsaved changes will be lost.',
          confirmLabel: label,
          cancelLabel: romanian ? 'Anulează' : 'Cancel',
          danger: true,
        });
        if (!confirmed) return;
      }
      window.dispatchEvent(new Event('bp:page-refresh'));
      window.location.reload();
    });

    const control = document.createElement('div');
    control.className = 'bp-pwa-refresh';
    control.append(button);
    document.body.append(control);
  }
  if (document.body) installPwaRefresh();
  else document.addEventListener('DOMContentLoaded', installPwaRefresh, { once: true });

  window.dispatchEvent(new CustomEvent('bp:ready', { detail: { version: document.documentElement.dataset.bpVersion || '' } }));
})();
