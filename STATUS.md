# Galerie Vittet — statut prod

**Prod :** https://galerie-vittet.pages.dev/ (compte Cloudflare Vittet)

## cleanup14 — nettoyage consciencieux (2026-12-10)

- Front : plus de légendes hero fantômes ; plus de chemin `carousel_image` public
- API publique v3 : payload encore allégé ; clé cache partagée avec bust atelier
- Internes non exportés (`stampNow`, `workCaption`, helpers image…)
- Tombstone `data/oeuvres.json` + `.docx` mode d’emploi retirés
- `STATUS` allégé ; historique dans `STATUS.archive.md` / compte-rendus
- Cache `?v=20261210-cleanup14`
- Deploy main `6c1305fd`

## Derniers déploiements perf (résumé)

- perf6 : minify `main.js` au sync (~82→52 Ko)
- perf5 : JSON compact, preload DM Sans seul, `_headers`
- perf4 : `/api/oeuvres` sans ALTER + Cache API (~1,5 s → ~50–150 ms)

## Contrat Atelier ↔ front

- Atelier : `/atelier/api/*` + `listWorks` / schéma complet (inchangé)
- Front : `GET /api/oeuvres` (exposed only, payload compact)
- Crop carousel / une : atelier only ; hero public = web (ou une section)

