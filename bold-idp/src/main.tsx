import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './styles/reference.css';
import { AppProviders } from './app/providers/AppProviders';
import { AppErrorBoundary } from './shared/components/AppErrorBoundary';
import { installInputResizeGuard } from './shared/syncfusion/inputResizeGuard';

installInputResizeGuard();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppProviders>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </AppProviders>
  </React.StrictMode>,
);
