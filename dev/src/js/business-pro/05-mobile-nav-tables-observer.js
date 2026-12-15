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
      const panelOfFilter = mutation.attributeName === 'hidden' && target.matches('[data-bp-mobile-filter-source] > *') ? target.closest('.bp-filter-panel.is-open') : null;
      const openedMenu = panelOfFilter
        || (target.matches('[data-bp-floating-menu]:not([hidden]), .bp-filter-dropdown__menu.is-open, .bp-menu-toggle-state.is-open')
          ? target
          : target.matches('.bp-nav-dropdown.is-open')
            ? target.querySelector('.nav-dropdown-menu')
            : null);
      if (openedMenu) scheduleOpenDropdownSync(openedMenu);
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });

