# Jacques Torregano — site + atelier (Cloudflare Pages)

Même socle que la Galerie Vittet : pages statiques, `/atelier` protégé, Functions, D1 + KV.

## Layout

| Path | Role |
|---|---|
| `index.html` | Diaporama d’accueil |
| `portraits/` `reportages/` `biographie/` `contact/` | Pages publiques |
| `atelier/` | CMS (Basic Auth) |
| `functions/` | `/api/photos`, API atelier, images KV |
| `wrangler.toml` | Projet Pages + bindings |

## Secrets

Ne pas committer le mot de passe. Secrets Pages : `ATELIER_USER` / `ATELIER_PASS`.

## Deploy

```bash
npx wrangler pages deploy . --project-name=jacques-torregano --branch=main
```
