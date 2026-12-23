# MapLibre GL JS (vendor)

Copia neschimbată a bibliotecii **MapLibre GL JS v6.23.1** din pachetul npm `maplibre-gl` (licență BSD 3-Clause, `LICENSE.txt`).

- Fișiere din bibliotecă: `maplibre-gl.mjs`, `maplibre-gl-worker.mjs`, `maplibre-gl.css`. Nu intră în `business-pro.bundle.css`: se încarcă doar pe paginile cu hartă.
- `maplibre-global.mjs` (al nostru) expune globala `maplibregl`: de la v6 biblioteca este doar modul ES, fără `maplibre-gl.js`.
- Aspectul în DS-ul Business PRO: `.bp-interactive-map` (cadrul hărții, popup-ul și controalele) din `advanced.css`.
- Încărcare, înaintea scripturilor `defer` care folosesc harta:
  `<link rel="stylesheet" href=".../assets/vendor/maplibre-6.23.1/maplibre-gl.css">` și
  `<script type="module" src=".../assets/vendor/maplibre-6.23.1/maplibre-global.mjs"></script>`
- CSP pe o pagină de pe alt domeniu: `script-src` **și** `worker-src` trebuie să permită originea DS (worker-src și `blob:`). Fără `worker-src` harta rămâne goală („Worker failed to load”).
- Cere WebGL2.
- La actualizare se face un folder nou `maplibre-<versiune>` (fără `?v=`: modulele se importă între ele).
