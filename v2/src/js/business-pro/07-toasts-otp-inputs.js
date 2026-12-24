  /* Toast notifications */

  let toastStack = null;

  function getToastStack() {
    if (toastStack?.isConnected) return toastStack;
    toastStack = mk('div', 'bp-toast-stack', { 'aria-label': 'Notificări' });
    (D.body || D.documentElement).append(toastStack);
    return toastStack;
  }

  function showToast(message, type = 'info', duration = 4000, onDismiss) {
    const norm = type === 'error' ? 'danger' : type;
    const valid = ['success', 'danger', 'warning', 'info'].includes(norm) ? norm : 'info';
    const content = str(message);
    if (!content) return null;
    const icons = { success: 'bp-icon--circle-check', danger: 'bp-icon--circle-x', warning: 'bp-icon--triangle-alert', info: 'bp-icon--info' };
    const toast = mk('div', `bp-toast bp-toast--${valid}`, { role: valid === 'danger' ? 'alert' : 'status', 'aria-live': valid === 'danger' ? 'assertive' : 'polite', 'aria-atomic': 'true' });
    const close = mk('button', 'bp-toast__close', { type: 'button', 'aria-label': 'Închide notificarea' });
    close.append(bpIcon('bp-icon--x'));
    toast.append(bpIcon(icons[valid]), mk('span', 'bp-toast__message', null, content), close);

    let dismissed = false, timer = null;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      if (timer) clearTimeout(timer);
      toast.classList.remove('is-visible');
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 240);
      if (typeof onDismiss === 'function') onDismiss();
      dispatchEvent(new CustomEvent('bp:toastdismiss', { detail: { element: toast, type: valid } }));
    };

    on(close, 'click', dismiss);
    getToastStack().append(toast);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    if (Number(duration) > 0) timer = setTimeout(dismiss, Number(duration));
    dispatchEvent(new CustomEvent('bp:toast', { detail: { element: toast, dismiss, type: valid } }));
    return { element: toast, dismiss };
  }

  window.BPToast = showToast;

  $$(D, '[data-bp-toast]').forEach((el) => {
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
  // OTP 6 cifre peste un singur <input> (data-bp-otp="plain|recovery").
  function initOtpInputs(root = D) {
    const LEN = 6;
    each(root, 'input[data-bp-otp]:not([data-bp-otp-ready])', (plain) => {
      const form = plain.form, field = plain.closest('.bp-field');
      if (!form || !field) return;
      plain.dataset.bpOtpReady = '1';
      const allowRecovery = plain.dataset.bpOtp === 'recovery', label = $(field, 'label');
      const otpLabel = plain.dataset.bpOtpLabel || str(label?.textContent) || (`Cod de ${LEN} cifre`);
      const origAttrs = ['maxlength', 'inputmode', 'autocomplete', 'pattern', 'aria-label'].map((k) => [k, ga(plain, k)]);
      const wrap = mk('div', 'bp-otp');
      const slots = Array.from({ length: LEN }, () => { const s = mk('span', 'bp-otp__digit', { 'aria-hidden': 'true' }); wrap.append(s); return s; });

      const renderSlots = () => {
        if (wrap.hidden) return;
        const val = plain.value, focused = D.activeElement === plain;
        const ss = Math.min(LEN - 1, typeof plain.selectionStart === 'number' ? plain.selectionStart : val.length);
        const se = typeof plain.selectionEnd === 'number' ? plain.selectionEnd : ss;
        slots.forEach((s, i) => { s.textContent = val[i] || ''; s.classList.toggle('is-active', focused && (se > ss ? i >= ss && i < se : i === ss)); });
      };

      const setOtpMode = (onMode) => {
        wrap.hidden = !onMode;
        if (label) label.hidden = onMode;
        if (onMode) {
          wrap.prepend(plain);
          Object.assign(plain, { type: 'text', inputMode: 'numeric', autocomplete: 'one-time-code' });
          plain.removeAttribute('maxlength');
          attr(plain, { pattern: `\\d{${LEN}}`, autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': otpLabel });
        } else {
          wrap.after(plain);
          origAttrs.forEach(([k, v]) => v === null ? plain.removeAttribute(k) : sa(plain, k, v));
        }
        plain.required = true;
        renderSlots();
      };

      plain.before(wrap);
      setOtpMode(true);

      let sent = false;
      on(window, 'pageshow', () => { sent = false; });

      const applyDigits = (raw) => {
        const d = String(raw || '').replace(/\D/g, '').slice(0, LEN);
        if (plain.value !== d) { plain.value = d; try { plain.setSelectionRange(d.length, d.length); } catch (_) {} }
        renderSlots();
        if (d.length === LEN && !sent) form.requestSubmit();
      };

      on(plain, 'input', () => { if (!wrap.hidden) applyDigits(plain.value); });
      on(plain, 'paste', (e) => {
        if (wrap.hidden) return;
        const d = ((e.clipboardData || window.clipboardData)?.getData('text') || '').replace(/\D/g, '').slice(0, LEN);
        if (!d) return;
        e.preventDefault();
        applyDigits(d);
      });
      on(plain, 'focus', () => {
        if (!wrap.hidden && plain.selectionStart === plain.selectionEnd) { const n = plain.value.length; try { plain.setSelectionRange(n, n); } catch (_) {} }
        renderSlots();
      });
      ['blur', 'keyup', 'click', 'select'].forEach((ev) => on(plain, ev, renderSlots));

      on(form, 'submit', (e) => {
        if (sent) return e.preventDefault();
        if (!wrap.hidden) {
          const d = plain.value.replace(/\D/g, '').slice(0, LEN);
          if (plain.value !== d) plain.value = d;
          renderSlots();
          if (d.length !== LEN) { e.preventDefault(); return plain.focus(); }
        }
        sent = true;
      });

      if (allowRecovery) {
        const labels = [plain.dataset.bpOtpRecoveryLabel || 'Folosește un cod de recuperare', plain.dataset.bpOtpCodeLabel || 'Folosește codul din aplicație'];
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
    const empty = inp.value === '';
    $$(w, '.bp-input-action__button:not([data-bp-keep-enabled])').forEach((b) => {
      if (empty && !b.disabled) { b.disabled = true; b.dataset.bpEmptyDisabled = '1'; }
      else if (!empty && b.dataset.bpEmptyDisabled) { b.disabled = false; delete b.dataset.bpEmptyDisabled; }
    });
  }

  function enhanceInputActionWrap(w) {
    if (!w?.classList?.contains('bp-input-action')) return;
    const inp = $(w, '.bp-input');
    if (inp instanceof HTMLInputElement && !inp._bpValueHooked && nativeInputValueDesc?.set) {
      inp._bpValueHooked = true;
      Object.defineProperty(inp, 'value', { configurable: true, get() { return nativeInputValueDesc.get.call(this); }, set(v) { nativeInputValueDesc.set.call(this, v); syncInputActionWrap(w); } });
    }
    syncInputActionWrap(w);
  }

  function enhanceInputActions(r = D) { each(r, '.bp-input-action', enhanceInputActionWrap); }

  ['input', 'change'].forEach((ev) => on(D, ev, (e) => {
    const w = e.target instanceof Element ? e.target.closest('.bp-input-action') : null;
    if (w) syncInputActionWrap(w);
  }));
  on(D, 'reset', (e) => {
    const f = e.target instanceof Element ? e.target : null;
    if (f) requestAnimationFrame(() => { $$(f, 'select.bp-select').forEach(syncSelectControl); each(f, '.bp-input-action', syncInputActionWrap); });
  });
  nodeEnhancers.forEach((fn) => fn());
  syncThemeToggles();

  // Telemetrie opțională către <html data-bp-client-events>.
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
  (() => {
    const M = 8, sel = '.bp-tooltip:has(>.bp-tooltip__bubble),:is(.bp-tooltip,.bp-smart-tip,.bp-info-tip,.bp-tooltip--field)[data-tooltip]';
    const native = typeof HTMLElement.prototype.showPopover === 'function';
    let anchor = null, hovered = null, focused = null, bubble = null, dismissed = false, visible = true, leaveT = 0, frame = 0;
    const find = (e) => e instanceof Element ? e.closest(sel) : null;
    const inBub = (e) => e instanceof Node && bubble?.contains(e);
    const hide = () => { if (!bubble || bubble.hidden) return; if (native) bubble.hidePopover(); bubble.hidden = true; };
    const pos = () => {
      if (!anchor?.isConnected || !visible || dismissed) return hide();
      const t = anchor.getBoundingClientRect(), W = D.documentElement.clientWidth, H = D.documentElement.clientHeight;
      if (!t.width || t.bottom <= 0 || t.top >= H || t.right <= 0 || t.left >= W) return hide();
      bubble.hidden = false;
      if (native && !bubble.matches(':popover-open')) bubble.showPopover();
      const { width: w, height: h } = bubble.getBoundingClientRect(), above = t.top - M - h, below = t.bottom + M;
      const fA = above >= M, fB = below + h <= H - M, belowOk = fB && (anchor.matches('.bp-tooltip--bottom,.bp-smart-tip--bottom,.bp-tooltip--field,.bp-info-tip') || !fA) || (!fA && !fB && H - t.bottom > t.top);
      const x = anchor.matches('.bp-tooltip--end,.bp-smart-tip--end') ? t.right - w : $(anchor, ':scope>.bp-tooltip__bubble') ? (t.left + t.right - w) / 2 : t.left;
      const cl = (v, s, a) => rd(Math.max(M, Math.min(v, a - s - M)));
      bubble.style.setProperty('--bp-tip-left', `${cl(x, w, W)}px`);
      bubble.style.setProperty('--bp-tip-top', `${cl(belowOk ? below : above, h, H)}px`);
    };
    const io = new IntersectionObserver((es) => { const e = es.find((x) => x.target === anchor); if (e) { visible = e.isIntersecting; pos(); } });
    const refresh = () => {
      if (!anchor || !bubble || dismissed) return;
      const inl = $(anchor, ':scope>.bp-tooltip__bubble');
      if (inl) { const c = inl.cloneNode(true); $$(c, '[id]').forEach((x) => x.removeAttribute('id')); bubble.replaceChildren(...c.childNodes); }
      else bubble.textContent = ga(anchor, 'data-tooltip') || '';
      pos();
    };
    const mo = new MutationObserver(refresh);
    const sync = () => {
      const next = hovered || focused;
      if (next === anchor) return;
      mo.disconnect();
      if (anchor) { io.unobserve(anchor); anchor.removeAttribute('data-bp-tooltip-managed'); }
      hide();
      anchor = next; dismissed = false; visible = true;
      if (!anchor) return;
      const inl = $(anchor, ':scope>.bp-tooltip__bubble'), txt = ga(anchor, 'data-tooltip');
      if (!inl && !txt?.trim()) return;
      if (!bubble) { bubble = mk('div', 'bp-tooltip--floating', { 'data-bp-tooltip-portal': '', 'aria-hidden': 'true', ...(native ? { popover: 'manual' } : {}) }); bubble.hidden = true; }
      const host = (native && anchor.closest('dialog[open]')) || D.body;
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
    on(D, 'keydown', (e) => { if (e.key === 'Escape' && bubble && !bubble.hidden) { dismissed = true; hide(); } });
    const sched = () => { if (anchor?.hasAttribute('data-bp-tooltip-managed') && !frame) frame = requestAnimationFrame(() => { frame = 0; pos(); }); };
    on(D, 'scroll', sched, { capture: true, passive: true });
    on(window, 'resize', sched, { passive: true });
  })();

  function installPwaRefresh() {
    if (!$(D, 'link[rel="manifest"]') || (!matchMedia('(display-mode: standalone),(display-mode: minimal-ui)').matches && navigator.standalone !== true)) return;
    const ro = D.documentElement.lang.toLowerCase().startsWith('ro'), label = ro ? 'Reîmprospătează pagina' : 'Refresh page', edited = new WeakSet();
    ['input', 'change'].forEach((t) => on(D, t, (e) => { if (e.target.form && (e.isTrusted || navigator.userActivation?.isActive)) edited.add(e.target.form); }, true));
    ['reset', 'submit'].forEach((t) => on(window, t, (e) => { if (!e.defaultPrevented) edited.delete(e.target); }));
    const btn = mk('button', 'bp-icon-button bp-overflow__trigger', { type: 'button', 'aria-label': label, title: label });
    btn.append(bpIcon('bp-icon--refresh-cw'));
    on(btn, 'click', async () => {
      if ([...D.forms].some((f) => edited.has(f) && f.getClientRects().length) && !(await confirmDialog({ message: ro ? 'Modificările nesalvate se vor pierde.' : 'Unsaved changes will be lost.', confirmLabel: label, cancelLabel: ro ? 'Anulează' : 'Cancel', danger: true }))) return;
      dispatchEvent(new Event('bp:page-refresh'));
      location.reload();
    });
    const c = mk('div', 'bp-pwa-refresh');
    c.append(btn);
    D.body.append(c);
  }
  if (D.body) installPwaRefresh();
  else on(D, 'DOMContentLoaded', installPwaRefresh, { once: true });

  dispatchEvent(new CustomEvent('bp:ready', { detail: { version: D.documentElement.dataset.bpVersion || '' } }));
