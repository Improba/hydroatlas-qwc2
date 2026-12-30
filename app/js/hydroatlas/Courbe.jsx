import React from 'react';

import PropTypes from 'prop-types';

import {segments} from './lecture.mjs';

const LARGEUR = 320;
const HAUTEUR = 96;
const MARGE = 6;

/** Courbe des hauteurs. Elle s'interrompt sur les créneaux sans mesure. */
export default function Courbe({serie, index}) {
    const valeurs = serie.map(p => p.hauteur).filter(h => h !== null);
    if (!valeurs.length) {
        return null;
    }
    const [min, max] = [Math.min(...valeurs), Math.max(...valeurs)];
    const x = i => MARGE + i / Math.max(serie.length - 1, 1) * (LARGEUR - 2 * MARGE);
    const y = h => HAUTEUR - MARGE - (h - min) / (max - min || 1) * (HAUTEUR - 2 * MARGE);
    const point = serie[index];
    return (
        <svg aria-label={`Hauteur entre ${min} et ${max} mètres`} className="hydroatlas-courbe" role="img" viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}>
            <line className="hydroatlas-curseur" x1={x(index)} x2={x(index)} y1="0" y2={HAUTEUR} />
            {segments(serie).map(segment => (
                <polyline key={segment[0].index} points={segment.map(p => `${x(p.index)},${y(p.hauteur)}`).join(" ")} />
            ))}
            {point.hauteur !== null ? (<circle cx={x(index)} cy={y(point.hauteur)} r="4" />) : null}
        </svg>
    );
}

Courbe.propTypes = {
    index: PropTypes.number,
    serie: PropTypes.array
};
