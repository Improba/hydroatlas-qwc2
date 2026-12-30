# HydroAtlas sur QWC2

> **In English.** HydroAtlas is a small web map that shows water level stations on the river Seine. It is built on [QGIS Web Client (QWC2)](https://github.com/qgis/qwc2), QGIS Server and PostGIS, and adds one custom QWC2 component. It mixes three public stations with eight fictional ones. To run it with Docker: `docker compose up -d --build`, then open <http://localhost:8088>. The rest of this README is in French.

HydroAtlas est une petite application cartographique qui lit des stations hydrométriques de la Seine, autour de Jumièges. Elle fonctionne sur [QGIS Web Client (QWC2)](https://github.com/qgis/qwc2), branché sur QGIS Server et PostGIS.

Elle illustre une règle simple : **une mesure à zéro est une mesure, une mesure absente reste absente.**

![Relevés réels à Mauny](docs/releves-reels.jpg)

## Lancer l'application

Il faut Docker avec Compose, et un accès à Internet pour le fond IGN.

```sh
docker compose up -d --build
```

Ouvrir ensuite <http://localhost:8088>. La première construction télécharge les images et prend quelques minutes. Pour arrêter : `docker compose down` (ajouter `-v` pour effacer la base).

## Ce que l'on peut faire

- **Relevés réels.** Trois stations publiques, du 25 au 26 décembre 2026, par créneaux de 5 minutes. À Mauny, le créneau de 17 h 45 n'a pas de mesure : la courbe s'interrompt et rien n'est interpolé.
- **Cas fictifs.** Huit stations inventées, pour essayer un débit nul, un débit absent ou une alerte inconnue. Les boutons « Alertes » et « Sans mesure » filtrent la carte dans QGIS Server.
- **Fiche d'identification.** Un clic sur une station ouvre la fiche standard de QWC2. Une ligne « Lecture station » s'y ajoute par l'API publique de QWC2, et se retire sans toucher aux données.

## Comment c'est fait

| Élément | Rôle | Fichiers |
|---|---|---|
| PostGIS 3.5 sur PostgreSQL 17 | Stations, mesures et vues. Les créneaux vides y sont reconstitués. | `db/` |
| QGIS Server 3.40 | Publie le projet QGIS : carte (WMS), fiches (GetFeatureInfo) et données (WFS). Compte en lecture seule. | `qgis/` |
| QWC2 2026 LTS (2026.0.31) | Client web, avec un composant propre à HydroAtlas. | `app/js/hydroatlas/` |
| nginx | Sert l'application et relaie `/ows/` vers QGIS Server. | `app/nginx.conf` |

La carte est en Lambert-93 (EPSG:2154). Une explication pas à pas se trouve dans [docs/FONCTIONNEMENT.md](docs/FONCTIONNEMENT.md).

## Modifier

- **Le projet QGIS.** Ouvrir `qgis/hydroatlas.qgs` dans QGIS Desktop, ou modifier `qgis/creer-projet.py` puis lancer `docker compose run --rm projet`.
- **La configuration des thèmes.** Pile démarrée, lancer `npm run themesconfig` dans `app/`.
- **Les données publiques.** `python3 db/recuperer-donnees.py [début UTC] [fin UTC]`. Hub'Eau ne garde qu'environ un mois de temps réel.

## Contrôles

- `cd app && npm ci && npm test && npm run lint` : règles de lecture et style du code.
- `node tests/parcours.cjs`, pile démarrée et Playwright installé : parcours complet dans le navigateur, de la carte à la base.

## Limites

Démonstrateur local, sans authentification ni haute disponibilité. Les mots de passe de `docker-compose.yml` et de `qgis/pg_service.conf` ne valent que pour cet usage. Les hauteurs sont des valeurs brutes, non qualifiées, lues dans le repère propre à chaque station.

## Licences et sources

- Code : [BSD 2 clauses](LICENSE). QWC2 est publié sous la même licence ([texte et auteurs](app/LICENSE-QWC2)). La feuille de style, les icônes et la configuration de départ de `app/` en proviennent.
- Hauteurs d'eau : [Hub'Eau, API Hydrométrie](https://hubeau.eaufrance.fr/page/api-hydrometrie), stations partenaires HAROPA, Licence Ouverte.
- Fonds de carte : IGN, Géoplateforme, chargés en ligne et non redistribués.

Le code a été réalisé avec Claude Code, sous la direction d'Improba.
