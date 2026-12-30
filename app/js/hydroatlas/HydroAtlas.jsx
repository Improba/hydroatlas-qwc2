import React from 'react';
import {connect} from 'react-redux';

import PropTypes from 'prop-types';
import {addMarker, removeMarker, setFilter} from 'qwc2/actions/layers';
import {zoomToPoint} from 'qwc2/actions/map';
import SideBar from 'qwc2/components/SideBar';
import ButtonBar from 'qwc2/components/widgets/ButtonBar';
import ToggleSwitch from 'qwc2/components/widgets/ToggleSwitch';
import MapUtils from 'qwc2/utils/MapUtils';

import Courbe from './Courbe';
import {formater, lectureStation, nombre, texteAlerte} from './lecture.mjs';
import {lireSerie, lireStations} from './service';

import './HydroAtlas.css';

const COUCHE_FICTIVE = "stations_fictives";
const CALCULATEUR = "hydroatlas";
const RAYON_CLIC_PX = 16;

const JEUX = [
    {key: "publiques", label: "Relevés réels"},
    {key: "fictives", label: "Cas fictifs"}
];

// Chaque filtre a deux formes : l'expression appliquée à la carte par QGIS Server, et son équivalent pour la liste.
const FILTRES = {
    toutes: {label: "Toutes", garder: () => true, expression: null},
    alertes: {label: "Alertes", garder: s => s.alerte === true, expression: ["alerte", "=", true]},
    sansmesure: {label: "Sans mesure", garder: s => s.debit === null, expression: ["debit_m3s", "IS", null]}
};

