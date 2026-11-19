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
          // One section: its title is redundant. On desktop the panel is only as wide as its busiest section needs (never wider than the content area) and sits against the right edge.
          const sections = Array.from(menu.querySelectorAll('.bp-nav-grid__section')).filter((section) => !section.hidden);
          menu.classList.toggle('bp-nav-grid--single', sections.length <= 1);
          if (viewportWidth >= 768) requestAnimationFrame(() => menu.querySelector('[data-bp-nav-search]')?.focus({ preventScroll: true }));
          if (viewportWidth >= 768) {
            if (menu.matches('.bp-nav-grid--switcher')) {
              panelWidth = Math.min(hostRect.width, Math.max(340, Math.round(22 * rootFontSize)));
            } else {
              const perSection = sections.map((section) => Array.from(section.querySelectorAll('.bp-nav-grid__item')).filter((item) => !item.hidden).length);
              const columns = Math.max(1, ...perSection);
              const itemsEl = menu.querySelector('.bp-nav-grid__items');
              const gap = parseFloat(itemsEl ? getComputedStyle(itemsEl).columnGap : '8') || 8;
              const chrome = parseFloat(menuComputedStyle.paddingLeft) + parseFloat(menuComputedStyle.paddingRight) + parseFloat(menuComputedStyle.borderLeftWidth) + parseFloat(menuComputedStyle.borderRightWidth);
              panelWidth = Math.min(hostRect.width, Math.ceil(chrome + columns * 11 * rootFontSize + (columns - 1) * gap) + 1);
            }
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
          left: `${Math.round(menu.matches('.bp-nav-grid') ? hostRect.right - panelWidth : hostRect.left)}px`,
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

