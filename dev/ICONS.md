# Pictograme

Setul oficial al Design System-ului este **Lucide Icons** (`stroke-width: 1.75`, `viewBox="0 0 24 24"`, licență ISC) + 6 pictograme de brand (`apple`, `google`, `shopify`, `waze`, `whatsapp`, `wordpress`), randate ca măști CSS (`currentColor`) din `assets/vendor/lucide/lucide.min.css` — fără fonturi `.woff2`.

```html
<!-- Sintaxă canonică DS (recomandată pentru cod nou) -->
<i class="bp-icon bp-icon--trash-2" aria-hidden="true"></i>
<i class="bp-icon bp-icon--brand-whatsapp" aria-hidden="true"></i>

<!-- Compatibilitate drop-in pentru clasele existente în platforme -->
<i class="bp-icon fa-solid fa-trash-can" aria-hidden="true"></i>
<i class="bp-icon fa-brands fa-whatsapp" aria-hidden="true"></i>
```

- **Dimensiuni:** implicit `14×14px` (`0.875rem`), `bp-icon--sm` (`12px`), `bp-icon--lg` (`24px`), `bp-icon--xl` (`32px`).
- **Rotire:** `bp-icon--spin` (sau `fa-spin`).
- **Butoane doar cu pictogramă:** `bp-icon-button` (vezi `DS-COMPONENT-INVENTORY.md`).
- **Adăugare pictogramă nouă:** copiază SVG-ul Lucide în `tools/lucide/icons-src/`, adaugă intrarea în `tools/lucide/icon-map.json`, apoi rulează `node tools/lucide/generate-icons.js` și `node tools/generate-css-bundle.js`.
- Un nume nemapat se afișează ca cerc punctat (`circle-dashed`), ca semnal vizibil imediat.
