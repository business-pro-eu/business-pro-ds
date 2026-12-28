#!/usr/bin/env node

/**
 * Aliniază versiunea DS din link-urile literale ale platformelor (business-pro[.bundle][.min].css / business-pro.js)
 * la ds/dev/VERSION. Se rulează după fiecare versiune nouă a DS-ului; audit-consumers pică dacă a fost uitat.
 *
 * Rulare: node tools/sync-consumers.js [--dry-run]
 */

const fs = require('fs');
const path = require('path');

const dsRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(dsRoot, '../..');
const channelName = path.basename(dsRoot);
const channelsFile = path.resolve(dsRoot, '../channels.json');
const channelCfg = fs.existsSync(channelsFile) ? JSON.parse(fs.readFileSync(channelsFile, 'utf8')) : { default: 'dev', platforms: {} };
const channelOf = (p) => (channelCfg.platforms && channelCfg.platforms[p]) || channelCfg.default || 'dev';
const platforms = ['php/crm', 'php/profit', 'php/fleet', 'php/domain-tools', 'php/family-hub', 'php/pusculita', 'php/idp', 'php/bookings', 'php/accounting', 'php/store', 'php/studio', 'php/sustine']
  .filter((p) => channelOf(p) === channelName);
const skipped = new Set(['node_modules', '.git', 'vendor', 'tests', 'mockups', 'graphify-out', 'docs', 'imports', 'database']);
const dry = process.argv.includes('--dry-run');
const version = fs.readFileSync(path.join(dsRoot, 'VERSION'), 'utf8').trim();
const rx = /((?:business-pro(?:\.bundle)?(?:\.min)?\.(?:css|js)|theme(?:\.min)?\.js)\?v=)(\d{8}-\d+)/g;
// Aliniază link-urile DS JS ale platformelor la variantele minificate (.min.js).
const rxMinJs = /(\/assets\/js\/(?:business-pro|theme))\.js(\b)/g;
// Pușculița: versiunea DS de rezervă din `max((string)bppusculita_cfg('ds_version', ''), 'YYYYMMDD-N')`
const rxFallback = /(bppusculita_cfg\('ds_version', ''\), ')(\d{8}-\d+)/g;
// Versiunea dată ca opțiune (`'ds_version' => '...'`) în fișierele platformei din src/ și public/ (nu în module și nu în config.php):
// fără ea Pușculița și Profit au rămas pe o versiune veche, servită din cache.
const rxOption = /('ds_version'\s*=>\s*')(\d{8}-\d+)(')/g;
// Bookings: versiunea DS fixată în variabila PHP `$dsVersion = '...'` (sau `max(cfg, '...')`).
const rxVar = /(\$dsVersion\s*=[^;\n]*?')(\d{8}-\d+)(')/g;

let changed = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipped.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    if (!/\.(php|html|js)$/.test(entry.name) || /\.min\./.test(entry.name)) continue;
    // Keep module-owned fallbacks consistent with their generated source.
    if (/\/(?:modules\/(?:sso-client\/SsoClient|traffic-guard\/TrafficPages)|src\/SsoClient)\.php$/.test(full)) continue;
    const text = fs.readFileSync(full, 'utf8');
    const bump = (m, head, v) => (v === version ? m : head + version);
    let next = text
      .replace(rxMinJs, '$1.min.js$2')
      .replace(rx, bump)
      .replace(rxFallback, bump)
      .replace(rxVar, (m, head, v, tail) => (v === version ? m : head + version + tail));
    if (/^php\/[^/]+\/(src|public)\//.test(path.relative(repoRoot, full).split(path.sep).join('/'))) {
      next = next.replace(rxOption, (m, head, v, tail) => (v === version ? m : head + version + tail));
    }
    if (next !== text) {
      changed++;
      console.log(`${dry ? 'would update' : 'updated'} ${path.relative(repoRoot, full)}`);
      if (!dry) fs.writeFileSync(full, next);
    }
  }
}
for (const p of platforms) if (fs.existsSync(path.join(repoRoot, p))) walk(path.join(repoRoot, p));
for (const p of platforms) {
  const target = path.join(repoRoot, p, 'modules/diagnostics-report/responsive-ds.json');
  const source = path.join(dsRoot, 'responsive-manifest.json');
  if (fs.existsSync(path.dirname(target)) && fs.existsSync(source) && !dry) fs.copyFileSync(source, target);
}
console.log(`${changed} fișiere ${dry ? 'de actualizat' : 'actualizate'} la DS ${version}.`);
