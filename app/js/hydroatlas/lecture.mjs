/**
 * Règles de lecture des stations, sans dépendance à QWC2 pour rester testables seules.
 *
 * QGIS Server renvoie des nombres et des booléens en GeoJSON (WFS), mais du texte en XML
 * (GetFeatureInfo) : « 0 », « false », « NULL ». Une valeur absente ne devient jamais un zéro.
 */
const ABSENT = new Set([null, undefined, "", "NULL"]);

export function nombre(valeur) {
    if (ABSENT.has(valeur)) {
        return null;
    }
    const n = Number(valeur);
    return Number.isFinite(n) ? n : null;
}

export function booleen(valeur) {
    if (valeur === true || valeur === "true" || valeur === "1") {
        return true;
    }
    if (valeur === false || valeur === "false" || valeur === "0") {
        return false;
    }
    return null;
}

export function formater(valeur, decimales, unite) {
    if (valeur === null) {
        return "non mesuré";
    }
    return valeur.toLocaleString("fr-FR", {maximumFractionDigits: decimales}) + " " + unite;
}

export function texteAlerte(alerte) {
    return alerte === null ? "alerte inconnue" : (alerte ? "alerte active" : "alerte inactive");
}

/** Ligne « Lecture station » : débit et alerte en une phrase, sans rien déduire d'une absence. */
export function lectureStation(proprietes) {
    const debit = nombre(proprietes.debit_m3s);
    const alerte = booleen(proprietes.alerte);
    return `${debit === null ? "débit non mesuré" : formater(debit, 2, "m³/s")}, ${texteAlerte(alerte)}`;
}

/** Découpe une série en segments continus : un créneau sans mesure interrompt la courbe. */
export function segments(serie) {
    const resultat = [];
    let courant = [];
    serie.forEach((point, index) => {
        if (point.hauteur === null) {
            if (courant.length) {
                resultat.push(courant);
            }
            courant = [];
        } else {
            courant.push({index, hauteur: point.hauteur});
        }
    });
    if (courant.length) {
        resultat.push(courant);
    }
    return resultat;
}
