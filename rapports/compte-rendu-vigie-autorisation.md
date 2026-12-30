# Vigie — une seule autorisation

Date : 2026-12-30  
Hôte : `rag-server-EL`

## Demande

Le mode autorisation n’était pas propre. Il fallait l’isoler, pour avoir partout le même code quand une autorisation est demandée.

## Ce qui n’allait pas

Elle demandait l’accord, puis le oui ne lançait pas la commande.  
Un second accord lançait bien la console.  
Ensuite le fil disait que ce n’était pas fait, alors que la commande avait réussi.

## Ce qui a été fait

- Une seule autorisation, utilisée partout où un accord est demandé.
- La commande demandée est gardée telle quelle.
- Quand elle a demandé l’accord, c’est elle qui juge si ta réponse autorise l’acte retenu.
- Pas de liste de mots pour autoriser.
- Si elle juge que tu as autorisé, la commande gardée part une seule fois.
- Une question, un refus, ou un autre sujet ne lancent pas l’acte.
- Le résultat de la commande peut être rapporté.
- La console attend l’accord comme les autres actes.

## Vérification

- Sans accord, la console est restée fermée.
- « Tu as mon accord pour cette commande » a été jugé comme une autorisation.
- Une question sur le disque, un refus, ou un autre sujet n’ont pas été jugés comme un accord.
- Après l’accord, la commande gardée a tourné une fois.
- Un second passage ne l’a pas relancée.
- Le fil peut dire ce que la commande a renvoyé.

## Encore ouvert

- La demande d’étude sur le terminal et le scan reste en attente d’information.
