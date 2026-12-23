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
