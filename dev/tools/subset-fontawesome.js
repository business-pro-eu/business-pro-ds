#!/usr/bin/env node

/**
 * Generează subseturi Font Awesome Free 7 (.woff2 + CSS) conținând exclusiv
 * pictogramele folosite în DS, module și platformele consumatoare.
 * Păstrează fonturile originale neatinse ca sursă pentru regenerări ulterioare.
 *
 * Rulare: node tools/subset-fontawesome.js
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const dsRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(dsRoot, '../..');
const faCssDir = path.join(dsRoot, 'assets/vendor/fontawesome/css');
const faFontsDir = path.join(dsRoot, 'assets/vendor/fontawesome/webfonts');

const scanRoots = [
  'ds/dev',
  'php/crm',
  'php/profit',
  'php/fleet',
  'php/domain-tools',
  'php/family-hub',
  'php/pusculita',
  'php/idp',
  'php/bookings',
  'php/accounting',
  'php/store',
  'modules',
];

const skipDirs = new Set([
  'node_modules',
  '.git',
  'vendor',
  'graphify-out',
  'database',
  'storage',
  'logs',
  'uploads',
  '_tabler',
  'dist',
  'build',
  'cache',
  'imports',
  'mockups',
]);

const usedNames = new Set();

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(php|html|js|css|tpl|svg|md|astro|ts|tsx)$/.test(entry.name)) continue;
    if (/\.bundle\./.test(entry.name) || /\.subset\./.test(entry.name)) continue;
    const text = fs.readFileSync(full, 'utf8');
    for (const match of text.matchAll(/\bfa-([a-z0-9-]+)\b/g)) {
      usedNames.add(match[1]);
    }
  }
}

for (const rel of scanRoots) {
  walk(path.join(repoRoot, rel));
}

function splitGlyphRules(css) {
  const glyphRx = /((?:\.fa-[a-z0-9-]+(?:,\.fa-[a-z0-9-]+)*))\{--fa:"\\([0-9a-fA-F]+)"\}/g;
  let firstIndex = -1;
  const matchedRules = [];
  const unicodes = new Set();

  for (const m of css.matchAll(glyphRx)) {
    if (firstIndex === -1) firstIndex = m.index;
    const selectors = m[1].split(',');
    const hex = m[2].toUpperCase();
    const matchedSelectors = selectors.filter((sel) => usedNames.has(sel.slice(4)));
    if (matchedSelectors.length > 0) {
      matchedRules.push(`${matchedSelectors.join(',')}{--fa:"\\${m[2]}"}`);
      unicodes.add(`U+${hex}`);
    }
  }

  const prefix = firstIndex === -1 ? css : css.slice(0, firstIndex);
  return { prefix, matchedRules, unicodes };
}

const faCoreCss = fs.readFileSync(path.join(faCssDir, 'fontawesome.min.css'), 'utf8');
const faSolidCss = fs.readFileSync(path.join(faCssDir, 'solid.min.css'), 'utf8');
const faBrandsCss = fs.readFileSync(path.join(faCssDir, 'brands.min.css'), 'utf8');

const solid = splitGlyphRules(faCoreCss);
const brands = splitGlyphRules(faBrandsCss);

function runSubset(srcFont, dstFont, unicodes) {
  const unicodeList = [...unicodes].sort().join(',');
  const env = { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ''}` };
  const args = [
    srcFont,
    `--output-file=${dstFont}`,
    '--flavor=woff2',
    `--unicodes=${unicodeList}`,
    '--layout-features=*',
  ];
  let result = spawnSync('pyftsubset', args, { encoding: 'utf8', env });
  if (result.status !== 0) {
    result = spawnSync('uvx', ['--from', 'fonttools[woff]', 'pyftsubset', ...args], { encoding: 'utf8', env });
  }
  if (result.status !== 0) {
    throw new Error(`pyftsubset a eșuat pentru ${path.basename(srcFont)}: ${result.stderr || result.stdout}`);
  }
}

const solidSrc = path.join(faFontsDir, 'fa-solid-900.woff2');
const solidDst = path.join(faFontsDir, 'fa-solid-900.subset.woff2');
const brandsSrc = path.join(faFontsDir, 'fa-brands-400.woff2');
const brandsDst = path.join(faFontsDir, 'fa-brands-400.subset.woff2');

runSubset(solidSrc, solidDst, solid.unicodes);
runSubset(brandsSrc, brandsDst, brands.unicodes);

const solidFaceCss = faSolidCss.replace(
  /url\(\.\.\/webfonts\/fa-solid-900\.woff2\)/g,
  'url(../webfonts/fa-solid-900.subset.woff2) format("woff2"),url(../webfonts/fa-solid-900.woff2) format("woff2")'
);
const brandsFaceCss = brands.prefix.replace(
  /url\(\.\.\/webfonts\/fa-brands-400\.woff2\)/g,
  'url(../webfonts/fa-brands-400.subset.woff2) format("woff2"),url(../webfonts/fa-brands-400.woff2) format("woff2")'
);

const subsetCss = [
  `/* Font Awesome Free 7.2.0 subset (${solid.unicodes.size} solid, ${brands.unicodes.size} brands) — generat de tools/subset-fontawesome.js */`,
  solid.prefix.trim(),
  solidFaceCss.trim(),
  brandsFaceCss.trim(),
  ...solid.matchedRules,
  ...brands.matchedRules,
].join('\n');

const outCssPath = path.join(faCssDir, 'fontawesome.subset.min.css');
fs.writeFileSync(outCssPath, `${subsetCss}\n`);

const kb = (file) => (fs.statSync(file).size / 1024).toFixed(1);
console.log(
  `Subset FA generat: ${solid.unicodes.size} solid (${kb(solidSrc)}KB -> ${kb(solidDst)}KB), `
  + `${brands.unicodes.size} brands (${kb(brandsSrc)}KB -> ${kb(brandsDst)}KB), `
  + `CSS ${kb(outCssPath)}KB.`
);
