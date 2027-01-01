# Vigie — adresse Dash admin

Date : 2027-01-01  
Hôte : `rag-server-EL`

## Demande

Ne plus utiliser l’ancienne adresse de Dash admin.

## Ce qui se passait

- L’ancienne adresse renvoie vers la page d’administration RSS.
- Cette page s’ouvre.
- Le contrôle de Vigie s’arrêtait au renvoi, et croyait à une panne.

## Ce qui a été fait

- Le contrôle de Dash admin vise maintenant la page qui s’ouvre.
- L’ancienne adresse n’est plus utilisée pour ce contrôle.
- Les fichiers Dash restent à leur place sur la machine. Ce n’est pas l’adresse web.

## Vérification

- La nouvelle page répond.
- Après le changement, le contrôle dit que Dash admin répond.
- Les services du hub et du chat ont été redémarrés.

## Encore ouvert

- Les trois alertes Five encore ouvertes ne sont pas fermées.
- La demande d’étude sur le terminal et le scan reste en attente d’information.
