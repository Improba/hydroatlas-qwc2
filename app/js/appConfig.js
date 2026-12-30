/* eslint-disable new-cap */
import AppMenu from 'qwc2/components/AppMenu';
import FullscreenSwitcher from 'qwc2/components/FullscreenSwitcher';
import Toolbar from 'qwc2/components/Toolbar';
import APIPlugin from 'qwc2/plugins/API';
import BackgroundSwitcherPlugin from 'qwc2/plugins/BackgroundSwitcher';
import BottomBarPlugin from 'qwc2/plugins/BottomBar';
import HomeButtonPlugin from 'qwc2/plugins/HomeButton';
import IdentifyPlugin from 'qwc2/plugins/Identify';
import LayerTreePlugin from 'qwc2/plugins/LayerTree';
import MapPlugin from 'qwc2/plugins/Map';
import MeasurementSupport from 'qwc2/plugins/map/MeasurementSupport';
import MapCopyrightPlugin from 'qwc2/plugins/MapCopyright';
import MeasurePlugin from 'qwc2/plugins/Measure';
import SharePlugin from 'qwc2/plugins/Share';
import TopBarPlugin from 'qwc2/plugins/TopBar';
import {ZoomInPlugin, ZoomOutPlugin} from 'qwc2/plugins/ZoomButtons';

import defaultLocaleData from '../static/translations/fr-FR.json';
import HydroAtlasPlugin from './hydroatlas/HydroAtlas';

export default {
    defaultLocaleData,
    getDefaultLocale: () => 'fr-FR',
    initialState: {defaultState: {}, mobile: {}},
    pluginsDef: {
        plugins: {
            MapPlugin: MapPlugin({MeasurementSupport}),
            APIPlugin,
            BackgroundSwitcherPlugin,
            BottomBarPlugin,
            HomeButtonPlugin,
            HydroAtlasPlugin,
            IdentifyPlugin,
            LayerTreePlugin,
            MapCopyrightPlugin,
            MeasurePlugin,
            SharePlugin,
            TopBarPlugin: TopBarPlugin({AppMenu, Search: () => null, Toolbar, FullscreenSwitcher}),
            ZoomInPlugin,
            ZoomOutPlugin
        },
        cfg: {}
    }
};
