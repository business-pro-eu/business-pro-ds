#!/usr/bin/env node
// Minimal zero-dependency production builder + self-check for ds/next
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
mkdirSync(dist, { recursive: true });

function minifyCss(css) {
  // Never strip whitespace before ':' (would break descendant pseudo-classes like '.bp-root :where(...)')
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function minifyJs(js) {
  // Strip block comments and full-line comments safely without touching URLs/strings
  return js
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^[ \t]*\/\/.*$/gm, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/^[ \t]+/gm, '')
    .trim();
}

function sri(buf) {
  return 'sha256-' + createHash('sha256').update(buf).digest('base64');
}

const cssParts = [
  readFileSync(path.join(root, 'vendor/fontawesome/css/fontawesome.subset.min.css'), 'utf8')
    .replace(/\.\.\/webfonts\//g, './webfonts/'),
  readFileSync(path.join(root, 'css/tokens.css'), 'utf8'),
  readFileSync(path.join(root, 'css/foundation.css'), 'utf8'),
  readFileSync(path.join(root, 'css/components.css'), 'utf8'),
  readFileSync(path.join(root, 'css/patterns.css'), 'utf8'),
  readFileSync(path.join(root, 'css/compat.css'), 'utf8'),
];

// Keep dist/ self-contained with all woff2 webfonts next to bp.min.css
const srcFonts = path.join(root, 'vendor/fontawesome/webfonts');
const distFonts = path.join(dist, 'webfonts');
mkdirSync(distFonts, { recursive: true });
for (const f of readdirSync(srcFonts)) {
  if (f.endsWith('.woff2')) copyFileSync(path.join(srcFonts, f), path.join(distFonts, f));
}

const cssMin = minifyCss(cssParts.join('\n'));
const jsMin = minifyJs(readFileSync(path.join(root, 'js/bp.js'), 'utf8'));
const themeMin = minifyJs(readFileSync(path.join(root, 'js/theme.js'), 'utf8'));

// Self-check assertions: balanced CSS braces, preserved descendant :where(), valid JS syntax
const openBraces = (cssMin.match(/\{/g) || []).length;
const closeBraces = (cssMin.match(/\}/g) || []).length;
assert.equal(openBraces, closeBraces, `Unbalanced CSS braces: {=${openBraces} }=${closeBraces}`);
assert.ok(cssMin.includes('.bp-root :where('), 'Descendant :where() selector must keep leading space');
new Function(jsMin);
new Function(themeMin);

const cssPath = path.join(dist, 'bp.min.css');
const jsPath = path.join(dist, 'bp.min.js');
const themePath = path.join(dist, 'theme.min.js');
writeFileSync(cssPath, cssMin + '\n');
writeFileSync(jsPath, jsMin + '\n');
writeFileSync(themePath, themeMin + '\n');

const cssBuf = readFileSync(cssPath);
const jsBuf = readFileSync(jsPath);
const themeBuf = readFileSync(themePath);
const manifest = {
  name: 'business-pro-ds-next',
  version: '2.0.0-next',
  builtAt: new Date().toISOString(),
  containerMaxWidth: '1280px',
  files: {
    'dist/bp.min.css': {
      bytes: cssBuf.length,
      gzipBytes: gzipSync(cssBuf).length,
      integrity: sri(cssBuf),
    },
    'dist/bp.min.js': {
      bytes: jsBuf.length,
      gzipBytes: gzipSync(jsBuf).length,
      integrity: sri(jsBuf),
    },
    'dist/theme.min.js': {
      bytes: themeBuf.length,
      gzipBytes: gzipSync(themeBuf).length,
      integrity: sri(themeBuf),
    },
  },
};

const manifestPath = path.join(dist, 'manifest.json');
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

// Verify manifest hashes match written files
const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
assert.equal(parsed.files['dist/bp.min.css'].integrity, sri(cssBuf));
assert.equal(parsed.files['dist/bp.min.js'].integrity, sri(jsBuf));
assert.equal(parsed.files['dist/theme.min.js'].integrity, sri(themeBuf));

console.log(
  `Built ds/next/dist:\n` +
  `  bp.min.css:   ${(cssBuf.length / 1024).toFixed(1)} KB (${(manifest.files['dist/bp.min.css'].gzipBytes / 1024).toFixed(1)} KB gzip)\n` +
  `  bp.min.js:    ${(jsBuf.length / 1024).toFixed(1)} KB (${(manifest.files['dist/bp.min.js'].gzipBytes / 1024).toFixed(1)} KB gzip)\n` +
  `  theme.min.js: ${(themeBuf.length / 1024).toFixed(1)} KB (${(manifest.files['dist/theme.min.js'].gzipBytes / 1024).toFixed(1)} KB gzip)\n` +
  `  manifest.json OK`
);