const heure = new Intl.DateTimeFormat("fr-FR", {dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris"});

/** Panneau HydroAtlas : lecture des stations publiées par le projet QGIS. */
class HydroAtlas extends React.Component {
    static propTypes = {
        addMarker: PropTypes.func,
        click: PropTypes.object,
        projection: PropTypes.string,
        removeMarker: PropTypes.func,
        setFilter: PropTypes.func,
        /** Côté de l'application où s'ouvre le panneau. */
        side: PropTypes.string,
        theme: PropTypes.object,
        zoomToPoint: PropTypes.func
    };
    static defaultProps = {
        side: 'right'
    };
    state = {
        stations: null,
        erreur: null,
        jeu: "publiques",
        filtre: "toutes",
        code: null,
        serie: null,
        index: 0,
        lecture: true
    };
    componentDidMount() {
        this.basculerLecture(true);
        this.chargerStations();
    }
    componentDidUpdate(prevProps, prevState) {
        if (this.props.theme?.id !== prevProps.theme?.id) {
            this.chargerStations();
        }
        if (this.props.click && this.props.click !== prevProps.click) {
            this.choisirAuClic(this.props.click.coordinate);
        }
        if (this.state.code !== prevState.code) {
            this.afficherStation();
        }
    }
    componentWillUnmount() {
        this.basculerLecture(false);
        this.props.removeMarker('hydroatlas');
    }
    chargerStations = () => {
        if (!this.props.theme) {
            return;
        }
        lireStations(this.props.theme.url).then(stations => {
            this.setState(state => ({stations, erreur: null, code: stations[state.jeu][0]?.code ?? null}));
        }).catch(e => this.setState({erreur: e.message}));
    };
    station = () => this.state.stations?.[this.state.jeu].find(s => s.code === this.state.code);
    afficherStation = () => {
        const station = this.station();
        if (!station) {
            this.props.removeMarker('hydroatlas');
            return;
        }
        this.props.addMarker('hydroatlas', station.position, '', 'EPSG:2154');
        this.setState({serie: null});
        if (this.state.jeu === "publiques") {
            lireSerie(this.props.theme.url, station.code).then(serie => {
                // La réponse peut arriver après un changement de station
                if (this.state.code === station.code) {
                    this.setState({serie, index: serie.length - 1});
                }
            }).catch(e => this.setState({erreur: e.message}));
        }
    };
    choisirAuClic = ([x, y]) => {
        if (!this.state.stations || this.props.projection !== 'EPSG:2154') {
            return;
        }
        const rayon = RAYON_CLIC_PX * MapUtils.getHook(MapUtils.GET_MAP).getView().getResolution();
        const proches = JEUX.flatMap(({key}) => this.state.stations[key].map(s => ({
            jeu: key, code: s.code, distance: Math.hypot(s.position[0] - x, s.position[1] - y)
        }))).filter(s => s.distance <= rayon).sort((a, b) => a.distance - b.distance);
        if (proches.length) {
            this.setState({jeu: proches[0].jeu, code: proches[0].code});
        }
    };
    choisirJeu = (jeu) => {
        this.choisirFiltre("toutes");
        this.setState(state => ({jeu, code: state.stations?.[jeu][0]?.code ?? null}));
    };
    choisirFiltre = (filtre) => {
        const {expression, garder} = FILTRES[filtre];
        this.props.setFilter(expression ? {[`${this.props.theme.wms_name}#${COUCHE_FICTIVE}`]: [expression]} : {});
        this.setState(state => {
            const visibles = state.stations?.[state.jeu].filter(garder) ?? [];
            return {filtre, code: visibles.some(s => s.code === state.code) ? state.code : visibles[0]?.code ?? null};
        });
    };
    /** Ajoute ou retire la ligne « Lecture station » de la fiche d'identification, par l'API publique de QWC2. */
    basculerLecture = (active) => {
        if (active) {
            window.qwc2.addIdentifyAttributeCalculator(CALCULATEUR, (couche, objet) => (
                objet.properties && "debit_m3s" in objet.properties ? ["Lecture station", lectureStation(objet.properties)] : []
            ));
        } else {
            window.qwc2.removeIdentifyAttributeCalculator(CALCULATEUR);
        }
        this.setState({lecture: active});
    };
    renderFicheReelle = (station) => {
        const {serie, index} = this.state;
        if (!serie) {
            return (<p>Lecture de la série…</p>);
        }
        const point = serie[index];
        const manquants = serie.filter(p => p.hauteur === null).length;
        return (
            <React.Fragment>
                <div className="hydroatlas-valeur" data-testid="valeur">{formater(point.hauteur, 2, "m")}</div>
                <div data-testid="instant">{heure.format(point.instant)}</div>
                <Courbe index={index} serie={serie} />
                <input aria-label="Heure du relevé" max={serie.length - 1} min="0"
                    onChange={ev => this.setState({index: nombre(ev.target.value)})} type="range" value={index} />
                <p className="hydroatlas-note">
                    {serie.length} créneaux de 5 minutes, {manquants === 0 ? "aucun manquant" : `${manquants} sans mesure`}.
                    Hauteur lue dans le repère de la station {station.code}. Données brutes Hub’Eau, station partenaire HAROPA.
                </p>
            </React.Fragment>
        );
    };
    renderFicheFictive = (station) => (
        <React.Fragment>
            <div className="hydroatlas-valeur" data-testid="valeur">{formater(station.debit, 2, "m³/s")}</div>
            <div className={"hydroatlas-alerte" + (station.alerte ? " hydroatlas-alerte-active" : "")} data-testid="alerte">{texteAlerte(station.alerte)}</div>
            <details>
                <summary>Valeurs reçues de QGIS Server</summary>
                <pre>{JSON.stringify(station.source, null, 1)}</pre>
            </details>
            <p className="hydroatlas-note">Station inventée pour la démonstration.</p>
        </React.Fragment>
    );
    renderBody = () => {
        const {stations, erreur, jeu, filtre} = this.state;
        if (erreur) {
            return (<p className="hydroatlas-erreur" role="alert">{erreur}</p>);
        }
        if (!stations) {
            return (<p>Lecture des stations…</p>);
        }
        const station = this.station();
        const liste = jeu === "fictives" ? stations.fictives.filter(FILTRES[filtre].garder) : stations.publiques;
        const boutonsFiltres = Object.entries(FILTRES).map(([key, {label, garder}]) => (
            {key, label: `${label} (${stations.fictives.filter(garder).length})`}
        ));
        return (
            <div className="hydroatlas-corps">
                <ButtonBar active={jeu} buttons={JEUX} onClick={this.choisirJeu} />
                {jeu === "fictives" ? (<ButtonBar active={filtre} buttons={boutonsFiltres} onClick={this.choisirFiltre} />) : null}
                <ul className="hydroatlas-liste">
                    {liste.map(s => (
                        <li key={s.code}>
                            <button aria-pressed={s.code === this.state.code} className="button" onClick={() => this.setState({code: s.code})}>{s.nom}</button>
                        </li>
                    ))}
                </ul>
                {station ? (
                    <section className="hydroatlas-fiche">
                        <h3>{station.nom}</h3>
                        {jeu === "publiques" ? this.renderFicheReelle(station) : this.renderFicheFictive(station)}
                        <button className="button" onClick={() => this.props.zoomToPoint(station.position, 8, 'EPSG:2154')}>Centrer la carte</button>
                    </section>
                ) : null}
                <div className="hydroatlas-option">
                    <span>Ajouter la « Lecture station » à la fiche d’identification</span>
                    <ToggleSwitch active={this.state.lecture} onChange={this.basculerLecture} />
                </div>
            </div>
        );
    };
    render() {
        return (
            <SideBar icon="info-sign" id="HydroAtlas" side={this.props.side} title="HydroAtlas" width="26em">
                {() => ({body: this.renderBody()})}
            </SideBar>
        );
    }
}

export default connect(state => ({
    click: state.map.click,
    projection: state.map.projection,
    theme: state.theme.current
}), {
    addMarker,
    removeMarker,
    setFilter,
    zoomToPoint
})(HydroAtlas);
