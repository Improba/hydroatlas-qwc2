# Comment fonctionne HydroAtlas

## Le trajet d'une valeur

1. **PostGIS** garde les stations et les mesures. Une mesure absente n'a pas de ligne. La vue `v_serie` fabrique la liste des créneaux de 5 minutes et y accroche les mesures : un créneau sans mesure ressort vide.
2. **Le projet QGIS** (`hydroatlas.qgs`) déclare trois couches, leurs couleurs et leurs étiquettes. C'est le même fichier que celui qu'on ouvre dans QGIS Desktop.
3. **QGIS Server** lit ce projet et répond à trois types de demandes : une image de la carte (WMS GetMap), la fiche d'un objet cliqué (WMS GetFeatureInfo) et les données brutes (WFS GetFeature).
4. **QWC2** affiche la carte, les outils et la fiche. Le panneau HydroAtlas est un composant ajouté à QWC2 : il lit les stations par WFS.

## Pourquoi le zéro demande de l'attention

QGIS Server donne la même valeur sous deux formes. En GeoJSON, un débit nul est le nombre `0` et une alerte inactive le booléen `false`. En XML, ce sont les textes « 0 » et « false », et une valeur vide devient « NULL ». En JavaScript, `0` et `false` passent facilement pour « vide ». Toute la lecture passe donc par `lecture.mjs`, qui teste explicitement les valeurs absentes, et par ses tests.

## Le filtre

Le bouton « Alertes » n'efface pas des points dans le navigateur. Il envoie une condition à QGIS Server (paramètre `FILTER`), qui redessine la carte. QWC2 désigne la couche par « nom du service#couche ». Ce nom de service est normalement fourni par les services QWC ; ici, le script `app/scripts/themes.mjs` l'ajoute.

## La ligne « Lecture station »

QWC2 permet d'ajouter une ligne calculée à la fiche avec `addIdentifyAttributeCalculator`, et de la retirer avec `removeIdentifyAttributeCalculator`. HydroAtlas n'utilise que ces deux fonctions publiques. Le code de QWC2 n'est pas modifié, ce qui facilite ses mises à jour.

## Deux précautions prises

- `react-rnd` est fixé en version 10.5.2, celle que QWC2 2026 LTS utilise. Avec la 10.5.6, l'ouverture de la fiche faisait planter l'application.
- QGIS Server se connecte à la base avec un compte qui ne peut que lire.
