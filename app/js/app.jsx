import React from 'react';
import {createRoot} from 'react-dom/client';

import StandardApp from 'qwc2/components/StandardApp';

import appConfig from './appConfig';

import '../icons/build/qwc2-icons.css';

createRoot(document.getElementById('container')).render(<StandardApp appConfig={appConfig} />);
