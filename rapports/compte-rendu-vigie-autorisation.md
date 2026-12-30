# Vigie — une seule autorisation

Date : 2026-12-30  
Hôte : `rag-server-EL`

## Demande

Le mode autorisation n’était pas propre. Il fallait l’isoler, pour avoir partout le même code quand une autorisation est demandée.

Puis : pas de mots-clés pour autoriser. C’est elle qui doit savoir que ce que tu dis est une autorisation, lorsqu’elle te le demande.

Puis : elle ne doit pas demander pour chaque commande. Une session Shell est autorisée.

## Ce qui n’allait pas

Elle demandait l’accord, puis le oui ne lançait pas la commande.  
Un second accord lançait bien la console.  
Ensuite le fil disait que ce n’était pas fait, alors que la commande avait réussi.

Dans le chat, le premier accord échouait encore. Elle demandait avec des mots, sans garder l’acte. Au premier accord, elle retenait la commande au lieu de la lancer.

Elle demandait aussi l’accord pour chaque commande.

## Ce qui a été fait

- Une seule autorisation, utilisée partout où un accord est demandé.
- Quand elle a demandé l’accord, c’est elle qui juge si ta réponse autorise l’acte.
- Pas de liste de mots pour autoriser.
- Pour la console, l’accord ouvre une session Shell.
- Ensuite, les commandes de cette session partent sans redemander.
- Une question, un refus, ou un autre sujet n’ouvrent pas la session.
- Sans demande de sa part, une phrase d’accord ne lance rien.
- La session se ferme quand elle range le travail, ou si tu refuses.
- Le résultat de la commande peut être rapporté.

## Vérification

- Sans accord, la console est restée fermée.
- « Tu as mon accord pour cette commande » a été jugé comme une autorisation.
- Une question sur le disque, un refus, ou un autre sujet n’ont pas été jugés comme un accord.
- Dans le chat, elle a demandé une fois d’ouvrir la session Shell.
- Après « Tu as mon accord pour la session Shell », elle a affiché le répertoire et l’identité.
- Ensuite, « Continue, montre aussi le nom du système » a tourné sans nouvel accord. Elle a répondu Linux.
- Le fil réel n’a pas été écrit pendant ces essais.

## Encore ouvert

- La demande d’étude sur le terminal et le scan reste en attente d’information.
