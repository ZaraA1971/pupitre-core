# Vigie — lire et rapporter tous les processus

Date : 2026-12-28  
Hôte : `rag-server-EL`

## Demande

Compléter ce que Vigie doit recevoir, pour qu’elle puisse tout lire et rapporter.

## Ce qui manquait

Elle ne recevait pas le tableau des processus.  
Plusieurs services en marche n’étaient pas sur sa carte.  
Deux travaux étaient déjà en échec, sans qu’elle le voie.

## Ce qui a été fait

- Les processus manquants sont sur sa carte.
- À chaque tour, elle reçoit un tableau court : combien de processus, et lesquels sont à regarder.
- Elle peut lire un service, un travail planifié, ou le journal.
- Un échec nouveau lui est maintenant signalé.
- Le journal Dash lu est le journal réel.

## Vérification

- Elle a lu BubbleBeats : actif.
- Elle a vu l’échec des certificats.
- Elle a lu l’ensemble : 47 processus, deux points à regarder, l’audit de sécurité GEO et les certificats.

## Encore ouvert

- Le renouvellement des certificats a échoué.
- L’audit de sécurité GEO a échoué.
