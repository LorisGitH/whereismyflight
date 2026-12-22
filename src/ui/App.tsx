import { useTranslation } from 'react-i18next';

export function App() {
  const { t } = useTranslation();

  return (
    <div className="shell">
      <header className="shell__header">
        <h1 className="shell__title">{t('app.name')}</h1>
        <p className="shell__tagline">{t('app.tagline')}</p>
      </header>
      <main className="shell__main">
        <section className="empty" aria-labelledby="empty-title">
          <h2 id="empty-title" className="empty__title">
            {t('trackedFlights.emptyTitle')}
          </h2>
          <p className="empty__body">{t('trackedFlights.emptyBody')}</p>
        </section>
      </main>
    </div>
  );
}
