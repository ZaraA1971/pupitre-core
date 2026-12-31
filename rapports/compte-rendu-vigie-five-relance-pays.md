# Five — relancer un pays sans risque

Date : 2026-12-31  
Hôte : `rag-server-EL`

## Demande

Il faut une procédure sûre pour relancer un pays qui n’a pas abouti. Puis tester sur l’Italie.

## Ce qui a été fait

- On regarde d’abord. Rien n’est écrit tant qu’on n’a pas dit oui.
- On relance un seul pays.
- On refuse si l’édition du jour est déjà là.
- On refuse si le pays tourne déjà.
- On refuse si le matin peut encore réessayer tout seul.
- On laisse l’édition d’avant tant que la nouvelle n’est pas prête.
- Si la relance rate, l’édition d’avant reste.
- Deux relances au plus par pays et par jour.
- Les autres pays ne bougent pas.
- L’Italie a été relancée une fois, à la demande.

## Vérification

- Les essais prévus ont tenu.
- Avant la relance, l’Italie pouvait partir. Rien n’était écrit.
- La France a été refusée : son édition du jour est déjà là.
- La relance d’Italie a commencé. L’écriture a encore été refusée : deux textes trop courts.
- L’Italie a encore l’édition d’hier.
- France, Allemagne, Espagne et Royaume-Uni ont gardé l’édition du jour.
- Le message du jour déjà parti n’a pas été renvoyé.
- Une deuxième relance reste possible, seulement si on le demande.
- Les trois alertes de ce matin restent ouvertes.
- Le fil réel n’a pas été écrit pendant cet essai.

## Encore ouvert

- Relancer l’Italie une deuxième fois seulement si on le demande.
- Les trois alertes Five de ce matin restent à fermer, seulement si on le demande.
- La demande d’étude sur le terminal et le scan reste en attente d’information.
