import { render } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import type { TrackedFlightRepository } from '../domain/flight/trackedFlightRepository';
import type { ProxyApi } from '../domain/proxyApi';
import type { SettingsRepository } from '../domain/settings/settingsRepository';
import { App } from '../ui/App';
import { createI18n } from '../ui/i18n/i18n';
import {
  fakeProxy,
  inMemorySettings,
  inMemoryTrackedFlights,
} from './inMemoryRepositories';

/** 11:00 in Paris on Tuesday 22 December 2026. */
export const NOW = Date.parse('2026-12-22T10:00:00Z');
export const ACCESS_CODE = 'correct-code';

export function renderApp(
  options: {
    trackedFlights?: TrackedFlightRepository;
    settings?: SettingsRepository;
    proxy?: ProxyApi;
    /** The phone's time zone; Paris by default. */
    timeZone?: string;
  } = {},
) {
  const trackedFlights = options.trackedFlights ?? inMemoryTrackedFlights();
  const settings =
    options.settings ?? inMemorySettings({ accessCode: ACCESS_CODE });
  return render(
    <I18nextProvider i18n={createI18n()}>
      <App
        trackedFlights={trackedFlights}
        settings={settings}
        proxy={options.proxy ?? fakeProxy(ACCESS_CODE)}
        now={() => NOW}
        timeZone={options.timeZone ?? 'Europe/Paris'}
      />
    </I18nextProvider>,
  );
}
