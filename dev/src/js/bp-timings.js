/* bp-timings.js (DS): timpii detaliați pentru raportul de diagnostic. Se încarcă singur din business-pro.js după încărcarea paginii, doar când
 * <html data-bp-client-events="…"> e setat. Măsoară pagina (primul octet, prima afișare, încărcare, blocarea firului principal), fiecare resursă
 * (durată, așteptarea serverului, din cache, mărime), cadrele lungi cu scriptul vinovat, interacțiunile (clic/tastă, element fără text), elementul
 * LCP și măsurătorile numite `performance.measure('bp:…')`. Fără cookie-uri, query string sau conținut de pagină; la 6 s după încărcare și la ascundere. */
(() => {
  const endpoint = document.documentElement.getAttribute('data-bp-client-events');
  if (!endpoint) return;
  const queue = [];
  let sent = 0;
  const push = (type, message, value, timing, items) => { if (sent + queue.length < 60) queue.push({ type, page: location.pathname, message, value, timing, items }); };
  const flush = () => {
    while (queue.length) {
      const batch = [];
      let size = 0;
      while (queue.length && batch.length < 20 && (!batch.length || size + JSON.stringify(queue[0]).length < 14000)) { size += JSON.stringify(queue[0]).length; batch.push(queue.shift()); }
      sent += batch.length;
      const body = JSON.stringify({ events: batch });
      try { if (navigator.sendBeacon?.(endpoint, new Blob([body], { type: 'application/json' }))) continue; } catch (e) { /* încearcă fetch */ }
      try { fetch(endpoint, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', keepalive: true }).catch(() => {}); } catch (e) { /* telemetria nu strică pagina */ }
    }
  };
  let reported = 0, loadSent = false, measured = 0, blocking = 0;
  const extra = [];
  const describe = (node) => {
    if (!node?.tagName) return '';
    const hook = node.getAttributeNames?.().find((a) => a.startsWith('data-'));
    return node.tagName.toLowerCase() + (node.id ? '#' + node.id.slice(0, 30) : '.' + String(node.className?.baseVal ?? node.className).trim().split(/\s+/)[0].slice(0, 24)) + (hook ? '[' + hook + ']' : '');
  };
  const resourceName = (raw) => {
    try { const u = new URL(raw, location.href); return (u.origin === location.origin ? '' : u.host) + u.pathname; } catch (e) { return ''; }
  };
  const addExtra = (n, t, d, st, w) => { if (extra.length < 300 && n) extra.push({ n, t, d: Math.round(d), st: Math.round(st || 0), w: w === undefined ? w : Math.round(w) }); };
  const watch = (type, handle, options) => {
    try {
      if (window.PerformanceObserver?.supportedEntryTypes?.includes(type)) new window.PerformanceObserver((list) => list.getEntries().forEach(handle)).observe({ type, buffered: true, ...options });
    } catch (e) { /* browser fără suport */ }
  };
  watch('long-animation-frame', (e) => { blocking += e.blockingDuration; const s = e.scripts?.[0]; addExtra(s ? resourceName(s.sourceURL) : 'randare', 'long-frame', e.duration, e.startTime, e.blockingDuration); });
  watch('event', (e) => { if (e.interactionId && e.duration >= 40) addExtra(e.name + ' ' + describe(e.target), 'interaction', e.duration, e.startTime, e.processingStart - e.startTime); }, { durationThreshold: 40 });
  watch('largest-contentful-paint', (e) => addExtra(describe(e.element) + (e.url ? ' ' + resourceName(e.url) : ''), 'lcp', e.startTime, e.startTime));
  const reportTimings = () => {
    const nav = performance.getEntriesByType('navigation')[0], all = performance.getEntriesByType('resource'), fcp = performance.getEntriesByName('first-contentful-paint')[0];
    if (!loadSent && nav?.loadEventEnd > 0) {
      loadSent = true;
      push('page_load', '', nav.loadEventEnd, { ttfb: nav.responseStart, fcp: fcp?.startTime, n: all.length, kb: all.reduce((sum, r) => sum + (r.transferSize || 0), nav.transferSize || 0) / 1024, tbt: blocking, dev: window.innerWidth < 768 ? 'mobil' : 'desktop' });
    }
    const items = all.slice(reported).filter((r) => r.name && !/^data:/.test(r.name)).map((r) => ({ n: resourceName(r.name), t: r.initiatorType, d: Math.round(r.duration), s: r.transferSize, st: Math.round(r.startTime),
      w: r.responseStart > 0 && r.requestStart > 0 ? Math.round(r.responseStart - r.requestStart) : undefined, c: r.transferSize === 0 && r.decodedBodySize > 0 ? 1 : 0 }));
    reported = all.length;
    const named = performance.getEntriesByType('measure');
    named.slice(measured).filter((m) => m.name.startsWith('bp:')).forEach((m) => addExtra(m.name.slice(3), 'measure', m.duration, m.startTime));
    measured = named.length;
    const rows = items.concat(extra.splice(0));
    for (let i = 0; i < rows.length; i += 80) push('resources', '', undefined, undefined, rows.slice(i, i + 80));
  };
  window.setTimeout(() => { reportTimings(); flush(); }, 6000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { reportTimings(); flush(); } });
})();
