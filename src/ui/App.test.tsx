// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { FlightAnswer } from '../domain/flight/flightAnswer';
import { leg } from '../domain/flight/legFixtures';
import {
  newTrackedFlightRecord,
  recordSnapshot,
} from '../domain/flight/trackedFlightRecord';
import type { SettingsRepository } from '../domain/settings/settingsRepository';
import { ACCESS_CODE, NOW, renderApp } from '../test/appFixtures';
import {
  fakeProxy,
  inMemorySettings,
  inMemoryTrackedFlights,
} from '../test/inMemoryRepositories';

const AF1504 = {
  flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
  date: '2026-12-22',
} as const;

/** AF1504 Paris → Nice, its A320neo arriving from Lisbon 5 minutes late. */
function fetchedAnswer(): FlightAnswer {
  const inbound = leg({
    id: 'inbound',
    from: 'LIS',
    to: 'CDG',
    departs: '2026-12-22T10:30',
    arrives: '2026-12-22T13:00',
    estimatedArrival: '2026-12-22T13:05',
  });
  const own = leg({
    id: 'own',
    from: 'CDG',
    to: 'NCE',
    departs: '2026-12-22T13:30',
    arrives: '2026-12-22T15:00',
  });
  return {
    operatingFlight: {
      leg: own,
      codeshare: false,
      assignment: { registration: 'F-GKXC', aircraftType: 'A20N' },
    },
    legs: [inbound, own],
  };
}

async function list() {
  return within(await screen.findByRole('list', { name: 'Your flights' }));
}

describe('first run', () => {
  it('asks for the Access Code and refuses a wrong one', async () => {
    const user = userEvent.setup();
    const settings = inMemorySettings();
    renderApp({ settings });

    await user.type(await screen.findByLabelText('Access Code'), 'guess');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Wrong code')).toBeInTheDocument();
    expect(settings.current().accessCode).toBeUndefined();
  });

  it('keeps a correct Access Code and opens the flights', async () => {
    const user = userEvent.setup();
    const settings = inMemorySettings();
    renderApp({ settings });

    await user.type(await screen.findByLabelText('Access Code'), ACCESS_CODE);
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(
      await screen.findByRole('heading', { name: 'No Tracked Flights yet' }),
    ).toBeInTheDocument();
    expect(settings.current().accessCode).toBe(ACCESS_CODE);
  });

  it('says when the server cannot be reached', async () => {
    const user = userEvent.setup();
    renderApp({
      settings: inMemorySettings(),
      proxy: fakeProxy(ACCESS_CODE, false),
    });

    await user.type(await screen.findByLabelText('Access Code'), ACCESS_CODE);
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(
      await screen.findByText(
        "Couldn't reach the server. Check your connection and try again.",
      ),
    ).toBeInTheDocument();
  });
});

