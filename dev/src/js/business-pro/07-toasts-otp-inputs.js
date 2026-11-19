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
      success: 'fa-circle-check',
      danger: 'fa-circle-xmark',
      warning: 'fa-triangle-exclamation',
      info: 'fa-circle-info'
    };
    const toast = document.createElement('div');
    toast.className = `bp-toast bp-toast--${validType}`;
    toast.setAttribute('role', validType === 'danger' ? 'alert' : 'status');
    toast.setAttribute('aria-live', validType === 'danger' ? 'assertive' : 'polite');
    toast.setAttribute('aria-atomic', 'true');

    const icon = bpIcon('fa-solid', icons[validType]);
    const text = textElement('span', 'bp-toast__message', content);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'bp-toast__close';
    close.setAttribute('aria-label', 'Închide notificarea');
    close.appendChild(bpIcon('fa-solid', 'fa-xmark'));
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
  // Cod de 6 cifre în 6 casete: input[data-bp-otp="plain"] (doar cod) sau "recovery" (cod sau cod de recuperare, cu comutator).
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
      const wrap = document.createElement('div');
      wrap.className = 'bp-otp';
      wrap.setAttribute('role', 'group');
      wrap.setAttribute('aria-label', plain.dataset.bpOtpLabel || 'Cod de ' + LEN + ' cifre');
      const boxes = [];
      for (let i = 0; i < LEN; i += 1) {
        const box = document.createElement('input');
        box.className = 'bp-input bp-otp__digit';
        box.type = 'text';
        box.inputMode = 'numeric';
        box.maxLength = LEN; // nu 1: completarea automată (SMS, manager de parole) pune tot codul în prima casetă
        box.autocomplete = i === 0 ? 'one-time-code' : 'off';
        box.setAttribute('aria-label', 'Cifra ' + (i + 1));
        wrap.appendChild(box);
        boxes.push(box);
      }
      const label = field.querySelector('label');
      if (label) label.hidden = true; // grupul de casete are propria etichetă (aria-label)
      plain.hidden = true;
      plain.required = false;
      field.appendChild(wrap);

      const sync = () => { plain.value = boxes.map((box) => box.value).join(''); };
      const fill = (digits, from) => {
        digits.split('').slice(0, LEN - from).forEach((digit, k) => { boxes[from + k].value = digit; });
        sync();
        boxes[Math.min(from + digits.length, LEN - 1)].focus();
        if (plain.value.length === LEN) form.requestSubmit();
      };
      boxes.forEach((box, i) => {
        box.addEventListener('input', () => {
          const digits = box.value.replace(/\D/g, '');
          box.value = '';
          if (digits) fill(digits, i); else sync();
        });
        box.addEventListener('keydown', (event) => {
          if (event.key === 'Backspace' && !box.value && i > 0) { boxes[i - 1].value = ''; boxes[i - 1].focus(); sync(); event.preventDefault(); }
          if (event.key === 'ArrowLeft' && i > 0) boxes[i - 1].focus();
          if (event.key === 'ArrowRight' && i < LEN - 1) boxes[i + 1].focus();
        });
        box.addEventListener('paste', (event) => {
          const digits = (event.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '');
          if (digits) { event.preventDefault(); fill(digits, 0); }
        });
        box.addEventListener('focus', () => box.select());
      });
      // Un cod se trimite o singură dată: auto-trimiterea la a 6-a cifră + Enter/autofill ar produce a doua cerere, fără sesiune.
      let sent = false;
      window.addEventListener('pageshow', () => { sent = false; });
      form.addEventListener('submit', (event) => {
        if (sent) { event.preventDefault(); return; }
        if (!wrap.hidden && plain.value.length !== LEN) { event.preventDefault(); (boxes.find((box) => !box.value) || boxes[0]).focus(); return; }
        sent = true;
      });

      if (allowRecovery) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'bp-button bp-button--ghost bp-button--sm bp-otp__switch';
        const labels = [plain.dataset.bpOtpRecoveryLabel || 'Folosește un cod de recuperare', plain.dataset.bpOtpCodeLabel || 'Folosește codul din aplicație'];
        toggle.textContent = labels[0];
        toggle.addEventListener('click', () => {
          const recovery = wrap.hidden;
          wrap.hidden = !recovery;
          plain.hidden = recovery;
          plain.required = !recovery;
          plain.value = '';
          boxes.forEach((box) => { box.value = ''; });
          toggle.textContent = labels[recovery ? 0 : 1];
          (recovery ? boxes[0] : plain).focus();
        });
        field.appendChild(toggle);
      }
      boxes[0].focus();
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

  // Telemetrie de diagnostic: erori JavaScript și încărcări lente, trimise către endpointul din <html data-bp-client-events="…">.
  // Fără atributul respectiv nu se face nimic. Max. 20 de evenimente pe încărcare de pagină; fără date personale (doar calea și mesajul).
  (function () {
    const endpoint = document.documentElement.getAttribute('data-bp-client-events');
    if (!endpoint) { return; }
    const queue = [];
    let sent = 0;
    let timer = null;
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
      queue.push({ type, page: location.pathname, message: String(message || '').slice(0, 200), value });
      if (!timer) { timer = window.setTimeout(flush, 2000); }
    };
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
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flush(); } });
  })();

  // Tooltip-urile (.bp-tooltip) se centrează pe element; lângă marginea ecranului bula ar ieși din fereastră. La deschidere (hover/focus) și la
  // redimensionare se măsoară bula și se setează --bp-tooltip-shift (px) cu care CSS o aduce înapoi în ecran.
  (function () {
    const margin = 8;
    const clamp = (tip) => {
      const bubble = tip.querySelector(':scope > .bp-tooltip__bubble');
      if (!bubble) { return; }
      bubble.style.setProperty('--bp-tooltip-shift', '0px');
      const rect = bubble.getBoundingClientRect();
      if (!rect.width) { return; }
      const width = document.documentElement.clientWidth;
      let shift = 0;
      if (rect.left < margin) { shift = margin - rect.left; }
      else if (rect.right > width - margin) { shift = (width - margin) - rect.right; }
      bubble.style.setProperty('--bp-tooltip-shift', Math.round(shift) + 'px');
    };
    const open = (event) => {
      const tip = event.target instanceof Element ? event.target.closest('.bp-tooltip') : null;
      if (tip) { window.requestAnimationFrame(() => clamp(tip)); }
    };
    let tooltipResizeFrame = 0;
    document.addEventListener('mouseover', open);
    document.addEventListener('focusin', open);
    window.addEventListener('resize', () => {
      if (tooltipResizeFrame) return;
      tooltipResizeFrame = window.requestAnimationFrame(() => {
        tooltipResizeFrame = 0;
        document.querySelectorAll('.bp-tooltip:hover, .bp-tooltip:focus-within').forEach(clamp);
      });
    }, { passive: true });
  })();

  window.dispatchEvent(new CustomEvent('bp:ready', { detail: { version: document.documentElement.dataset.bpVersion || '' } }));
