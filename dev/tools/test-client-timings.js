#!/usr/bin/env node
'use strict';
// Timpii detaliați din bp-timings.js (resurse, încărcare, măsurători numite): node tools/test-client-timings.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/js/bp-timings.js'), 'utf8');
const loader = fs.readFileSync(path.join(__dirname, '../src/js/business-pro/07-toasts-otp-inputs.js'), 'utf8');
assert.ok(loader.includes("bp-timings.min.js") && loader.includes('document.currentScript?.src'), 'business-pro.js încarcă scriptul de timpi');

const timers = [], docListeners = {}, events = [];
const run = (endpointAttr) => {
  timers.length = 0; events.length = 0;
  vm.runInNewContext(source, {
    window: { innerWidth: 1200, setTimeout: (fn, ms) => timers.push({ fn, ms }), addEventListener() {} },
    document: { documentElement: { getAttribute: () => endpointAttr }, visibilityState: 'visible', addEventListener: (n, fn) => { docListeners[n] = fn; } },
    navigator: {}, location: { pathname: '/panel', href: 'https://app.example/panel', origin: 'https://app.example' }, URL, Blob,
    fetch: (_u, o) => { events.push(...JSON.parse(o.body).events); return Promise.resolve(); },
    performance: { getEntriesByName: () => [{ startTime: 300.4 }], getEntriesByType: (t) => t === 'navigation' ? [{ loadEventEnd: 1500.2, responseStart: 120.6, transferSize: 2048 }]
      : t === 'resource' ? [{ name: 'https://app.example/js/a.js?v=1', initiatorType: 'script', duration: 40.4, transferSize: 4096, startTime: 10, requestStart: 5, responseStart: 25, decodedBodySize: 9000 },
        { name: 'https://cdn.example/f.woff2', initiatorType: 'css', duration: 12, transferSize: 0, decodedBodySize: 500, startTime: 20 }]
      : t === 'measure' ? [{ name: 'bp:add-to-cart', duration: 2100, startTime: 3000 }, { name: 'other', duration: 5, startTime: 1 }] : [] },
  });
};
run(null);
assert.equal(timers.length, 0, 'fără atribut nu se face nimic');
run('/events');
timers[0].fn();
const load = events.find((e) => e.type === 'page_load');
assert.ok(load && load.value === 1500.2 && load.timing.ttfb === 120.6 && load.timing.fcp === 300.4 && load.timing.n === 2 && load.timing.dev === 'desktop', 'încărcarea paginii');
const items = events.filter((e) => e.type === 'resources').flatMap((e) => e.items);
assert.deepEqual(items.slice(0, 2).map((i) => [i.n, i.t, i.w, i.c]), [['/js/a.js', 'script', 20, 0], ['cdn.example/f.woff2', 'css', undefined, 1]], 'resurse: fără query, alt domeniu cu gazdă, din cache');
assert.ok(items.some((i) => i.t === 'measure' && i.n === 'add-to-cart' && i.d === 2100), 'măsurătoare numită');
assert.ok(!JSON.stringify(events).includes('v=1'), 'fără query string');
const before = events.length;
docListeners.visibilitychange();
assert.equal(events.length, before, 'ce s-a trimis nu se repetă; la ascundere pleacă doar noutățile');
console.log('OK: timpi de încărcare din browser');
