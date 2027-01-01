# Vigie — erreurs d’outil

Date : 2026-12-31  
Hôte : `rag-server-EL`

## Demande

Quand le nom du calendrier était faux, Vigie a mal dit l’erreur. Il faut un module central pour les erreurs.

## Ce qui s’était passé

- Elle avait bien vu que le calendrier « Personnel » n’existait pas.
- Ensuite la réponse a été remplacée par « Ce n’est pas fait. »
- Le vrai motif n’était plus dit.

## Ce qui a été fait

- Les erreurs d’outil passent par un seul endroit.
- Si le tour s’arrête, elle dit ce que l’outil a vraiment répondu.
- Un nom de calendrier inconnu montre les calendriers qui existent.
- Rien n’est écrit dans iCloud dans ce cas.

## Vérification

- Un faux nom « Personnel » n’écrit rien.
- La réponse dit que ce calendrier n’existe pas, et nomme ceux qui existent.
- Le fil réel n’a pas reçu cet essai.
- Les deux services ont été redémarrés.

## Encore ouvert

- Les trois alertes Five de ce matin restent à fermer, seulement si on le demande.
- La demande d’étude sur le terminal et le scan reste en attente d’information.
