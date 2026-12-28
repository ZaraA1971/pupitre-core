# Vigie — action suivie d’un agent

Date : 2026-12-28  
Hôte : `rag-server-EL`

## Demande

Consolider la capacité de Vigie à mettre en œuvre une action, puis un agent.  
Quand l’action ne suffit pas, elle passe le relais toute seule.

## Ce qui a été fait

- Une correction, un redémarrage, un lancement, un déblocage ou une reprise de droits qui échoue ouvre un suivi Cursor.
- Ce suivi ne demande pas de oui.
- Une action réussie ne lance pas d’agent.
- Une cible inconnue ne lance pas d’agent.
- Le suivi ouvre son propre fil. Il ne se colle pas à une ancienne demande encore en attente.
- Une nouvelle demande de code, hors action, garde le oui.
- Les façons et la doctrine disent ce geste.

## Vérification

- Copie de qualification : tests du suivi, du fil Cursor, et du cycle incident : OK.
- Une correction ratée, un redémarrage raté, et une correction automatique ratée ouvrent chacun un suivi.
- Une action réussie n’en ouvre pas.
- Hub redémarré, santé OK.
- Les 6 incidents déjà ouverts n’ont pas été relancés.
- Aucun service de production n’a été redémarré pour l’essai.
- L’ancienne demande Cursor sur Grokipedia reste en attente. Le suivi d’action ne s’y colle pas.

Sauvegardes hub : `backups/agent-followup-20261228T192054Z`.
