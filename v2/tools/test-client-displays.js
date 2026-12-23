#!/usr/bin/env node
'use strict';
// Exercise the real telemetry collector with browser APIs, timers and transport under test control.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/js/business-pro/07-toasts-otp-inputs.js'), 'utf8');
const collector = source.slice(source.indexOf('  // Telemetrie de diagnostic:'), source.indexOf('  // Afișează bula'));

async function browser(hints, enabled = true) {
  const timers = new Map(), listeners = {}, visualListeners = {}, documentListeners = {}, events = [];
  let timerId = 0;
  const window = {
    innerWidth: 390, innerHeight: 844, screen: { width: 390, height: 844 }, devicePixelRatio: 3,
    visualViewport: { width: 390, height: 844, scale: 1, addEventListener: (name, fn) => { visualListeners[name] = fn; } },
    setTimeout: (fn, ms) => { timers.set(++timerId, { fn, ms }); return timerId; },
    clearTimeout: id => timers.delete(id), addEventListener: (name, fn) => { listeners[name] = fn; },
  };
  const navigator = { platform: 'MacIntel', userAgentData: hints };
  const document = { documentElement: { getAttribute: () => enabled ? '/events' : null }, visibilityState: 'visible',
    addEventListener: (name, fn) => { documentListeners[name] = fn; } };
  vm.runInNewContext(collector, { window, document, navigator, location: { pathname: '/panel' },
    performance: { getEntriesByType: () => [] }, Blob,
    fetch: (_url, options) => { events.push(...JSON.parse(options.body).events); return Promise.resolve(); } });
  const tick = ms => {
    for (const [id, timer] of [...timers]) if (timer.ms === ms) { timers.delete(id); timer.fn(); }
  };
  await new Promise(resolve => setImmediate(resolve));
  return { window, listeners, visualListeners, document, documentListeners, events, timers, tick };
}

(async () => {
  let requested;
  const chrome = await browser({ platform: 'Android', getHighEntropyValues: keys => { requested = [...keys]; return Promise.resolve({ model: 'Pixel 9' }); } });
  chrome.tick(2000);
  assert.deepEqual(requested, ['model']);
  assert.equal(chrome.events[0].display.viewport_width, 390);
  assert.equal(chrome.events.at(-1).display.model, 'Pixel 9');
  assert.equal(chrome.events.at(-1).display.platform, 'Android');
  const previous = chrome.events.length;
  chrome.listeners.resize(); chrome.listeners.resize(); chrome.tick(500); chrome.tick(2000);
  assert.equal(chrome.events.length, previous, 'unchanged dimensions do not send duplicates');
  chrome.window.innerWidth = 844; chrome.window.innerHeight = 390;
  chrome.listeners.resize(); chrome.tick(500); chrome.tick(2000);
  assert.equal(chrome.events.at(-1).display.orientation, 'landscape');
  chrome.window.visualViewport.height = 200;
  chrome.visualListeners.resize(); chrome.tick(500); chrome.tick(2000);
  assert.equal(chrome.events.at(-1).display.visual_height, 200);
  chrome.listeners.error({ filename: '/app.js', message: 'broken', lineno: 12 });
  chrome.window.innerWidth = 1024;
  chrome.tick(2000);
  assert.equal(chrome.events.at(-1).type, 'js_error');
  assert.equal(chrome.events.at(-1).display.viewport_width, 844, 'error keeps context from the time it happened');
  for (let i = 0; i < 20; i++) { chrome.window.innerWidth++; chrome.listeners.resize(); chrome.tick(500); chrome.tick(2000); }
  assert.equal(chrome.events.filter(e => e.type === 'display').length, 5, 'resize observation cap');
  for (let i = 0; i < 30; i++) chrome.listeners.unhandledrejection({ reason: 'error' });
  chrome.tick(2000);
  assert.equal(chrome.events.length, 20, 'shared event cap');

  const safari = await browser();
  safari.document.visibilityState = 'hidden'; safari.documentListeners.visibilitychange();
  assert.equal(safari.events[0].display.model, '');
  assert.equal(safari.events[0].display.platform, 'MacIntel');
  assert.equal(safari.events[0].display.screen_width, 390);
  const denied = await browser({ getHighEntropyValues: () => Promise.reject(new Error('denied')) });
  denied.tick(2000);
  assert.equal(denied.events.length, 1, 'model rejection cannot break screen diagnostics');
  const absent = await browser(undefined, false);
  assert.equal(absent.timers.size, 0, 'no telemetry on pages without endpoint');
  console.log('OK: initial display, UA-CH, fallback, rejection, resize, rotation, visual viewport, deduplication, error context and limits');
})().catch(error => { console.error(error); process.exitCode = 1; });
