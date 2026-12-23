#!/usr/bin/env node
// Regresie browser: portalul urmărește sursa și respectă închiderea cu Escape.
// PW_DIR=/cale/runtime node ds/dev/tools/test-tooltips.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire((process.env.PW_DIR || process.cwd()) + '/')('playwright');
const asset = name => fileURLToPath(new URL('../' + name, import.meta.url));
const browser = await chromium.launch({ headless: true, executablePath: process.env.BP_BROWSER_EXECUTABLE || undefined });
try {
  for (const width of [1400, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<main class="bp-root bp-container bp-stack bp-page"><h1 class="bp-heading-1">Verificare tooltip DS</h1><span class="bp-tooltip" id="source" tabindex="0" aria-describedby="description"><button class="bp-button" disabled>Stare</button><span class="bp-tooltip__bubble" id="description" role="tooltip"><span id="line">Stare inițială</span></span></span><button class="bp-button bp-tooltip" id="attribute" data-tooltip="Din atribut">Alt control</button></main>');
    await page.addStyleTag({ path: asset('assets/css/business-pro.bundle.css') });
    await page.addScriptTag({ path: asset('assets/js/business-pro.js') });
    const portal = page.locator('[data-bp-tooltip-portal]');
    await page.locator('#source').hover(); await portal.waitFor({ state: 'visible' });
    assert.equal(await portal.innerText(), 'Stare inițială');
    assert(await page.locator('#description').isHidden(), 'Sursa aria-describedby rămâne ascunsă vizual');
    await page.evaluate(() => { document.querySelector('#line').textContent = 'Stare actualizată'; });
    await page.waitForFunction(() => document.querySelector('[data-bp-tooltip-portal]').textContent === 'Stare actualizată');
    assert.equal(await page.locator('#line').count(), 1, 'Portalul nu dublează ID-uri');
    await page.keyboard.press('Escape'); await portal.waitFor({ state: 'hidden' });
    await page.evaluate(() => { document.querySelector('#line').textContent = 'Schimbare după Escape'; });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert(await portal.isHidden(), 'O mutație nu redeschide un tooltip închis cu Escape');
    await page.locator('#attribute').hover(); await portal.waitFor({ state: 'visible' });
    assert.equal(await portal.innerText(), 'Din atribut');
    await page.evaluate(() => document.querySelector('#attribute').setAttribute('data-tooltip', 'Atribut actualizat'));
    await page.waitForFunction(() => document.querySelector('[data-bp-tooltip-portal]').textContent === 'Atribut actualizat');
    await page.evaluate(() => { document.querySelector('#line').textContent = 'Sursă inactivă'; });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await portal.innerText(), 'Atribut actualizat', 'Sursa inactivă nu suprascrie tooltipul curent');
    const box = await portal.boundingBox(); assert(box && box.x >= 0 && box.x + box.width <= width, 'Portalul încape în viewport');
    await page.mouse.move(width - 1, 899);
    await page.waitForFunction(() => !document.querySelector('#attribute').hasAttribute('data-bp-tooltip-managed'));
    await page.keyboard.press('Tab'); await page.locator('#source').focus();
    await portal.waitFor({ state: 'visible' });
    assert.equal(await portal.innerText(), 'Sursă inactivă', 'Focusul de tastatură deschide sursa actuală');
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('PASS: tooltip dinamic, text/atribut, ID-uri unice, Escape persistent, schimbare sursă, desktop/mobil.');
} finally { await browser.close(); }
