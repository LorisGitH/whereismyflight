import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { openDatabase } from '../storage/database';
import { createDexieTrackedFlightRepository } from '../storage/dexieTrackedFlightRepository';
import { App } from '../ui/App';
import { createI18n } from '../ui/i18n/i18n';
import '../ui/styles.css';
import { requestPersistentStorage } from './persistentStorage';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Missing #root element in index.html');
}

const database = openDatabase();
const trackedFlights = createDexieTrackedFlightRepository(database);

void requestPersistentStorage(navigator.storage);
// Tracked Flights that are over are deleted on start (ADR 0005); the screens (#12) show
// any storage problem, so a failure here is left for them to report.
trackedFlights.removeOver(Date.now()).catch(() => undefined);

createRoot(rootElement).render(
  <StrictMode>
    <I18nextProvider i18n={createI18n()}>
      <App />
    </I18nextProvider>
  </StrictMode>,
);
