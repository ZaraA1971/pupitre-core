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
- Le oui est celui déjà reconnu par la porte. Pas une seconde liste de phrases.
- Un oui lance la commande gardée, une seule fois.
- Une autre phrase ne vaut pas un oui.
- Le résultat de la commande peut être rapporté.
- La console attend l’accord comme les autres actes.

## Vérification

- Sans oui, la console est restée fermée.
- Une autre phrase n’a pas ouvert l’accord.
- Après le oui, la commande gardée a tourné une fois dans le bac.
- Un second oui ne l’a pas relancée.
- Le fil peut dire ce que la commande a renvoyé.

## Encore ouvert

- La demande d’étude sur le terminal et le scan reste en attente d’information.
