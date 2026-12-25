# Galette Connexion

Un jeu 3D en monde ouvert dans le centre de Rennes, à jouer dans le navigateur. Quarante galettes, zéro saucisse, et toi.

On explore la ville à pied ou en voiture, on aide Mado à sauver son stand du marché des Lices, et on cherche 20 galettes dorées. Sur ordinateur, avec clavier et souris.

## Commandes

| Touche | Action |
| --- | --- |
| ZQSD ou flèches | Marcher, conduire |
| Souris | Regarder |
| Maj | Courir |
| Espace | Sauter, frein à main |
| E | Parler, monter, descendre |
| M | Carte |
| R / H | Radio, klaxon |
| N | Avancer de six heures |

## Développement

```bash
npm install
npm run build
npm start
```

Le jeu est alors sur http://localhost:5188/galette-connexion.html. Chaque envoi sur `main` le redéploie sur GitHub Pages.

- `src/city.js` : construction de la ville
- `src/actors.js` : personnages et véhicules
- `src/story.js` : mission et dialogues
- `src/main.js` : boucle de jeu
- `tools/map.mjs` : conversion d'un export OpenStreetMap (`data/osm.json`, non inclus) en `data/map.json`

## Crédits

Plan de la ville : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright). `data/map.json` en est dérivé et reste sous licence [ODbL](https://opendatacommons.org/licenses/odbl/).

Affichage 3D : [Three.js](https://threejs.org/) (MIT). Les façades, les enseignes, l'histoire et les personnages sont inventés.
