# Vigie — une seule autorisation

Date : 2026-12-30  
Hôte : `rag-server-EL`

## Demande

Le mode autorisation n’était pas propre. Il fallait l’isoler, pour avoir partout le même code quand une autorisation est demandée.

Puis : pas de mots-clés pour autoriser. C’est elle qui doit savoir que ce que tu dis est une autorisation, lorsqu’elle te le demande.

## Ce qui n’allait pas

Elle demandait l’accord, puis le oui ne lançait pas la commande.  
Un second accord lançait bien la console.  
Ensuite le fil disait que ce n’était pas fait, alors que la commande avait réussi.

Dans le chat, le premier accord échouait encore. Elle demandait avec des mots, sans garder l’acte. Au premier accord, elle retenait la commande au lieu de la lancer.

## Ce qui a été fait

- Une seule autorisation, utilisée partout où un accord est demandé.
- La commande demandée est gardée telle quelle.
- Quand elle a demandé l’accord, c’est elle qui juge si ta réponse autorise l’acte.
- Pas de liste de mots pour autoriser.
- Si elle juge que tu as autorisé, la commande part une seule fois.
- Une question, un refus, ou un autre sujet ne lancent pas l’acte.
- Sans demande de sa part, une phrase d’accord ne lance rien.
- Le résultat de la commande peut être rapporté.
- La console attend l’accord comme les autres actes.

## Vérification

- Sans accord, la console est restée fermée.
- « Tu as mon accord pour cette commande » a été jugé comme une autorisation.
- Une question sur le disque, un refus, ou un autre sujet n’ont pas été jugés comme un accord.
- Dans le chat, elle a demandé l’accord pour afficher le répertoire. Au premier accord, elle l’a affiché.
- Dans le chat, une question sur le disque n’a pas lancé cette commande. Elle a demandé un nouvel accord.
- Le fil réel n’a pas été écrit pendant ces essais.
- Après l’accord, la commande gardée a tourné une fois.
- Un second passage ne l’a pas relancée.
- Le fil peut dire ce que la commande a renvoyé.

## Encore ouvert

- La demande d’étude sur le terminal et le scan reste en attente d’information.
