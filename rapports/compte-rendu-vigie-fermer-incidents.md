# Vigie — fermer sa file

Date : 2026-12-28  
Hôte : `rag-server-EL`

## Demande

Vigie doit pouvoir fermer les incidents, sans qu’on le lui interdise.  
Sur son propre service, elle a les droits d’admin.

## Ce qui a été fait

- Le moteur laissait déjà fermer un incident nommé, sans oui.
- La consigne disait d’agir seulement si on le demandait. C’est levé pour sa file.
- Elle ferme un incident sans oui.
- Sans référence, elle ne devine pas : plusieurs alertes peuvent être ouvertes.
- Le moteur ne ferme toujours pas à sa place.

## Vérification

- Tests : fermer avec une référence passe, sans oui.
- Tests : fermer sans référence ne choisit rien.
- Hub redémarré, santé OK.
- Les 6 incidents déjà ouverts n’ont pas été fermés par ce changement.

Sauvegardes hub : `backups/close-admin-20261228T195415Z`.
