#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const files = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) walk(file);
    else if (/\.(css|js)$/.test(item.name)) files.push(path.relative(root, file));
  }
}
walk(path.join(root, 'src'));
files.sort();
const hash = names => {
  const digest = crypto.createHash('sha256');
  for (const name of [...names].sort()) digest.update(name + '\0').update(fs.readFileSync(path.join(root, name)));
  return digest.digest('hex');
};
// Anything not assigned to an individual component is a shared dependency. A shared change invalidates every result.
const groups = {
  select: ['src/css/components/05-forms-selects-menus.css', 'src/js/business-pro/02-select-and-theme.js', 'src/js/business-pro/03-dropdowns-portal.js', 'src/js/business-pro/04-filters-combobox-select.js'],
  input: ['src/css/components/05-forms-selects-menus.css', 'src/js/business-pro/07-toasts-otp-inputs.js'],
  modal: ['src/css/components/08-modals-progress-toasts.css', 'src/js/business-pro/06-dialogs-panels-events.js'],
  table: ['src/css/components/07-tables-cards-mobile.css', 'src/js/business-pro/05-mobile-nav-tables-observer.js'],
  navigation: ['src/css/components/01-icons-header-nav.css', 'src/js/business-pro/03-dropdowns-portal.js', 'src/js/business-pro/05-mobile-nav-tables-observer.js'],
};
const assigned = new Set(Object.values(groups).flat());
const dependencies = { 'ds:base': hash(files.filter(file => !assigned.has(file) || file.endsWith('.js'))), 'ds:all': hash(files) };
for (const [name, names] of Object.entries(groups)) dependencies['ds:' + name] = hash(names);
const breakpoints = new Set();
for (const file of files.filter(name => name.endsWith('.css'))) {
  for (const query of fs.readFileSync(path.join(root, file), 'utf8').matchAll(/@(?:media|container)\b([^{}]+)\{/g)) {
    for (const match of query[1].matchAll(/(?:min-width|max-width|width)\s*(?::|[<>]=?)\s*(\d+(?:\.\d+)?)(px|rem|em)/g)) {
      const width = Math.round(Number(match[1]) * (match[2] === 'px' ? 1 : 16));
      if (width >= 280 && width <= 3840) breakpoints.add(width);
    }
  }
}
const widths = [...breakpoints].sort((a, b) => a - b);
dependencies['ds:breakpoints'] = crypto.createHash('sha256').update(JSON.stringify(widths)).digest('hex');
fs.writeFileSync(path.join(root, 'responsive-manifest.json'), JSON.stringify({ schema: 1, version: fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim(), dependencies, root_font_px: 16, breakpoints: widths }, null, 2) + '\n');
console.log('Generated responsive-manifest.json (component fingerprints).');
