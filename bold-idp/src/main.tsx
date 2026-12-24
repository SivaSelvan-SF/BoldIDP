import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './styles/reference.css';
import './styles/app-overrides.css';
import './styles/bds-components.css';
import { AppProviders } from './app/providers/AppProviders';
import { AppErrorBoundary } from './shared/components/AppErrorBoundary';
import { installInputResizeGuard } from './shared/syncfusion/inputResizeGuard';
import { installGridHeaderTitles } from './shared/syncfusion/gridHeaderTitle';
import { registerLicense } from '@syncfusion/ej2-base';

// Syncfusion license: read from /config.js, which the container writes at start from SYNCFUSION_LICENSE_KEY. Never committed.
registerLicense(window.__BOLDIDP_CONFIG__?.syncfusionLicenseKey ?? '');

installInputResizeGuard();
installGridHeaderTitles();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppProviders>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </AppProviders>
  </React.StrictMode>,
);
