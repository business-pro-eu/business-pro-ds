// MapLibre GL JS 6 se distribuie doar ca modul ES. Acest fișier păstrează globala `maplibregl`
// pentru scripturile clasice; se încarcă înaintea lor (modulele și `defer` rulează în ordinea din pagină).
import * as maplibregl from './maplibre-gl.mjs';
window.maplibregl = maplibregl;
