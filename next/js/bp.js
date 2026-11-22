(() => {
  'use strict';

  const STORAGE_KEY = 'bp-color-scheme';
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');

  function getStoredScheme() {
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
    document.querySelectorAll('[data-bp-theme-choice]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.bpThemeChoice === mode));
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
})();
