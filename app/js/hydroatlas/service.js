import axios from 'axios';

import {booleen, nombre} from './lecture.mjs';

/** Lit une couche du projet QGIS par le service WFS de QGIS Server. */
function lireCouche(urlTheme, couche, filtre = null) {
    const url = new URL(urlTheme, window.location.href);
    Object.entries({
        SERVICE: 'WFS',
        VERSION: '1.1.0',
        REQUEST: 'GetFeature',
        TYPENAME: couche,
        SRSNAME: 'EPSG:2154',
        OUTPUTFORMAT: 'application/json',
        ...(filtre ? {EXP_FILTER: filtre} : {})
    }).forEach(([cle, valeur]) => url.searchParams.set(cle, valeur));
    return axios.get(url.href).then(({data}) => {
        // Une erreur OGC arrive en XML avec un code HTTP 200
        if (!Array.isArray(data?.features)) {
            throw new Error(`Réponse inattendue de QGIS Server pour la couche ${couche}`);
        }
        return data.features;
    });
}

export function lireStations(urlTheme) {
    return Promise.all([
        lireCouche(urlTheme, 'stations_publiques'),
        lireCouche(urlTheme, 'stations_fictives')
    ]).then(([publiques, fictives]) => ({
        publiques: publiques.map(f => ({
            code: f.properties.code,
            nom: f.properties.nom,
            position: f.geometry.coordinates
        })),
        fictives: fictives.map(f => ({
            code: f.properties.code,
            nom: f.properties.nom,
            position: f.geometry.coordinates,
            debit: nombre(f.properties.debit_m3s),
            alerte: booleen(f.properties.alerte),
            source: f.properties
        }))
    }));
}

export function lireSerie(urlTheme, code) {
    return lireCouche(urlTheme, 'serie', `"code" = '${code.replace(/'/g, "''")}'`).then(objets => objets
        .map(f => ({instant: new Date(f.properties.instant_utc), hauteur: nombre(f.properties.hauteur_m)}))
        .sort((a, b) => a.instant - b.instant));
}
