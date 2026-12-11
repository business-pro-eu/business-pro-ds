#!/usr/bin/env node
/**
 * Generează assets/vendor/lucide/lucide.min.css din tools/lucide/icon-map.json,
 * tools/lucide/icons-src/*.svg (Lucide Icons, ISC) și tools/lucide/brands-src/*.svg.
 *
 * Fiecare pictogramă devine o mască CSS (stroke-width 1.75, viewBox 0 0 24 24)
 * redată în ::before cu currentColor, fără fonturi .woff2.
 * Suportă atât clasele canonice DS (.bp-icon--<nume>), cât și compatibilitatea
 * drop-in pentru clasele existente (.fa-solid.fa-<nume> și .fa-brands.fa-<nume>).
 */
const fs = require('fs');
const path = require('path');

const dsRoot = path.resolve(__dirname, '../..');
const mapData = JSON.parse(fs.readFileSync(path.join(__dirname, 'icon-map.json'), 'utf8'));
const iconsDir = path.join(__dirname, 'icons-src');
const brandsDir = path.join(__dirname, 'brands-src');
const outDir = path.join(dsRoot, 'assets/vendor/lucide');
const STROKE = '1.75';

function extractInner(file) {
  const svg = fs.readFileSync(file, 'utf8');
  const body = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return body
    .replace(/<path\s+stroke="none"\s+d="M0 0h24v24H0z"\s+fill="none"\s*\/>/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ \/>/g, '/>')
    .replace(/> </g, '><')
    .trim();
}

function toMaskUrl(inner) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='${STROKE}' stroke-linecap='round' stroke-linejoin='round'>${inner.replace(/"/g, "'")}</svg>`;
  return 'url("data:image/svg+xml,' + svg.replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E') + '")';
}

const byShape = new Map();
function register(key, file, selectors) {
  if (!fs.existsSync(file)) throw new Error(`Lipsește SVG: ${file}`);
  if (!byShape.has(key)) {
    byShape.set(key, { selectors: new Set(), mask: toMaskUrl(extractInner(file)) });
  }
  const bucket = byShape.get(key);
  selectors.forEach((s) => bucket.selectors.add(s));
}

const RESERVED_MODIFIERS = new Set(['sm', 'lg', 'xl', 'spin']);

for (const [faName, lucideName] of Object.entries(mapData.solid || {})) {
  const file = path.join(iconsDir, `${lucideName}.svg`);
  const sels = [`.fa-${faName}`];
  if (!RESERVED_MODIFIERS.has(lucideName)) sels.push(`.bp-icon--${lucideName}`);
  if (faName !== lucideName && !RESERVED_MODIFIERS.has(faName)) sels.push(`.bp-icon--${faName}`);
  register(`lucide:${lucideName}`, file, sels);
}

for (const [brandName, fileName] of Object.entries(mapData.brands || {})) {
  const file = path.join(brandsDir, `${fileName}.svg`);
  register(`brand:${fileName}`, file, [`.fa-${brandName}`, `.bp-icon--${fileName}`]);
}

const placeholderMask = toMaskUrl(extractInner(path.join(iconsDir, 'circle-dashed.svg')));

const baseCss = [
  '/* Lucide Icons (ISC) + 6 brand SVGs — generat de tools/lucide/generate-icons.js. Nu edita direct. */',
  `@keyframes bp-icon-spin{to{transform:rotate(360deg)}}`,
  `:is(.fa-solid,.fa-brands,.fas,.fab){display:inline-flex;align-items:center;justify-content:center;width:1em;height:1em;line-height:1;font-style:normal;vertical-align:middle;--bp-icon-mask:${placeholderMask}}`,
  `:is(.fa-solid,.fa-brands,.fas,.fab,.bp-icon[class*="bp-icon--"]:not(.bp-icon--sm,.bp-icon--lg,.bp-icon--xl,.bp-icon--spin))::before{content:"";display:block;width:100%;height:100%;background-color:currentColor;-webkit-mask:var(--bp-icon-mask) center/contain no-repeat;mask:var(--bp-icon-mask) center/contain no-repeat}`,
  `:is(.fa-spin,.bp-icon--spin){animation:bp-icon-spin .9s linear infinite}`,
  `@media (prefers-reduced-motion:reduce){:is(.fa-spin,.bp-icon--spin){animation:none}}`,
];

const shapeRules = [...byShape.values()].map(
  ({ selectors, mask }) => `${[...selectors].sort().join(',')}{--bp-icon-mask:${mask}}`
);

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'lucide.min.css');
fs.writeFileSync(outFile, baseCss.join('\n') + '\n' + shapeRules.join('\n') + '\n');
const kb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Generated ${path.relative(dsRoot, outFile)} (${kb} KB): ${byShape.size} forme.`);
