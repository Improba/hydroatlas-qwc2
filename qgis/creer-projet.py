"""Crée hydroatlas.qgs, le projet publié par QGIS Server (WMS, GetFeatureInfo et WFS).

Le projet peut ensuite être ouvert et modifié dans QGIS Desktop.
Pour le recréer : docker compose run --rm projet
"""
import os

os.environ["QT_QPA_PLATFORM"] = "offscreen"
from qgis.core import (  # noqa: E402
    QgsApplication, QgsCoordinateReferenceSystem, QgsDataSourceUri, QgsMarkerSymbol, QgsPalLayerSettings,
    QgsProject, QgsRuleBasedRenderer, QgsSingleSymbolRenderer, QgsTextBufferSettings, QgsTextFormat,
    QgsVectorLayer, QgsVectorLayerSimpleLabeling)
from qgis.PyQt.QtGui import QColor  # noqa: E402

app = QgsApplication([], False)
app.initQgis()
projet = QgsProject.instance()
projet.setCrs(QgsCoordinateReferenceSystem("EPSG:2154"))
projet.setTitle("HydroAtlas")


def couche(nom, titre, table, geom, cle):
    uri = QgsDataSourceUri()
    uri.setConnection("hydroatlas", "", "", "")
    uri.setDataSource("hydro", table, geom, "", cle)
    if geom:
        uri.setSrid("2154")
    c = QgsVectorLayer(uri.uri(False), titre, "postgres")
    if not c.isValid():
        raise SystemExit(f"Couche {nom} illisible : {c.error().message()}")
    c.serverProperties().setShortName(nom)
    return c


def cercle(couleur, taille="5.5"):
    return QgsMarkerSymbol.createSimple(
        {"name": "circle", "color": couleur, "outline_color": "#ffffff", "outline_width": "0.7", "size": taille})


def etiquettes(c):
    halo = QgsTextBufferSettings()
    halo.setEnabled(True)
    halo.setSize(0.9)
    halo.setColor(QColor("#ffffff"))
    style = QgsTextFormat()
    style.setSize(9)
    style.setColor(QColor("#17324d"))
    style.setBuffer(halo)
    reglage = QgsPalLayerSettings()
    reglage.fieldName = "nom"
    reglage.placement = QgsPalLayerSettings.Placement.OrderedPositionsAroundPoint
    reglage.dist = 3.5
    reglage.setFormat(style)
    c.setLabeling(QgsVectorLayerSimpleLabeling(reglage))
    c.setLabelsEnabled(True)


publiques = couche("stations_publiques", "Stations publiques (hauteur)", "v_station_publique", "geom", "code")
publiques.setRenderer(QgsSingleSymbolRenderer(cercle("#1f5fa8")))
fictives = couche("stations_fictives", "Stations fictives (débit et alerte)", "v_station_fictive", "geom", "code")
racine = QgsRuleBasedRenderer.Rule(None)
for libelle, filtre, couleur in (
        ("Alerte active", '"alerte"', "#d9480f"),
        ("Alerte inactive", 'NOT "alerte"', "#0b7a75"),
        ("Alerte inconnue", '"alerte" IS NULL', "#66758a")):
    racine.appendChild(QgsRuleBasedRenderer.Rule(cercle(couleur), 0, 0, filtre, libelle))
fictives.setRenderer(QgsRuleBasedRenderer(racine))
serie = couche("serie", "Hauteurs par créneau de 5 minutes", "v_serie", None, "cle")

for c in (publiques, fictives):
    etiquettes(c)
    c.setDisplayExpression('"nom"')
projet.addMapLayers([serie, publiques, fictives])

# Publication : la série n'est servie qu'en WFS, les stations en WMS et en WFS.
projet.writeEntry("WMSServiceCapabilities", "/", True)
projet.writeEntry("WMSServiceTitle", "/", "HydroAtlas")
projet.writeEntry("WMSCrsList", "/", ["EPSG:2154"])
projet.writeEntry("WMSExtent", "/", ["538000", "6922800", "556000", "6932800"])
projet.writeEntry("WMSUseLayerIDs", "/", False)
projet.writeEntry("WMSRestrictedLayers", "/", [serie.name()])
projet.writeEntry("WFSLayers", "/", [c.id() for c in (serie, publiques, fictives)])
if not projet.write("/data/hydroatlas.qgs"):
    raise SystemExit("Écriture du projet impossible")
print("hydroatlas.qgs écrit")
