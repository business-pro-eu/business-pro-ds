  /* Toast notifications */

  let toastStack;
  const pop = (el, on) => { if (hasPop && el) try { on ? el.matches(':popover-open') || el.showPopover() : el.hidePopover(); } catch {} };

  function showToast(message, type = 'info', duration = 4000, onDismiss) {
    const icons = { success: 'circle-check', danger: 'circle-x', warning: 'triangle-alert', info: 'info' };
    const n = type === 'error' ? 'danger' : type, valid = icons[n] ? n : 'info', content = str(message);
    if (!content) return null;
    const prev = D.activeElement, hn = typeof D.ariaNotify === 'function', err = valid === 'danger';
    const close = mk('button', 'bp-toast__close', { type: 'button', 'aria-label': 'Închide notificarea' }, bpIcon('bp-icon--x'));
    const toast = mk('div', `bp-toast bp-toast--${valid}`, hn ? 0 : { role: err ? 'alert' : 'status', 'aria-live': err ? 'assertive' : 'polite', 'aria-atomic': 'true' }, mk('span', 'bp-toast__icon', 0, bpIcon(`bp-icon--${icons[valid]}`)), mk('span', 'bp-toast__message', 0, content), close);

    let done, timer;
    const dismiss = () => {
      if (done) return;
      done = 1;
      clearTimeout(timer);
      const nx = toast.contains(D.activeElement) && ($$(toastStack, '.bp-toast__close').find((b) => b !== close) || prev);
      toast.classList.replace('is-visible', 'is-leaving');
      setTimeout(() => { toast.remove(); if (!toastStack?.children.length) pop(toastStack); }, 240);
      nx?.focus?.();
      onDismiss?.();
      dispatchEvent(new CustomEvent('bp:toastdismiss', { detail: { element: toast, type: valid } }));
    };

    on(close, 'click', dismiss);
    if (!toastStack?.isConnected) (D.body || D.documentElement).append(toastStack = $(D, '.bp-toast-stack') || mk('div', 'bp-toast-stack', { role: 'region', 'aria-label': 'Notificări', ...(hasPop && { popover: 'manual' }) }));
    while (toastStack.children.length > 2) toastStack.lastChild.remove();
    toastStack.prepend(toast);
    pop(toastStack, 1);
    if (hn) D.ariaNotify(content);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    if (+duration > 0) timer = setTimeout(dismiss, +duration);
    dispatchEvent(new CustomEvent('bp:toast', { detail: { element: toast, dismiss, type: valid } }));
    return { element: toast, dismiss };
  }

  window.BPToast = showToast;

  each(D, '[data-bp-toast]', (el) => {
    const t = el.dataset.bpToast || 'info';
    showToast(el.textContent, t, /info|success/.test(t) ? 4000 : 9000);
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
  // OTP 6 cifre peste un singur <input> (data-bp-otp="plain|recovery").
  function initOtpInputs(root = D) {
    each(root, 'input[data-bp-otp]:not([data-bp-otp-ready])', (plain) => {
      const form = plain.form, field = plain.closest('.bp-field'), ds = plain.dataset;
      if (!form || !field) return;
      ds.bpOtpReady = '1';
      const allowRecovery = ds.bpOtp === 'recovery', label = $(field, 'label');
      const otpLabel = ds.bpOtpLabel || str(label?.textContent) || 'Cod de 6 cifre';
      const origAttrs = 'maxlength inputmode autocomplete pattern aria-label'.split(' ').map((k) => [k, ga(plain, k)]);
      const slots = [...Array(6)].map(() => mk('span', 'bp-otp__digit', { 'aria-hidden': 'true' })), wrap = mk('div', 'bp-otp', 0, ...slots);

      const renderSlots = () => {
        if (wrap.hidden) return;
        const val = plain.value, focused = D.activeElement === plain, ss = Math.min(5, plain.selectionStart ?? val.length), se = plain.selectionEnd ?? ss;
        slots.forEach((s, i) => { s.textContent = val[i] || ''; s.classList.toggle('is-active', focused && (se > ss ? i >= ss && i < se : i === ss)); });
      };

      const setOtpMode = (onMode) => {
        wrap.hidden = !onMode;
        if (label) label.hidden = onMode;
        if (onMode) {
          wrap.prepend(plain);
          plain.type = 'text';
          ra(plain, 'maxlength');
          attr(plain, { inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '\\d{6}', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': otpLabel });
        } else {
          wrap.after(plain);
          origAttrs.forEach(([k, v]) => v === null ? ra(plain, k) : sa(plain, k, v));
        }
        plain.required = true;
        renderSlots();
      };

      plain.before(wrap);
      setOtpMode(true);

      let sent;
      on(window, 'pageshow', () => { sent = 0; });

      const digits = (v) => (v || '').replace(/\D/g, '').slice(0, 6);
      const setCaret = (n) => { try { plain.setSelectionRange(n, n); } catch {} };
      const applyDigits = (raw) => {
        const d = digits(raw);
        if (plain.value !== d) { plain.value = d; setCaret(d.length); }
        renderSlots();
        if (d.length === 6 && !sent) form.requestSubmit();
      };

      on(plain, 'input', () => { if (!wrap.hidden) applyDigits(plain.value); });
      on(plain, 'paste', (e) => {
        if (wrap.hidden) return;
        const d = digits(e.clipboardData?.getData('text'));
        if (!d) return;
        e.preventDefault();
        applyDigits(d);
      });
      on(plain, 'focus', () => {
        if (!wrap.hidden && plain.selectionStart === plain.selectionEnd) setCaret(plain.value.length);
        renderSlots();
      });
      'blur keyup click select'.split(' ').forEach((ev) => on(plain, ev, renderSlots));

      on(form, 'submit', (e) => {
        if (sent) return e.preventDefault();
        if (!wrap.hidden) {
          const d = digits(plain.value);
          if (plain.value !== d) plain.value = d;
          renderSlots();
          if (d.length !== 6) { e.preventDefault(); return plain.focus(); }
        }
        sent = 1;
      });

      if (allowRecovery) {
        const labels = [ds.bpOtpRecoveryLabel || 'Folosește un cod de recuperare', ds.bpOtpCodeLabel || 'Folosește codul din aplicație'];
        const toggle = mk('button', 'bp-button bp-button--ghost bp-button--sm bp-otp__switch', { type: 'button' }, labels[0]);
        on(toggle, 'click', () => { const to = wrap.hidden; plain.value = ''; setOtpMode(to); toggle.textContent = labels[to ? 0 : 1]; plain.focus(); });
        field.append(toggle);
      }

      plain.focus();
      renderSlots();
    });
  }

  // Dezactivează butoanele din .bp-input-action cât timp câmpul e gol (cu excepția data-bp-keep-enabled).
  const nativeInputValueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

  function syncInputActionWrap(w) {
    const inp = $(w, '.bp-input');
    if (!inp) return;
    const empty = !inp.value;
    $$(w, '.bp-input-action__button:not([data-bp-keep-enabled])').forEach((b) => {
      if (empty && !b.disabled) { b.disabled = true; b.dataset.bpEd = '1'; }
      else if (!empty && b.dataset.bpEd) { b.disabled = false; delete b.dataset.bpEd; }
    });
  }

  function enhanceInputActionWrap(w) {
    const inp = $(w, '.bp-input');
    if (inp instanceof HTMLInputElement && !inp._bpVh && nativeInputValueDesc?.set) {
      inp._bpVh = 1;
      Object.defineProperty(inp, 'value', { configurable: true, get() { return nativeInputValueDesc.get.call(this); }, set(v) { nativeInputValueDesc.set.call(this, v); syncInputActionWrap(w); } });
    }
    syncInputActionWrap(w);
  }

  // declarație, nu const: e folosită mai sus, în 05 (nodeEnhancers), la încărcarea scriptului
  function enhanceInputActions(r = D) { each(r, '.bp-input-action', enhanceInputActionWrap); }

  ['input', 'change'].forEach((ev) => on(D, ev, (e) => {
    const w = asEl(e.target)?.closest('.bp-input-action');
    if (w) syncInputActionWrap(w);
  }));
  on(D, 'reset', (e) => {
    const f = asEl(e.target);
    if (f) requestAnimationFrame(() => { $$(f, 'select.bp-select').forEach(syncSelectControl); each(f, '.bp-input-action', syncInputActionWrap); });
  });
  nodeEnhancers.forEach((fn) => fn());
  syncThemeToggles();
  on(window, 'load', () => enhanceFilterPanels());

  // Telemetrie opțională către <html data-bp-client-events>.
  (function () {
    const de = D.documentElement, endpoint = ga(de, 'data-bp-client-events'), N = navigator, S = (v) => String(v || '');
    if (!endpoint) return;
    const queue = [];
    let sent = 0, timer = null, model = '';
    const brand = (N.userAgentData?.brands || []).find((i) => /Microsoft Edge|Google Chrome|Chromium/i.test(i.brand));
    const ua = N.userAgent || '';
    const browser = brand?.brand || (/Firefox\//.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Microsoft Edge' : /Chrome\//.test(ua) ? 'Google Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Unknown');
    const displayContext = () => {
      const visual = visualViewport;
      return {
        viewport_width: innerWidth,
        viewport_height: innerHeight,
        visual_width: rd(visual?.width ?? innerWidth),
        visual_height: rd(visual?.height ?? innerHeight),
        screen_width: screen?.width,
        screen_height: screen?.height,
        dpr: devicePixelRatio || 1,
        scale: visual?.scale || 1,
        orientation: innerWidth > innerHeight ? 'landscape' : 'portrait',
        platform: S(N.userAgentData?.platform || N.platform).slice(0, 80),
        model,
        browser,
        input: matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse',
        overflow: de.scrollWidth > de.clientWidth + 1 ? 1 : 0,
        theme: resolvedTheme(),
      };
    };
    const flush = () => {
      timer = null;
      if (!queue.length) return;
      const batch = queue.splice(0, 20), body = JSON.stringify({ events: batch }), type = 'application/json';
      sent += batch.length;
      try { if (N.sendBeacon?.(endpoint, new Blob([body], { type }))) return; } catch (_) {}
      try { fetch(endpoint, { method: 'POST', body, headers: { 'Content-Type': type }, credentials: 'same-origin', keepalive: true }).catch(() => {}); } catch (_) {}
    };
    const push = (type, message, value) => {
      if (sent + queue.length >= 20) return;
      queue.push({ type, page: location.pathname, message: S(message).slice(0, 200), value, display: displayContext() });
      if (!timer) timer = setTimeout(flush, 2000);
    };
    let observations = 0, lastDisplay = '', resizeTimer = null;
    const observeDisplay = () => {
      const snapshot = JSON.stringify(displayContext());
      if (observations >= 5 || snapshot === lastDisplay) return;
      lastDisplay = snapshot;
      observations++;
      push('display', '');
    };
    observeDisplay();
    [window, visualViewport].forEach((x) => x && on(x, 'resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(observeDisplay, 500); }, { passive: true }));
    N.userAgentData?.getHighEntropyValues?.(['model'])?.then((h) => { model = S(h.model).slice(0, 80); observeDisplay(); }, () => {});
    on(window, 'error', (e) => {
      const t = e.target;
      if (t && t !== window && t.tagName) {
        if (/^(IMG|SCRIPT|LINK)$/.test(t.tagName)) push('resource_error', S(t.src || t.href).split('?')[0]);
        return;
      }
      const file = S(e.filename);
      if (!file || /^(chrome|moz|safari)-extension:/.test(file)) return;
      push('js_error', `${e.message || 'error'} @${file.split('/').pop().split('?')[0]}:${e.lineno || 0}`);
    }, true);
    on(window, 'unhandledrejection', (e) => { push('unhandled_rejection', e.reason?.message || e.reason); });
    const base = D.currentScript?.src;
    on(window, 'load', () => {
      setTimeout(() => {
        const nav = performance.getEntriesByType?.('navigation')[0];
        if (nav && nav.loadEventEnd > 4000) push('slow_load', location.pathname, rd(nav.loadEventEnd));
      }, 0);
      setTimeout(observeDisplay, 4000);
      if (base) D.head.append(mk('script', 0, { async: '', src: base.replace(/business-pro(\.min)?\.js/, 'bp-timings.min.js') }));
    });
    // Doar directiva și gazda blocată: fără URL complet, eșantion de script sau query string.
    const cspSeen = new Set();
    on(D, 'securitypolicyviolation', (e) => {
      const blocked = S(e.blockedURI);
      let host = blocked.split(':')[0];
      try { if (blocked.includes('://')) host = new URL(blocked).host; } catch (_) {}
      const message = `${e.effectiveDirective || e.violatedDirective || ''} ${host}${e.disposition === 'report' ? ' (doar raportat)' : ''}`;
      if (cspSeen.size >= 5 || cspSeen.has(message)) return;
      cspSeen.add(message);
      push('csp', message);
    });
    const vitals = {};
    let vitalsSent = false;
    const observe = (type, handle, options) => {
      try {
        if (window.PerformanceObserver?.supportedEntryTypes?.includes(type)) new PerformanceObserver((list) => list.getEntries().forEach(handle)).observe({ type, buffered: true, ...options });
      } catch (_) {}
    };
    observe('largest-contentful-paint', (e) => { vitals.LCP = rd(e.startTime); });
    let shiftSum = 0, shiftStart = 0, shiftLast = 0;
    observe('layout-shift', (e) => {
      if (e.hadRecentInput) return;
      if (!shiftSum || e.startTime - shiftLast > 1000 || e.startTime - shiftStart > 5000) { shiftSum = 0; shiftStart = e.startTime; }
      shiftSum += e.value;
      shiftLast = e.startTime;
      vitals.CLS = Math.max(vitals.CLS || 0, rd(shiftSum * 1000));
    });
    observe('event', (e) => { if (e.interactionId) vitals.INP = Math.max(vitals.INP || 0, rd(e.duration)); }, { durationThreshold: 40 });
    on(D, 'visibilitychange', () => {
      if (D.visibilityState !== 'hidden') return;
      if (!vitalsSent && Object.keys(vitals).length) {
        vitalsSent = true;
        Object.entries(vitals).forEach(([name, value]) => push('vitals', name, value));
      }
      flush();
    });
  })();

  // Afișează bula în afara containerelor care decupează conținutul, cum sunt tabelele cu scroll.
  (() => {
    const M = 8, sel = '.bp-tooltip:has(>.bp-tooltip__bubble),:is(.bp-tooltip,.bp-smart-tip,.bp-info-tip,.bp-tooltip--field)[data-tooltip]';
    let anchor, hovered, focused, bubble, dismissed, visible = 1, leaveT = 0, frame = 0;
    const find = (e) => asEl(e)?.closest(sel) || null, inBub = (e) => e instanceof Node && bubble?.contains(e), tipEl = () => $(anchor, ':scope>.bp-tooltip__bubble');
    const hide = () => { if (!bubble || bubble.hidden) return; pop(bubble); bubble.hidden = true; };
    const pos = () => {
      if (!anchor?.isConnected || !visible || dismissed) return hide();
      const { clientWidth: W, clientHeight: H } = D.documentElement, t = anchor.getBoundingClientRect();
      if (!t.width || t.bottom <= 0 || t.top >= H || t.right <= 0 || t.left >= W) return hide();
      bubble.hidden = false;
      pop(bubble, 1);
      const { width: w, height: h } = bubble.getBoundingClientRect(), above = t.top - M - h, below = t.bottom + M;
      const fA = above >= M, fB = below + h <= H - M, belowOk = fB && (anchor.matches('.bp-tooltip--bottom,.bp-smart-tip--bottom,.bp-tooltip--field,.bp-info-tip') || !fA) || (!fA && !fB && H - t.bottom > t.top);
      const x = anchor.matches('.bp-tooltip--end,.bp-smart-tip--end') ? t.right - w : tipEl() ? (t.left + t.right - w) / 2 : t.left;
      const cl = (v, s, a) => `${rd(Math.max(M, Math.min(v, a - s - M)))}px`, bs = bubble.style;
      bs.setProperty('--bp-tip-left', cl(x, w, W));
      bs.setProperty('--bp-tip-top', cl(belowOk ? below : above, h, H));
    };
    const io = new IntersectionObserver((es) => { const e = es.find((x) => x.target === anchor); if (e) { visible = e.isIntersecting; pos(); } });
    const refresh = () => {
      if (!anchor || !bubble || dismissed) return;
      const inl = tipEl();
      if (inl) { const c = inl.cloneNode(true); $$(c, '[id]').forEach((x) => ra(x, 'id')); bubble.replaceChildren(...c.childNodes); }
      else bubble.textContent = ga(anchor, 'data-tooltip') || '';
      pos();
    };
    const mo = new MutationObserver(refresh);
    const sync = () => {
      const next = hovered || focused;
      if (next === anchor) return;
      mo.disconnect();
      if (anchor) { io.unobserve(anchor); ra(anchor, 'data-bp-tooltip-managed'); }
      hide();
      anchor = next; dismissed = false; visible = true;
      if (!anchor) return;
      const inl = tipEl(), txt = ga(anchor, 'data-tooltip');
      if (!inl && !txt?.trim()) return;
      if (!bubble) bubble = mk('div', 'bp-tooltip--floating', { 'data-bp-tooltip-portal': '', 'aria-hidden': 'true', hidden: '', ...(hasPop && { popover: 'manual' }) });
      const host = (hasPop && anchor.closest('dialog[open]')) || D.body;
      if (bubble.parentElement !== host) host.append(bubble);
      sa(anchor, 'data-bp-tooltip-managed', '');
      mo.observe(anchor, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-tooltip', 'hidden'] });
      io.observe(anchor);
      refresh();
    };
    on(D, 'pointerover', (e) => { if (e.pointerType === 'touch') return; if (inBub(e.target)) { clearTimeout(leaveT); hovered = anchor; return; } const tip = find(e.target); if (tip) { clearTimeout(leaveT); hovered = tip; sync(); } });
    on(D, 'pointerout', (e) => { if (e.pointerType === 'touch' || !hovered || hovered.contains(e.relatedTarget) || inBub(e.relatedTarget)) return; clearTimeout(leaveT); leaveT = setTimeout(() => { hovered = null; sync(); }, 150); });
    on(D, 'focusin', (e) => { focused = e.target.matches?.(':focus-visible') ? find(e.target) : null; if (focused) hovered = null; sync(); });
    on(D, 'focusout', (e) => { if (!focused?.contains(e.relatedTarget)) { focused = null; sync(); } });
    on(D, 'keydown', (e) => { if (e.key === 'Escape' && bubble && !bubble.hidden) { dismissed = 1; hide(); } });
    const sched = () => { if (anchor?.hasAttribute('data-bp-tooltip-managed') && !frame) frame = requestAnimationFrame(() => { frame = 0; pos(); }); };
    on(D, 'scroll', sched, { capture: true, passive: true });
    on(window, 'resize', sched, { passive: true });
  })();

  function installPwaRefresh() {
    if (!$(D, 'link[rel="manifest"]') || (!matchMedia('(display-mode: standalone),(display-mode: minimal-ui)').matches && navigator.standalone !== true)) return;
    const ro = !isEn(), label = ro ? 'Reîmprospătează pagina' : 'Refresh page', edited = new WeakSet();
    'input change'.split(' ').forEach((t) => on(D, t, (e) => { if (e.target.form && (e.isTrusted || navigator.userActivation?.isActive)) edited.add(e.target.form); }, true));
    'reset submit'.split(' ').forEach((t) => on(window, t, (e) => { if (!e.defaultPrevented) edited.delete(e.target); }));
    const btnEl = mk('button', 'bp-icon-button bp-overflow__trigger', { type: 'button', 'aria-label': label, title: label }, bpIcon('bp-icon--refresh-cw'));
    on(btnEl, 'click', async () => {
      if ([...D.forms].some((f) => edited.has(f) && f.getClientRects().length) && !(await confirmDialog({ message: ro ? 'Modificările nesalvate se vor pierde.' : 'Unsaved changes will be lost.', confirmLabel: label, cancelLabel: ro ? 'Anulează' : 'Cancel', danger: true }))) return;
      dispatchEvent(new Event('bp:page-refresh'));
      location.reload();
    });
    D.body.append(mk('div', 'bp-pwa-refresh', 0, btnEl));
  }
  D.body ? installPwaRefresh() : on(D, 'DOMContentLoaded', installPwaRefresh, { once: true });

  dispatchEvent(new CustomEvent('bp:ready', { detail: { version: D.documentElement.dataset.bpVersion || '' } }));
