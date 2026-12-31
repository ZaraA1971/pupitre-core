# Five — nettoyer les pages d’articles

Date : 2026-12-31  
Hôte : `rag-server-EL`

## Demande

Le nettoyage du code des articles n’est pas suffisant. Il faut le centraliser, avec des réglages selon l’environnement. Chercher une meilleure façon, y compris avec un petit modèle.

## Ce qui a été fait

- Un seul nettoyage sert maintenant tous les pays.
- On lit une plus grande partie de la page.
- Si la page déclare le texte de l’article, on prend ce texte.
- On retire le code d’affichage, même quand la page a été coupée.
- On ne compte plus ce code comme de la matière pour écrire.
- Un petit modèle n’intervient que s’il reste du code après ce nettoyage.
- Il ne doit rien inventer. S’il rate, on garde le texte déjà nettoyé.
- Les réglages restent dans l’environnement : marche ou arrêt, lecture de la page, longueur gardée, petit modèle.
- L’ancien nettoyage a été gardé de côté, au cas où il faudrait revenir en arrière.

## Vérification

- Les essais prévus ont tenu.
- Les pages d’Italie de ce matin rendent maintenant de vraies phrases, sans code d’affichage.
- L’ancienne lecture de la page des usines européennes rendait encore le titre collé au code d’affichage.
- La nouvelle lecture rend le texte de l’article.
- Sur un extrait où il restait du code, le petit modèle a gardé les faits et retiré le code.
- L’Italie n’a pas été relancée. Elle a encore l’édition d’hier.
- France, Allemagne, Espagne et Royaume-Uni ont gardé l’édition du jour.
- Les trois alertes de ce matin restent ouvertes.

## Encore ouvert

- Relancer l’Italie seulement si on le demande.
- Les trois alertes Five de ce matin restent à fermer, seulement si on le demande.
- La demande d’étude sur le terminal et le scan reste en attente d’information.
