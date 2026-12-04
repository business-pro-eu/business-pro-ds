#!/usr/bin/env node
'use strict';
// Depășire orizontală, încălcări CSP și Web Vitals din colectorul real: node tools/test-client-signals.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/js/business-pro/07-toasts-otp-inputs.js'), 'utf8');
const collector = source.slice(source.indexOf('  // Telemetrie de diagnostic:'), source.indexOf('  // Afișează bula'));

const timers = new Map(), listeners = {}, documentListeners = {}, observers = {}, events = [];
let timerId = 0;
const on = (bag) => (name, fn) => { (bag[name] ||= []).push(fn); };
const emit = (bag, name, arg) => (bag[name] || []).forEach(fn => fn(arg));
const root = { getAttribute: (name) => name === 'data-bp-client-events' ? '/events' : null, scrollWidth: 400, clientWidth: 390 };
const window = {
  innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, addEventListener: on(listeners),
  setTimeout: (fn, ms) => { timers.set(++timerId, { fn, ms }); return timerId; }, clearTimeout: id => timers.delete(id),
  PerformanceObserver: class { static supportedEntryTypes = ['largest-contentful-paint', 'layout-shift', 'event'];
    constructor(fn) { this.fn = fn; } observe(o) { observers[o.type] = entries => this.fn({ getEntries: () => entries }); } },
};
const document = { documentElement: root, visibilityState: 'visible', addEventListener: on(documentListeners) };
vm.runInNewContext(collector, { window, document, navigator: { platform: 'x' }, location: { pathname: '/panel' }, URL,
  performance: { getEntriesByType: () => [] }, Blob, fetch: (_u, o) => { events.push(...JSON.parse(o.body).events); return Promise.resolve(); } });
const tick = ms => { for (const [id, t] of [...timers]) if (t.ms === ms) { timers.delete(id); t.fn(); } };

tick(2000);
assert.equal(events[0].display.overflow, 1, 'overflow raportat');
root.scrollWidth = 390;
emit(listeners, 'load'); tick(4000); tick(2000);
assert.equal(events.at(-1).display.overflow, 0, 'reverificare după încărcare');
const violation = { effectiveDirective: 'script-src-elem', blockedURI: 'https://evil.example/x.js?token=secret', disposition: 'report' };
emit(documentListeners, 'securitypolicyviolation', violation);
emit(documentListeners, 'securitypolicyviolation', violation);
emit(documentListeners, 'securitypolicyviolation', { violatedDirective: 'style-src-attr', blockedURI: 'inline' });
tick(2000);
assert.deepEqual(events.filter(e => e.type === 'csp').map(e => e.message), ['script-src-elem evil.example (doar raportat)', 'style-src-attr inline']);
assert.ok(!JSON.stringify(events).includes('secret'));
observers['largest-contentful-paint']([{ startTime: 1200.4 }, { startTime: 2600.6 }]);
observers['layout-shift']([{ value: 0.1, startTime: 100 }, { value: 0.05, startTime: 600 }, { value: 0.5, startTime: 700, hadRecentInput: true }, { value: 0.02, startTime: 9000 }]);
observers.event([{ duration: 900 }, { duration: 120, interactionId: 1 }, { duration: 80, interactionId: 2 }]);
assert.equal(events.filter(e => e.type === 'vitals').length, 0, 'nimic cât pagina e vizibilă');
document.visibilityState = 'hidden';
emit(documentListeners, 'visibilitychange'); emit(documentListeners, 'visibilitychange');
const vitals = events.filter(e => e.type === 'vitals').map(e => [e.message, e.value]);
assert.deepEqual(vitals, [['LCP', 2601], ['CLS', 150], ['INP', 120]]);
console.log('OK: semnale din browser');
