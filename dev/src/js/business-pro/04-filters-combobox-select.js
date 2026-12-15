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

