#!/usr/bin/env node

/**
 * Generează variantele minificate business-pro.min.js și theme.min.js folosind esbuild.
 * Fișierele sursă (.js) rămân nemodificate pentru debug/diff.
 *
 * Rulare: node tools/generate-js-bundle.js
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const dsRoot = path.resolve(__dirname, '..');
const jsRoot = path.join(dsRoot, 'assets/js');
const version = fs.readFileSync(path.join(dsRoot, 'VERSION'), 'utf8').trim();
const env = { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ''}` };

const targets = [
  ['business-pro.js', 'business-pro.min.js'],
  ['theme.js', 'theme.min.js'],
];

for (const [srcName, dstName] of targets) {
  const srcPath = path.join(jsRoot, srcName);
  const dstPath = path.join(jsRoot, dstName);
  const res = spawnSync(
    'npx',
    [
      '-y',
      'esbuild',
      srcPath,
      '--minify',
      '--target=es2020',
      `--banner:js=/* Business PRO DS ${version} — generat de tools/generate-js-bundle.js */`,
      `--outfile=${dstPath}`,
    ],
    { encoding: 'utf8', env }
  );
  if (res.status !== 0) {
    throw new Error(`esbuild a eșuat pentru ${srcName}: ${res.stderr || res.stdout}`);
  }
  const srcKb = (fs.statSync(srcPath).size / 1024).toFixed(1);
  const dstKb = (fs.statSync(dstPath).size / 1024).toFixed(1);
  console.log(`Generated assets/js/${dstName} (${srcKb}KB -> ${dstKb}KB) for DS ${version}.`);
}
