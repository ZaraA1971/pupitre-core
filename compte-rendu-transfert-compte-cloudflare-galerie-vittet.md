# Transfert Galerie Vittet → compte Cloudflare dédié

**Statut : copie en ligne. L’ancien site n’a pas été modifié.**

## Cible
- Email: vittet.claude@yahoo.fr
- Account ID: `485af5da677b9be3c881813bc01b9ee8`
- Dashboard: https://dash.cloudflare.com/485af5da677b9be3c881813bc01b9ee8/home

## Fait
- Lecture seule du compte Emmanuel, puis copie sur le compte Vittet.
- La première copie venait d’une version trop ancienne. Elle a été remplacée par la version du 9 décembre 2026 (`softgrid1`), celle en ligne sur l’ancien site.
- 114 œuvres (101 visibles, 11 dans le carousel) et 347 images.

## Source Emmanuel (intact)
- https://galerie-vittet-preview.pages.dev/
- https://atelier-kv-preview.galerie-vittet-preview.pages.dev/
- Projet `galerie-vittet-preview` inchangé.

## Nouvelles URLs
- https://galerie-vittet.pages.dev/
- Atelier : https://galerie-vittet.pages.dev/atelier/
- D1 `galerie-vittet-oeuvres` `65960b4e-5a4c-465f-9a38-49d8f9a8c28c`
- KV `galerie-vittet-images` `ce76b59ee0ce498eabd7ad7cf1dfd20d`

## Règle
Depuis le 9 décembre 2026, on ne modifie plus que https://galerie-vittet.pages.dev/. L’ancien site reste en place, sans nouveaux changements.

## Fait ensuite
- Le mot de passe de l’atelier est en place. Il n’est écrit nulle part dans les fichiers.
- Aucun nom de domaine à basculer : les deux comptes n’ont pas de zone DNS.
- Le site https://galerie-vittet.pages.dev/ est celui qu’on garde. L’ancien site n’a pas été touché.
