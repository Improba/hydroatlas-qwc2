import assert from 'node:assert/strict';
import {test} from 'node:test';

import {booleen, formater, lectureStation, nombre, segments} from './lecture.mjs';

test("zéro reste une mesure, en GeoJSON comme en XML", () => {
    assert.equal(nombre(0), 0);
    assert.equal(nombre("0"), 0);
    assert.equal(lectureStation({debit_m3s: 0, alerte: false}), "0 m³/s, alerte inactive");
    assert.equal(lectureStation({debit_m3s: "0", alerte: "false"}), "0 m³/s, alerte inactive");
});

test("une absence n'est jamais convertie", () => {
    for (const absent of [null, undefined, "", "NULL"]) {
        assert.equal(nombre(absent), null);
        assert.equal(booleen(absent), null);
        assert.equal(lectureStation({debit_m3s: absent, alerte: "true"}), "débit non mesuré, alerte active");
        assert.equal(lectureStation({debit_m3s: 1.25, alerte: absent}), "1,25 m³/s, alerte inconnue");
    }
    assert.equal(formater(null, 2, "m"), "non mesuré");
});

test("un créneau sans mesure coupe la courbe en deux", () => {
    const serie = [7.03, null, 6.95, 6.9].map(hauteur => ({hauteur}));
    assert.deepEqual(segments(serie).map(s => s.map(p => p.index)), [[0], [2, 3]]);
    assert.deepEqual(segments([{hauteur: null}]), []);
});
