
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import * as serviceWorkerRegistration from './services/serviceWorkerRegistration';
import { initializeTutorHandlers } from './services/events/tutorHandlers';

// Boot logic handlers
initializeTutorHandlers();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Service Workers are origin-locked and often fail in specialized preview environments like usercontent.goog
// serviceWorkerRegistration.register();
