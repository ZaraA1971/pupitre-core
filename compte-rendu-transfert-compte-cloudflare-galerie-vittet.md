# Transfert Galerie Vittet → compte Cloudflare dédié

**Statut : en pause — secret Cursor non fourni**

## Cible
- Email: vittet.claude@yahoo.fr
- Account ID: `485af5da677b9be3c881813bc01b9ee8`
- Dashboard: https://dash.cloudflare.com/485af5da677b9be3c881813bc01b9ee8/home

## Token
- Nom dashboard : **Galerie Vittet-Wrangler** (créé)
- Secret Cursor `CLOUDFLARE_VITTET_API_TOKEN` : passé / non injecté dans l’environnement agent
- Déploiements actuels : compte Emmanuel uniquement

## Suite possible
Réintroduire le secret d’environnement Cursor `CLOUDFLARE_VITTET_API_TOKEN` (sans le coller dans le chat), puis relancer la migration D1/KV/Pages.

## Source Emmanuel (intact)
- https://galerie-vittet-preview.pages.dev/
- https://atelier-kv-preview.galerie-vittet-preview.pages.dev/
