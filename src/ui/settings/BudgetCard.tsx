import { useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { MonthlyBudgetStatus, ProxyApi } from '../../domain/proxyApi';
import { formatCalendarDate } from '../time';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

/** The Monthly Budget as the Proxy counts it: spent so far, the limit, and the reset day. */
export function BudgetCard({
  proxy,
  accessCode,
}: {
  proxy: ProxyApi;
  accessCode: string;
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<
    MonthlyBudgetStatus | 'loading' | 'failed'
  >('loading');

  useEffect(() => {
    let active = true;
    proxy.fetchBudget(accessCode).then(
      (result) => {
        if (active) setStatus(result.ok ? result.value : 'failed');
      },
      () => {
        if (active) setStatus('failed');
      },
    );
    return () => {
      active = false;
    };
  }, [proxy, accessCode]);

  const body = () => {
    if (status === 'loading') return <p role="status">{t('app.loading')}</p>;
    if (status === 'failed') {
      return <p className="muted">{t('budget.unavailable')}</p>;
    }
    const { spentUsd, limitUsd, resetsOn } = status;
    const share = limitUsd > 0 ? Math.min(1, spentUsd / limitUsd) : 1;
    const usedUp = spentUsd >= limitUsd;
    const date = formatCalendarDate(resetsOn);
    return (
      <>
        <p className="budget__amount">
          {t('budget.spent', {
            spent: usd.format(spentUsd),
            limit: usd.format(limitUsd),
          })}
        </p>
        <span
          className={`budget__bar${usedUp ? ' budget__bar--used-up' : ''}`}
          style={{ '--share': String(share) } as CSSProperties}
          aria-hidden="true"
        />
        <p className="muted">{t('budget.explain')}</p>
        <p className={usedUp ? 'late' : 'muted'}>
          {usedUp
            ? t('budget.reached', { date })
            : t('budget.resetsOn', { date })}
        </p>
      </>
    );
  };

  return (
    <section className="card budget" aria-labelledby="budget-title">
      <h2 id="budget-title" className="card__title">
        {t('budget.title')}
      </h2>
      {body()}
    </section>
  );
}
