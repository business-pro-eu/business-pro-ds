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

  function closeNavDocks(except = null, focus = false) {
    document.querySelectorAll('[data-bp-nav-dock].is-open').forEach((d) => {
      if (d === except) return;
      d.classList.remove('is-open');
      const t = d.querySelector('.bp-nav-dock__toggle');
      t?.setAttribute('aria-expanded', 'false');
      const p = d.querySelector('.bp-nav-dock__panel');
      if (p) p.hidden = true;
      if (focus) t?.focus();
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
    if (willOpen) closeNavDocks();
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

    const dockToggle = event.target.closest('[data-bp-nav-dock] .bp-nav-dock__toggle');
    if (dockToggle) {
      const dock = dockToggle.closest('[data-bp-nav-dock]');
      const open = !dock.classList.contains('is-open');
      if (open) { closeFloatingMenus(); closeSelectControls(); closeComboboxes(); closeLegacyDropdowns(); }
      closeNavDocks(open ? dock : null);
      dock.classList.toggle('is-open', open);
      dockToggle.setAttribute('aria-expanded', String(open));
      const p = dock.querySelector('.bp-nav-dock__panel');
      if (p) p.hidden = !open;
      return;
    }
    if (event.target.closest('[data-bp-nav-dock].is-open :is(.bp-sidebar__item, .bp-sidebar__search, .bp-nav-dock__brand)')) closeNavDocks();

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
    if (!event.target.closest('[data-bp-nav-dock]')) closeNavDocks();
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
      const query = bpFold(String(filterSearch.value || '').trim());
      filterMenuItems(menu).forEach((item) => {
        const text = bpFold(item.textContent || '');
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
      else {
        closeFloatingMenus();
        if (document.querySelector('[data-bp-nav-dock].is-open')) closeNavDocks(null, true);
      }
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

