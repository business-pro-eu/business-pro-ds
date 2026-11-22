(() => {
  'use strict';

  const STORAGE_KEY = 'bp-color-scheme';
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');

  function getQueryScheme() {
    const q = new URLSearchParams(location.search).get('theme');
    return q === 'light' || q === 'dark' ? q : null;
  }

  function getStoredScheme() {
    const q = getQueryScheme();
    if (q) return q;
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return v === 'light' || v === 'dark' ? v : null;
    } catch {
      return null;
    }
  }

  function applyScheme(value) {
    if (metaScheme) {
      metaScheme.content = value ?? 'light dark';
    }
    const mode = value ?? 'system';
    const isDark = value === 'dark' || (!value && darkMQ.matches);
    document.querySelectorAll('[data-bp-theme-choice]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.bpThemeChoice === mode));
    });
    document.querySelectorAll('img[data-bp-logo-light][data-bp-logo-dark]').forEach((img) => {
      const nextSrc = isDark ? img.dataset.bpLogoDark : img.dataset.bpLogoLight;
      if (nextSrc && img.getAttribute('src') !== nextSrc) img.setAttribute('src', nextSrc);
    });
  }

  function setScheme(choice) {
    const stored = choice === 'light' || choice === 'dark' ? choice : null;
    try {
      if (stored) localStorage.setItem(STORAGE_KEY, stored);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage blocked; still apply in-memory.
    }
    applyScheme(stored);
  }

  function toggleTwoStateScheme() {
    const current = getStoredScheme() ?? (darkMQ.matches ? 'dark' : 'light');
    const target = current === 'dark' ? 'light' : 'dark';
    const system = darkMQ.matches ? 'dark' : 'light';
    setScheme(target === system ? 'system' : target);
  }

  applyScheme(getStoredScheme());
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) applyScheme(getStoredScheme());
  });
  darkMQ.addEventListener('change', () => applyScheme(getStoredScheme()));

  document.addEventListener('click', (e) => {
    const choiceBtn = e.target.closest('[data-bp-theme-choice]');
    if (choiceBtn) {
      setScheme(choiceBtn.dataset.bpThemeChoice);
      return;
    }

    if (e.target.closest('[data-bp-theme-toggle]')) {
      toggleTwoStateScheme();
      return;
    }

    const segBtn = e.target.closest('[data-bp-segmented] .bp-segmented__item');
    if (segBtn) {
      const group = segBtn.closest('[data-bp-segmented]');
      group.querySelectorAll('.bp-segmented__item').forEach((item) => {
        item.setAttribute('aria-pressed', String(item === segBtn));
      });
      return;
    }

    // Position popover menu beneath its trigger when opened
    const popTrigger = e.target.closest('[commandfor][command="toggle-popover"], [popovertarget]');
    if (popTrigger) {
      const targetId = popTrigger.getAttribute('commandfor') || popTrigger.getAttribute('popovertarget');
      const pop = targetId && document.getElementById(targetId);
      if (pop && pop.classList.contains('bp-menu')) {
        const rect = popTrigger.getBoundingClientRect();
        pop.style.inset = 'auto';
        pop.style.top = `${Math.round(rect.bottom + 6)}px`;
        pop.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - 230))}px`;
      }
    }
  });

  // Feature-detected fallbacks for newly available platform APIs
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    import('https://esm.run/invokers-polyfill').catch(() => {});
  }
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
  }

  // Fallback for <dialog closedby="any"> when unsupported (e.g. Safari)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) closeTopLayer(dialog);
      });
    });
  }

  // Probe discrete display transition support (Firefox bug 1882408)
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) return false;
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  async function closeTopLayer(dialog) {
    if (!(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay())) {
      dialog.setAttribute('data-closing', '');
      const anims = dialog.getAnimations({ subtree: true });
      if (anims.length) {
        await Promise.race([
          Promise.allSettled(anims.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 400)),
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  document.querySelectorAll('dialog.bp-dialog').forEach((dialog) => {
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeTopLayer(dialog);
    });
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
    });
  });

  // Safe toast API (textContent only, no HTML injection)
  function getToastStack() {
    let stack = document.querySelector('.bp-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'bp-toast-stack';
      document.body.appendChild(stack);
    }
    return stack;
  }

  window.BPToast = function BPToast(message, type = 'info', duration = 3600) {
    const normalized = type === 'error' ? 'danger' : type;
    const toast = document.createElement('div');
    toast.className = `bp-toast bp-toast--${normalized}`;
    toast.setAttribute('role', normalized === 'danger' ? 'alert' : 'status');

    const text = document.createElement('span');
    text.textContent = String(message ?? '');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'bp-button bp-button--ghost bp-button--sm';
    closeBtn.setAttribute('aria-label', 'Închide notificarea');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.append(text, closeBtn);
    getToastStack().appendChild(toast);

    if (duration > 0) {
      setTimeout(() => toast.remove(), duration);
    }
    return toast;
  };

  // Auto-populate data-label on cells for CSS @container responsive cards
  function initResponsiveTables() {
    document.querySelectorAll('table[data-bp-responsive-cards]').forEach((table) => {
      const headers = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
      table.querySelectorAll('tbody tr').forEach((tr) => {
        [...tr.children].forEach((td, i) => {
          if (!td.dataset.label && headers[i]) td.dataset.label = headers[i];
        });
      });
    });
  }

  // Accessible searchable Combobox
  function initComboboxes() {
    document.querySelectorAll('[data-bp-combobox]').forEach((root) => {
      const input = root.querySelector('input[role="combobox"]');
      const list = root.querySelector('[role="listbox"]');
      if (!input || !list) return;
      const options = [...list.querySelectorAll('[role="option"]')];
      let activeIdx = -1;

      const setOpen = (open) => {
        root.dataset.open = String(open);
        input.setAttribute('aria-expanded', String(open));
        list.hidden = !open;
        if (!open) activeIdx = -1;
      };

      const visibleOptions = () => options.filter((o) => !o.hidden);

      const highlight = (idx) => {
        const vis = visibleOptions();
        options.forEach((o) => delete o.dataset.active);
        if (!vis.length) return;
        activeIdx = (idx + vis.length) % vis.length;
        vis[activeIdx].dataset.active = 'true';
        vis[activeIdx].scrollIntoView({ block: 'nearest' });
      };

      const selectOption = (opt) => {
        options.forEach((o) => o.setAttribute('aria-selected', String(o === opt)));
        input.value = opt.textContent.trim();
        setOpen(false);
        root.dispatchEvent(new CustomEvent('bp:change', { bubbles: true, detail: { value: opt.dataset.value ?? input.value } }));
      };

      const filter = () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;
        options.forEach((opt) => {
          const match = !q || opt.textContent.toLowerCase().includes(q);
          opt.hidden = !match;
          if (match) shown++;
        });
        let empty = list.querySelector('.bp-combobox__empty');
        if (!shown) {
          if (!empty) {
            empty = document.createElement('li');
            empty.className = 'bp-combobox__empty';
            empty.textContent = 'Niciun rezultat';
            list.appendChild(empty);
          }
          empty.hidden = false;
        } else if (empty) {
          empty.hidden = true;
        }
      };

      input.addEventListener('focus', () => { filter(); setOpen(true); });
      input.addEventListener('input', () => { filter(); setOpen(true); highlight(0); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); highlight(activeIdx + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); highlight(activeIdx - 1); }
        else if (e.key === 'Enter' && !list.hidden) {
          const vis = visibleOptions();
          if (vis[activeIdx]) { e.preventDefault(); selectOption(vis[activeIdx]); }
        } else if (e.key === 'Escape') { setOpen(false); }
      });

      list.addEventListener('mousedown', (e) => {
        const opt = e.target.closest('[role="option"]');
        if (opt) { e.preventDefault(); selectOption(opt); }
      });

      document.addEventListener('click', (e) => {
        if (!root.contains(e.target)) setOpen(false);
      });
    });
  }

  // Interactive Apple-style Calendar
  function initCalendars() {
    const monthFmt = new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric' });
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    document.querySelectorAll('[data-bp-calendar]').forEach((cal) => {
      const monthEl = cal.querySelector('[data-bp-cal-month]');
      const gridEl = cal.querySelector('[data-bp-cal-grid]');
      if (!monthEl || !gridEl) return;

      const today = new Date();
      let view = new Date(today.getFullYear(), today.getMonth(), 1);
      let selected = cal.dataset.selected || iso(today);
      const events = new Set((cal.dataset.events || '').split(',').map((s) => s.trim()).filter(Boolean));

      const render = () => {
        monthEl.textContent = monthFmt.format(view);
        gridEl.textContent = '';
        const firstDay = (view.getDay() + 6) % 7; // Monday = 0
        const start = new Date(view.getFullYear(), view.getMonth(), 1 - firstDay);
        const todayStr = iso(today);

        for (let i = 0; i < 42; i++) {
          const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
          const dStr = iso(d);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'bp-calendar__day';
          btn.textContent = String(d.getDate());
          btn.dataset.date = dStr;
          if (d.getMonth() !== view.getMonth()) btn.dataset.outside = 'true';
          if (dStr === todayStr) btn.dataset.today = 'true';
          if (events.has(dStr)) btn.dataset.hasEvent = 'true';
          btn.setAttribute('aria-selected', String(dStr === selected));
          gridEl.appendChild(btn);
        }
      };

      cal.addEventListener('click', (e) => {
        if (e.target.closest('[data-bp-cal-prev]')) {
          view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
          render();
        } else if (e.target.closest('[data-bp-cal-next]')) {
          view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
          render();
        } else {
          const dayBtn = e.target.closest('.bp-calendar__day');
          if (dayBtn) {
            selected = dayBtn.dataset.date;
            render();
            cal.dispatchEvent(new CustomEvent('bp:datechange', { bubbles: true, detail: { date: selected } }));
          }
        }
      });

      render();
    });
  }

  // PDF Viewer zoom controls
  function initPdfViewers() {
    document.querySelectorAll('[data-bp-pdf-viewer]').forEach((viewer) => {
      let zoom = 1;
      const label = viewer.querySelector('[data-bp-pdf-zoom-label]');
      const apply = () => {
        viewer.style.setProperty('--bp-pdf-zoom', zoom.toFixed(2));
        if (label) label.textContent = `${Math.round(zoom * 100)}%`;
      };
      viewer.addEventListener('click', (e) => {
        if (e.target.closest('[data-bp-pdf-zoom-in]')) { zoom = Math.min(1.6, zoom + 0.15); apply(); }
        else if (e.target.closest('[data-bp-pdf-zoom-out]')) { zoom = Math.max(0.7, zoom - 0.15); apply(); }
      });
    });
  }

  // Tabs switching ([role="tablist"] / .bp-tabs)
  function initTabs() {
    document.addEventListener('click', (e) => {
      const tab = e.target.closest('.bp-tabs .bp-tab, [role="tablist"] [role="tab"]');
      if (!tab) return;
      const list = tab.closest('.bp-tabs, [role="tablist"]');
      list.querySelectorAll('.bp-tab, [role="tab"]').forEach((t) => {
        const active = t === tab;
        t.setAttribute('aria-selected', String(active));
        t.classList.toggle('is-active', active);
        const panelId = t.getAttribute('aria-controls');
        if (panelId) {
          const panel = document.getElementById(panelId);
          if (panel) panel.hidden = !active;
        }
      });
    });
  }

  // Quantity stepper (- / + buttons around input[type="number"])
  function initSteppers() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.bp-quantity-stepper button[data-step]');
      if (!btn) return;
      const input = btn.closest('.bp-quantity-stepper')?.querySelector('input');
      if (!input) return;
      const step = Number(btn.dataset.step) || 0;
      const min = input.min !== '' ? Number(input.min) : -Infinity;
      const max = input.max !== '' ? Number(input.max) : Infinity;
      const next = Math.min(max, Math.max(min, (Number(input.value) || 0) + step));
      input.value = String(next);
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  // Legacy overflow & filter dropdown toggles
  function initLegacyDropdowns() {
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('.bp-overflow > button, .bp-filter-trigger');
      const openMenus = document.querySelectorAll('.bp-overflow__menu.is-open, .bp-filter-dropdown__menu.is-open');
      if (!trigger) {
        if (!e.target.closest('.bp-overflow__menu, .bp-filter-dropdown__menu')) {
          openMenus.forEach((m) => m.classList.remove('is-open'));
        }
        return;
      }
      const wrap = trigger.closest('.bp-overflow, .bp-filter-dropdown');
      const menu = wrap?.querySelector('.bp-overflow__menu, .bp-filter-dropdown__menu');
      if (!menu) return;
      const willOpen = !menu.classList.contains('is-open');
      openMenus.forEach((m) => m.classList.remove('is-open'));
      menu.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
    });
  }

  // Password visibility toggle ([data-bp-password-toggle="#id"])
  function initPasswordToggles() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bp-password-toggle]');
      if (!btn) return;
      const input = document.querySelector(btn.dataset.bpPasswordToggle);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(show));
    });
  }

  window.BPDesignSystem = {
    toast: window.BPToast,
    setTheme: setScheme,
    getTheme: () => getStoredScheme() ?? 'system',
  };

  initResponsiveTables();
  initComboboxes();
  initCalendars();
  initPdfViewers();
  initTabs();
  initSteppers();
  initLegacyDropdowns();
  initPasswordToggles();
})();
