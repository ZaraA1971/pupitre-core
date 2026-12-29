# À lire avant de coder

## Légendes et images

Quand une légende se charge avec une image, elle apparaît en fondu.

- Le fondu passe uniquement par le code centralisé de `motion.js`.
- Aucune page n’a sa propre fonction de fondu.
- Les durées et la courbe se règlent dans `variables.css`.
- Si l’image arrive avec son propre mouvement, le fondu dure autant que ce mouvement.
- Si l’image s’affiche tout de suite, le fondu est plus court.
- Le fondu se termine quand l’image est en place.
- Si le mouvement réduit est demandé, la légende s’affiche sans fondu.

Ce principe vaut pour la suite : accueil, portraits, reportages, page photo, et tout nouvel affichage où une légende accompagne une image.
