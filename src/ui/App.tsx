import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createTrackedFlightRefresher } from '../domain/flight/refresh';
import type { TrackedFlightRepository } from '../domain/flight/trackedFlightRepository';
import type { ProxyApi } from '../domain/proxyApi';
import type { Settings } from '../domain/settings/settings';
import type { SettingsRepository } from '../domain/settings/settingsRepository';
import { localDate, type Instant } from '../domain/time';
import { FlightScreen } from './flight/FlightScreen';
import { BackIcon, SettingsIcon } from './icons';
import { AccessCodeForm } from './settings/AccessCodeForm';
import { BudgetCard } from './settings/BudgetCard';
import { HomeScreen } from './trackedFlights/HomeScreen';

interface AppProps {
  trackedFlights: TrackedFlightRepository;
  settings: SettingsRepository;
  proxy: ProxyApi;
  now?: () => Instant;
  /** The phone's time zone, for "today". */
  timeZone?: string;
}

type Screen =
  { kind: 'home' } | { kind: 'settings' } | { kind: 'flight'; id: string };

export function App({
  trackedFlights,
  settings: settingsRepository,
  proxy,
  now = Date.now,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: AppProps) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<Settings | 'loading' | 'failed'>(
    'loading',
  );
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const accessCode =
    typeof settings === 'object' ? settings.accessCode : undefined;
  // One for the whole app, so no Tracked Flight is looked up twice at once.
  const refresher = useMemo(
    () =>
      accessCode === undefined
        ? undefined
        : createTrackedFlightRefresher({
            proxy,
            repository: trackedFlights,
            accessCode,
            now,
          }),
    [proxy, trackedFlights, accessCode, now],
  );

  useEffect(() => {
    settingsRepository.load().then(setSettings, () => {
      setSettings('failed');
    });
  }, [settingsRepository]);

  /** Applies a change at once, and keeps it for the next visit. */
  const changeSettings = (change: Partial<Settings>) => {
    if (typeof settings !== 'object') return;
    const next = { ...settings, ...change };
    setSettings(next);
    // A failed save only loses the choice for the next visit.
    settingsRepository.save(next).catch(() => undefined);
  };

  const saveAccessCode = async (accessCode: string) => {
    if (typeof settings !== 'object') return;
    const next = { ...settings, accessCode };
    await settingsRepository.save(next);
    setSettings(next);
  };

  const goHome = () => {
    setScreen({ kind: 'home' });
  };

  const content = () => {
    if (settings === 'loading') return <p role="status">{t('app.loading')}</p>;
    if (settings === 'failed') {
      return (
        <p role="alert" className="field__error">
          {t('app.storageUnavailable')}
        </p>
      );
    }
    if (settings.accessCode === undefined || !refresher) {
      return (
        <section className="card" aria-labelledby="access-title">
          <h2 id="access-title" className="card__title">
            {t('accessCode.title')}
          </h2>
          <p className="card__intro">{t('accessCode.intro')}</p>
          <AccessCodeForm
            proxy={proxy}
            submitLabel={t('accessCode.continue')}
            onAccepted={saveAccessCode}
          />
        </section>
      );
    }
    if (screen.kind === 'flight') {
      return (
        <FlightScreen
          id={screen.id}
          trackedFlights={trackedFlights}
          refresher={refresher}
          now={now}
          timeZone={timeZone}
          timeView={settings.timeView}
          clock={settings.clock}
          onTimeView={(timeView) => {
            changeSettings({ timeView });
          }}
          onClock={(clock) => {
            changeSettings({ clock });
          }}
          onBack={goHome}
        />
      );
    }
    if (screen.kind === 'settings') {
      return (
        <>
          <section className="card" aria-labelledby="settings-access-title">
            <h2 id="settings-access-title" className="card__title">
              {t('accessCode.title')}
            </h2>
            <AccessCodeForm
              proxy={proxy}
              initialCode={settings.accessCode}
              submitLabel={t('accessCode.save')}
              onAccepted={saveAccessCode}
            />
          </section>
          <BudgetCard proxy={proxy} accessCode={settings.accessCode} />
        </>
      );
    }
    return (
      <HomeScreen
        trackedFlights={trackedFlights}
        refresher={refresher}
        now={now}
        today={localDate(now(), timeZone)}
        clock={settings.clock}
        timeZone={timeZone}
        onOpen={(id) => {
          setScreen({ kind: 'flight', id });
        }}
      />
    );
  };

  const ready =
    typeof settings === 'object' && settings.accessCode !== undefined;

  /** The Tracked Flight screen has its own header, with the flight number. */
  const header = () => {
    if (!ready) {
      return (
        <header className="screen-header">
          <div className="screen-header__title">
            <h1 className="screen-title">{t('app.name')}</h1>
            <p className="muted">{t('app.tagline')}</p>
          </div>
        </header>
      );
    }
    if (screen.kind === 'settings') {
      return (
        <header className="screen-header">
          <button
            type="button"
            className="icon-button"
            aria-label={t('nav.back')}
            onClick={goHome}
          >
            <BackIcon />
          </button>
          <h1 className="screen-title">{t('settings.title')}</h1>
        </header>
      );
    }
    if (screen.kind === 'home') {
      return (
        <header className="screen-header">
          <h1 className="screen-title screen-title--large">
            {t('trackedFlights.title')}
          </h1>
          <button
            type="button"
            className="icon-button"
            aria-label={t('nav.settings')}
            onClick={() => {
              setScreen({ kind: 'settings' });
            }}
          >
            <SettingsIcon />
          </button>
        </header>
      );
    }
    return null;
  };

  return (
    <div className="shell">
      {header()}
      <main className="shell__main">{content()}</main>
    </div>
  );
}
