// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { createI18n } from './i18n/i18n';

describe('App shell', () => {
  it('shows that there are no Tracked Flights yet', () => {
    render(
      <I18nextProvider i18n={createI18n()}>
        <App />
      </I18nextProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'WhereIsMyFlight' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'No Tracked Flights yet' }),
    ).toBeInTheDocument();
  });
});
