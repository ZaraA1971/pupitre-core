# Jacques Torregano — site + atelier (Cloudflare Pages)

Même socle que la Galerie Vittet : pages statiques, `/atelier` protégé, Functions, D1 + KV.

Avant de coder, lire `AVANT-DE-CODER.md`.

## Layout

| Path | Role |
|---|---|
| `index.html` | Diaporama d’accueil |
| `variables.css` | Couleurs, polices, légendes, grilles, carrousel, atelier |
| `portraits/` `reportages/` `reportage/` `biographie/` `contact/` `photo/` | Pages publiques |
| `en/` | Version UK des pages publiques |
| `atelier/` | CMS (Basic Auth) |
| `functions/` | `/api/photos`, API atelier, images KV |
| `wrangler.toml` | Projet Pages + bindings |

## Secrets

Ne pas committer le mot de passe. Secrets Pages : `ATELIER_USER` / `ATELIER_PASS`.

Les 10 photos de départ sont dans `../jacques-torregano-seed/` (hors dossier déployé). Semis :

```bash
python3 scripts/seed-photos.py
```

## Deploy

```bash
npx wrangler pages deploy . --project-name=jacques-torregano --branch=main
```
