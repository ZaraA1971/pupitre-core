# Vigie — identifiants des incidents

Date : 2027-01-01  
Hôte : `rag-server-EL`

## Demande

Vigie ne voyait pas les identifiants des incidents. Il faut les lui donner, tout le temps.

## Pourquoi elle ne les voyait pas

- Les alertes de mission, comme Dash admin, partaient sans identifiant.
- L’identifiant était créé après l’envoi de l’alerte.
- Dans le chat, le texte relu ne contenait donc pas de référence.
- Le contexte sous ses yeux ne listait que trois incidents de la file, et pas les incidents de mission.

## Ce qui a été fait

- Chaque alerte de mission porte maintenant l’identifiant de l’incident.
- L’incident est créé avant l’envoi de l’alerte.
- À chaque tour, Vigie voit tous les incidents ouverts, avec leur identifiant.
- Cela vaut pour le chat, les lots, et le retour de Cursor.
- Un lot d’alerte garde aussi l’identifiant dans les faits sous ses yeux.

## Vérification

- Les contrôles dédiés passent.
- Le contexte réel montre les trois incidents Five encore ouverts, avec `6b93b3c6`, `50a0dac7` et `a268afbd`.
- Il montre aussi l’incident Dash admin encore ouvert, `i-5de3f6b0`.
- Les services du hub et du chat ont été redémarrés.
- Le code est dans le dépôt Vigie, commit `6a1112a`.

## Encore ouvert

- Les trois alertes Five du matin restent ouvertes. Elles ne sont pas fermées.
- L’incident Dash admin `i-5de3f6b0` reste ouvert.
- La demande d’étude sur le terminal et le scan reste en attente d’information.
