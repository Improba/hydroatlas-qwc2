// Génère static/themes.json à partir du projet publié par QGIS Server (pile docker compose démarrée).
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';

const FICHIER = 'static/themes.json';
execFileSync('npx', ['qwc_gen_themesconfig'], {stdio: 'inherit'});

// Adresses relatives, pour que l'application fonctionne quel que soit l'hôte.
const config = JSON.parse(readFileSync(FICHIER, 'utf8').replaceAll('http://localhost:8088/', '/'));

// Les filtres de QWC2 désignent les couches par « wms_name#couche ». Ce nom est fourni par
// qwc-config-generator, mais pas par le script qwc_gen_themesconfig utilisé ici (2026.0.31).
for (const theme of config.themes.items) {
    theme.wms_name = theme.url.replace(/^\/ows\//, '');
}
writeFileSync(FICHIER, JSON.stringify(config, null, 1) + '\n');
