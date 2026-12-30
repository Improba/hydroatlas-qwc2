/* Parcours de bout en bout : navigateur, QWC2, QGIS Server et PostGIS.
   Usage : docker compose up -d --build, puis node tests/parcours.cjs (Playwright requis). */
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const URL_APP = process.env.URL_APP || 'http://localhost:8088/';
const CAPTURES = process.env.CAPTURES;

(async() => {
    const navigateur = await chromium.launch({args: ['--proxy-bypass-list=localhost;127.0.0.1']});
    const page = await navigateur.newPage({viewport: {width: 1280, height: 800}, deviceScaleFactor: 2});
    const erreurs = [];
    const filtres = [];
    page.on('pageerror', e => erreurs.push(e.message));
    page.on('request', r => {
        const params = new URL(r.url()).searchParams;
        if (params.get('REQUEST') === 'GetMap' && params.get('FILTER')) {
            filtres.push(params.get('FILTER'));
        }
    });
    const texte = id => page.getByTestId(id).innerText();
    const liste = () => page.locator('.hydroatlas-liste li').allInnerTexts();
    const capture = nom => CAPTURES ? page.screenshot({path: `${CAPTURES}/${nom}.png`}) : null;
    const etape = nom => console.log('ok', nom);

    await page.goto(URL_APP);
    await page.getByTestId('valeur').waitFor({timeout: 30000});
    assert.equal((await liste()).length, 3);
    assert.match(await texte('valeur'), /^6,76/);
    etape('trois stations publiques, dernier relevé de Mauny');

    const curseur = page.getByLabel('Heure du relevé');
    await curseur.fill('281');
    assert.match(await texte('valeur'), /^7,03/);
    assert.match(await texte('instant'), /17:40/);
    await curseur.fill('282');
    assert.equal(await texte('valeur'), 'non mesuré');
    assert.match(await texte('instant'), /17:45/);
    assert.equal(await page.locator('.hydroatlas-courbe polyline').count(), 2);
    await page.waitForTimeout(3000);
    await capture('1-releves-reels');
    await curseur.fill('283');
    assert.match(await texte('valeur'), /^6,95/);
    etape('Mauny : la mesure absente de 17 h 45 reste absente et coupe la courbe');

    await page.getByRole('button', {name: 'Cas fictifs'}).click();
    assert.equal((await liste()).length, 8);
    assert.match(await texte('valeur'), /^0 m³\/s/);
    assert.equal(await texte('alerte'), 'alerte inactive');
    etape("Pont de l'Orme : un débit de zéro est affiché comme une mesure");

    await page.getByRole('button', {name: /^Sans mesure/}).click();
    assert.equal((await liste()).length, 3);
    await page.waitForTimeout(2500);
    await page.getByRole('button', {name: /^Alertes/}).click();
    assert.deepEqual(await liste(), ['Gué des Saules', 'Port aux Peupliers']);
    await page.waitForTimeout(2500);
    assert.ok(filtres.some(f => /alerte/.test(f)) && filtres.some(f => /debit_m3s/.test(f)), 'filtre transmis à QGIS Server');
    assert.equal(await texte('valeur'), 'non mesuré');
    assert.equal(await texte('alerte'), 'alerte active');
    await capture('2-alertes');
    etape('Gué des Saules : alerte active sans débit, carte filtrée par QGIS Server');

    await page.getByRole('button', {name: /^Toutes/}).click();
    await page.getByRole('button', {name: "Pont de l'Orme"}).click();
    await page.getByRole('button', {name: 'Centrer la carte'}).click();
    await page.waitForTimeout(2500);
    const cliquerStation = async() => {
        const boite = await page.locator('#map').boundingBox();
        await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
        await page.locator('.identify-body').getByText('debit_m3s').first().waitFor({timeout: 10000});
    };
    await cliquerStation();
    const fiche = page.locator('.identify-body');
    assert.match(await fiche.innerText(), /Lecture station\s+0 m³\/s, alerte inactive/);
    await capture('3-identification');
    etape('clic sur la carte : fiche de QGIS Server complétée par la lecture station');

    await page.locator('.hydroatlas-option .ToggleSwitch').click();
    await cliquerStation();
    await page.waitForTimeout(1000);
    assert.doesNotMatch(await fiche.innerText(), /Lecture station/);
    assert.match(await fiche.innerText(), /debit_m3s\s+0/);
    etape('extension retirée : les valeurs source restent identiques');

    assert.deepEqual(erreurs, []);
    etape('aucune erreur dans la page');
    await navigateur.close();
})().catch(e => {
    console.error(e);
    process.exit(1);
});
