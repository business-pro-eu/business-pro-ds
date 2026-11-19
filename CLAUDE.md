# Reguli de proiect (ds)


## Commit după fiecare sarcină (obligatoriu)
Regulă pentru orice asistent AI (Claude, ChatGPT/Codex, Gemini) care lucrează în acest repo.

- La finalul **fiecărei sarcini încheiate** (cod, markup, configurație versionată, documentație) faci `git commit` în repo-ul respectiv, **înainte** să spui că ai terminat. Nu lăsa modificări necomise între sarcini.
- Un commit per sarcină logică, cu mesaj clar în română: ce s-a schimbat și de ce. Nu amesteca sarcini diferite într-un commit.
- Doar commit local. **Nu face `git push`** fără cerere explicită.
- Fiecare platformă e un repo separat (`ds`, `crm`, `profit`, `fleet`, `domain-tools`, `pusculita`, `bookings`). Dacă o sarcină atinge mai multe (de exemplu DS + o platformă), comiți în fiecare repo separat.
- Nu comite secrete sau date de rulare: `config.php`, `.env*`, `secrets/`, `data/`, `logs/`, `uploads/`, cache-uri, arhive (`.zip`), dump-uri. Dacă apare un fișier nou de acest fel, adaugă-l în `.gitignore` sau întreabă.
- Nu folosi `--no-verify`. Dacă hook-ul `pre-commit` (verificarea DS) blochează, raportează încălcarea. Ocolirea e permisă doar la cererea explicită a utilizatorului, iar motivul se scrie în mesajul commit-ului.
- Înainte să închei sarcina verifică: `git status` fără modificări necomise (în afara fișierelor excluse intenționat) și `git log -1` arată commit-ul tău.

## Surse modulare (`ds/dev/src/`)
- Sursa de adevăr pentru CSS și JS este în `ds/dev/src/`:
  - `src/css/core/` (`tokens.css`, `foundation.css`, `documents.css`)
  - `src/css/components/` (`01-*.css` … `10-*.css`)
  - `src/css/advanced/` (`01-*.css` … `08-*.css`)
  - `src/js/business-pro/` (`01-*.js` … `07-*.js`) și `src/js/theme.js`
- Nu edita direct fișierele asamblate din `ds/dev/assets/css/*.css` sau `ds/dev/assets/js/{business-pro,theme}.js` — editează modulele din `ds/dev/src/` și rulează `generate-css-bundle.js` + `generate-js-bundle.js`.

## Publicare versiune DS și sincronizare consumatori (obligatoriu la fiecare modificare DS)
După orice modificare în `ds/dev` (CSS, JS, fonturi, token-uri):
1. Crește versiunea în `ds/dev/VERSION` (și referințele `?v=` din `ds/dev/assets/css/business-pro.css` și `ds/dev/index.html`).
2. Regenerează artefactele: `node tools/subset-fontawesome.js` (dacă s-au schimbat iconițe), `node tools/generate-css-bundle.js`, `node tools/generate-js-bundle.js`, `node tools/generate-manifest.js`.
3. Rulează `node tools/sync-consumers.js` (aliniază versiunea și `business-pro.min.js` / `theme.min.js` în toate platformele PHP).
4. Comite local în `ds` și separat în fiecare repo consumator modificat (fără `git push`).