describe('adding a flight', () => {
  it('adds the flight number for today by default', async () => {
    const user = userEvent.setup();
    const trackedFlights = inMemoryTrackedFlights();
    renderApp({ trackedFlights });

    const flightNumber = await screen.findByLabelText(/Flight number/);
    expect(screen.getByLabelText('Departure date')).toHaveValue('2026-12-22');
    await user.type(flightNumber, 'af 1504');
    await user.click(screen.getByRole('button', { name: 'Add flight' }));

    const flights = await list();
    expect(flights.getByText('AF1504')).toBeInTheDocument();
    expect(flights.getByText('Tue 22 Dec')).toBeInTheDocument();
    expect(flights.getByText('Not looked up yet')).toBeInTheDocument();
    expect(flightNumber).toHaveValue('');
    expect([...trackedFlights.records.keys()]).toEqual(['AF1504:2026-12-22']);
  });

  it('explains what is wrong with a flight number', async () => {
    const user = userEvent.setup();
    const trackedFlights = inMemoryTrackedFlights();
    renderApp({ trackedFlights });

    await user.type(await screen.findByLabelText(/Flight number/), 'AF');
    await user.click(screen.getByRole('button', { name: 'Add flight' }));

    expect(
      await screen.findByText('Add the number after the airline code'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Flight number/)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(trackedFlights.records.size).toBe(0);
  });

  it('refuses a flight that is already tracked', async () => {
    const user = userEvent.setup();
    renderApp({
      trackedFlights: inMemoryTrackedFlights([
        newTrackedFlightRecord(AF1504, NOW),
      ]),
    });

    await user.type(await screen.findByLabelText(/Flight number/), 'AF1504');
    await user.click(screen.getByRole('button', { name: 'Add flight' }));

    expect(
      await screen.findByText("You're already tracking this flight"),
    ).toBeInTheDocument();
  });
});

describe('the list of flights', () => {
  it('shows the route, the plane and the Predicted Departure and Arrival once looked up', async () => {
    const record = recordSnapshot(newTrackedFlightRecord(AF1504, NOW), {
      fetchedAt: NOW,
      flight: fetchedAnswer(),
    });
    renderApp({ trackedFlights: inMemoryTrackedFlights([record]) });

    const flights = await list();
    expect(flights.getByText('CDG')).toBeInTheDocument();
    expect(flights.getByText('NCE')).toBeInTheDocument();
    expect(flights.getByText('14:40')).toBeInTheDocument();
    expect(flights.getByText('+10 min late')).toBeInTheDocument();
    expect(flights.getByText('16:10')).toBeInTheDocument();
    expect(flights.getByText('Leaves in 3h 40m')).toBeInTheDocument();
    expect(flights.getByText('AF1504 · F-GKXC')).toBeInTheDocument();
  });

  it('says when a flight is too far ahead to look up', async () => {
    renderApp({
      trackedFlights: inMemoryTrackedFlights([
        newTrackedFlightRecord({ ...AF1504, date: '2026-12-30' }, NOW),
      ]),
    });

    expect(
      (await list()).getByText('Lookups start 2 days before departure'),
    ).toBeInTheDocument();
  });

  it('removes a flight', async () => {
    const user = userEvent.setup();
    const trackedFlights = inMemoryTrackedFlights([
      newTrackedFlightRecord(AF1504, NOW),
    ]);
    renderApp({ trackedFlights });

    await user.click(
      await screen.findByRole('button', {
        name: 'Remove AF1504 on Tue 22 Dec',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: 'No Tracked Flights yet' }),
    ).toBeInTheDocument();
    expect(trackedFlights.records.size).toBe(0);
  });
});

describe('settings', () => {
  it('changes the Access Code', async () => {
    const user = userEvent.setup();
    const settings = inMemorySettings({ accessCode: 'old-code' });
    renderApp({ settings, proxy: fakeProxy('new-code') });

    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const field = await screen.findByLabelText('Access Code');
    await user.clear(field);
    await user.type(field, 'new-code');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(settings.current().accessCode).toBe('new-code');
    });
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      await screen.findByRole('heading', { name: 'Add a flight' }),
    ).toBeInTheDocument();
  });

  it('shows the Monthly Budget spent this month', async () => {
    const user = userEvent.setup();
    renderApp({
      proxy: fakeProxy(ACCESS_CODE, true, {
        budget: {
          ok: true,
          value: { spentUsd: 0.43, limitUsd: 4.5, resetsOn: '2027-01-01' },
        },
      }),
    });

    await user.click(await screen.findByRole('button', { name: 'Settings' }));

    const budget = within(
      await screen.findByRole('region', { name: 'Monthly Budget' }),
    );
    expect(await budget.findByText('$0.43 of $4.50')).toBeInTheDocument();
    expect(budget.getByText('Resets on Fri 1 Jan')).toBeInTheDocument();
  });

  it('says when the Monthly Budget cannot be read', async () => {
    const user = userEvent.setup();
    renderApp({
      proxy: fakeProxy(ACCESS_CODE, true, {
        budget: { ok: false, error: 'providerUnavailable' },
      }),
    });

    await user.click(await screen.findByRole('button', { name: 'Settings' }));

    expect(
      await screen.findByText("Couldn't read the Monthly Budget right now."),
    ).toBeInTheDocument();
  });

  it('says when the phone cannot store anything', async () => {
    const broken: SettingsRepository = {
      load: () => Promise.reject(new Error('blocked')),
      save: () => Promise.reject(new Error('blocked')),
    };
    renderApp({ settings: broken });

    expect(
      await screen.findByText(
        "WhereIsMyFlight can't store data in this browser. Private browsing can block storage: try a normal window.",
      ),
    ).toBeInTheDocument();
  });
});

describe('refreshing the list', () => {
  it('looks up stale flights within the Lookahead Window when the app opens', async () => {
    const proxy = fakeProxy(ACCESS_CODE, true, {
      flight: { ok: true, value: fetchedAnswer() },
      position: { ok: true, value: { kind: 'notSeen' } },
    });
    renderApp({
      trackedFlights: inMemoryTrackedFlights([
        newTrackedFlightRecord(AF1504, NOW),
        newTrackedFlightRecord({ ...AF1504, date: '2026-12-30' }, NOW),
      ]),
      proxy,
    });

    expect(await screen.findByText('AF1504 · F-GKXC')).toBeInTheDocument();
    expect(proxy.calls).toEqual(['flight 2026-12-22', 'position F-GKXC']);
  });

  it('leaves alone a flight looked up less than 5 minutes ago', async () => {
    const proxy = fakeProxy(ACCESS_CODE, true, {
      flight: { ok: true, value: fetchedAnswer() },
    });
    const fresh = recordSnapshot(newTrackedFlightRecord(AF1504, NOW), {
      fetchedAt: NOW - 2 * 60_000,
      flight: fetchedAnswer(),
    });
    renderApp({ trackedFlights: inMemoryTrackedFlights([fresh]), proxy });

    await screen.findByText('AF1504 · F-GKXC');
    expect(proxy.calls).toEqual([]);
  });

  it('looks up a flight as soon as it is added', async () => {
    const user = userEvent.setup();
    const proxy = fakeProxy(ACCESS_CODE, true, {
      flight: { ok: true, value: fetchedAnswer() },
      position: { ok: true, value: { kind: 'notSeen' } },
    });
    renderApp({ proxy });

    await user.type(await screen.findByLabelText(/Flight number/), 'AF1504');
    await user.click(screen.getByRole('button', { name: 'Add flight' }));

    expect(await screen.findByText('AF1504 · F-GKXC')).toBeInTheDocument();
  });
});
