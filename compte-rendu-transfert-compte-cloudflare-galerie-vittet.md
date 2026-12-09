# Transfert Galerie Vittet → compte Cloudflare dédié

**Statut : jeton créé — attente secret Cursor**

## Cible
- Email: vittet.claude@yahoo.fr
- Account ID: `485af5da677b9be3c881813bc01b9ee8`
- Dashboard: https://dash.cloudflare.com/485af5da677b9be3c881813bc01b9ee8/home

## Token
- Nom dashboard : **Galerie Vittet-Wrangler**
- Secret Cursor requis : `CLOUDFLARE_VITTET_API_TOKEN` (ne pas coller dans le chat)
- Optionnel : `CLOUDFLARE_VITTET_ACCOUNT_ID` = `485af5da677b9be3c881813bc01b9ee8`
- Wrangler / `CLOUDFLARE_API_TOKEN` actuel = Compte Emmanuel — non utilisé pour provisionner Vittet

## Prêt dès secret injecté
- D1 dump + schema, inventaire KV, arbres sync, migration Pages/D1/KV sur le compte Vittet
- Source Emmanuel laissée intacte jusqu’à bascule DNS / URLs

## Source Emmanuel (intact)
- https://galerie-vittet-preview.pages.dev/
- https://atelier-kv-preview.galerie-vittet-preview.pages.dev/
