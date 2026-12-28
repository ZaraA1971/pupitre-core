# Vigie sans infos — recentrage surveillance

Date : 2026-12-28  
Hôte : `rag-server-EL`

## Demande

Supprimer les infos Vigie. Recentrer Vigie sur un rôle : surveiller tous les process de nos outils.

## Ce qui a été fait

- Plus de bulletin `[Info]` : les news ne sont plus acceptées ni envoyées.
- File d’attente des news vidée sans envoi (47 634 éléments).
- Le refresh Dash continue ; il n’envoie plus les news à Vigie.
- Les alertes process, le suivi d’outils et le calendrier restent.
- Rôle affiché : surveiller les process. Plus de présentation d’actu.

## Vérification

- Tests infos désactivées et ingress : OK sur la copie de qualif et sur le hub.
- Hub redémarré, santé OK.
- Une news poussée est refusée ; aucune news en file.
- Préférence infos : éteinte.

Sauvegardes hub : `backups/drop-infos-20261228T190927Z`.
