import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { bootstrapDesktopApp } from './bootstrap';
import { ErrorBoundary } from './components';
import './index.css';

bootstrapDesktopApp();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
