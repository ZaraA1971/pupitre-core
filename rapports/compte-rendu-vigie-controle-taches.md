# Vigie — le contrôle porte sur les tâches

Date : 2026-12-28  
Hôte : `rag-server-EL`

## Demande

Le contrôle ne doit pas censurer la réponse.  
Il doit contrôler les tâches.

## Ce qui n’allait pas

Une question ordinaire, Eastman ou Martin, avait reçu un refus.  
La réponse existait, mais elle n’était pas livrée.  
Le contrôle jugeait le propos, pas seulement une tâche.

## Ce qui a été fait

- Une réponse ordinaire est livrée.
- Si Vigie dit qu’une tâche est faite, le contrôle vérifie que la tâche a vraiment réussi.
- Si la tâche n’est pas prouvée, cette affirmation n’est pas livrée comme valide.

## Vérification

- La même question sur Eastman et Martin a reçu une réponse sur le fil Telegram.
- La question sur le service de veille a reçu : actif.
- Une tâche dite faite sans preuve reste refusée dans les tests.
