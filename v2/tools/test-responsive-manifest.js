#!/usr/bin/env node
'use strict';
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path'); const assert = require('node:assert/strict'); const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'responsive-ds-'));
try {
  fs.cpSync(path.join(root, 'src'), path.join(dir, 'src'), { recursive: true }); fs.mkdirSync(path.join(dir, 'tools'));
  fs.copyFileSync(path.join(root, 'tools/generate-responsive-manifest.js'), path.join(dir, 'tools/generate-responsive-manifest.js'));
  fs.writeFileSync(path.join(dir, 'VERSION'), 'test-1');
  const build = () => { execFileSync(process.execPath, [path.join(dir, 'tools/generate-responsive-manifest.js')]); return JSON.parse(fs.readFileSync(path.join(dir, 'responsive-manifest.json'), 'utf8')); };
  const a = build(); assert(a.breakpoints.includes(768) && a.breakpoints.includes(1024), 'rem media queries become CSS pixel test boundaries'); fs.appendFileSync(path.join(dir, 'src/css/components/05-forms-selects-menus.css'), '\n/* QA correction */'); const b = build();
  assert.notEqual(a.dependencies['ds:select'], b.dependencies['ds:select']); assert.notEqual(a.dependencies['ds:input'], b.dependencies['ds:input']);
  assert.equal(a.dependencies['ds:table'], b.dependencies['ds:table']); assert.equal(a.dependencies['ds:base'], b.dependencies['ds:base']);
  fs.appendFileSync(path.join(dir, 'src/js/business-pro/01-dom-helpers.js'), '\n// Shared runtime correction'); const c = build();
  assert.notEqual(b.dependencies['ds:base'], c.dependencies['ds:base']);
  fs.writeFileSync(path.join(dir, 'VERSION'), 'test-2'); const d = build(); assert.deepEqual(c.dependencies, d.dependencies);
  console.log('OK: component-specific CSS, shared runtime and version-only fingerprint behaviour');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
