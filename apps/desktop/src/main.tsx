import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { bootstrapDesktopApp } from './bootstrap';
import { ErrorBoundary } from './components';
import { getDesktopPreferences } from './features/settings/preferences';
import { applyDesktopTheme } from './features/settings/theme';
import './index.css';

applyDesktopTheme(getDesktopPreferences().theme);
bootstrapDesktopApp();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
