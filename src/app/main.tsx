import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { openDatabase } from '../storage/database';
import { createDexieSettingsRepository } from '../storage/dexieSettingsRepository';
import { createDexieTrackedFlightRepository } from '../storage/dexieTrackedFlightRepository';
import { App } from '../ui/App';
import { createI18n } from '../ui/i18n/i18n';
import '../ui/styles.css';
import { requestPersistentStorage } from './persistentStorage';
import { createProxyApi } from './proxyApi';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Missing #root element in index.html');
}

const database = openDatabase();
const trackedFlights = createDexieTrackedFlightRepository(database);

void requestPersistentStorage(navigator.storage);
// Tracked Flights that are over are deleted on start (ADR 0005). A storage failure
// here shows up on the screens, which load from the same database.
trackedFlights.removeOver(Date.now()).catch(() => undefined);

createRoot(rootElement).render(
  <StrictMode>
    <I18nextProvider i18n={createI18n()}>
      <App
        trackedFlights={trackedFlights}
        settings={createDexieSettingsRepository(database)}
        proxy={createProxyApi()}
      />
    </I18nextProvider>
  </StrictMode>,
);
