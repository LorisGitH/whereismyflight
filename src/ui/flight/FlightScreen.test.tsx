// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  newTrackedFlightRecord,
  recordSnapshot,
  type TrackedFlightRecord,
} from '../../domain/flight/trackedFlightRecord';
import { ACCESS_CODE, NOW, renderApp } from '../../test/appFixtures';
import {
  AF1504,
  AIRBORNE_INBOUND,
  OWN_LEG,
  assignedAnswer,
  unassignedAnswer,
} from '../../test/flightFixtures';
import {
  fakeProxy,
  inMemorySettings,
  inMemoryTrackedFlights,
  type FakeProxyAnswers,
} from '../../test/inMemoryRepositories';

const FETCHED_EARLIER = Date.parse('2026-12-22T09:02:00Z');

/** AF1504 as last fetched at 10:02 in Paris. */
function withSnapshot(): TrackedFlightRecord {
  return recordSnapshot(newTrackedFlightRecord(AF1504, NOW), {
    fetchedAt: FETCHED_EARLIER,
    flight: assignedAnswer(),
    position: AIRBORNE_INBOUND,
  });
}

async function openFlight(
  answers: FakeProxyAnswers,
  options: { record?: TrackedFlightRecord; reachable?: boolean } = {},
) {
  const user = userEvent.setup();
  const trackedFlights = inMemoryTrackedFlights([
    options.record ?? newTrackedFlightRecord(AF1504, NOW),
  ]);
  const proxy = fakeProxy(ACCESS_CODE, options.reachable ?? true, answers);
  renderApp({ trackedFlights, proxy });
  await user.click(
    await screen.findByRole('button', { name: 'Open AF1504 on Tue 22 Dec' }),
  );
  await screen.findByRole('heading', { level: 2, name: 'AF1504' });
  return { user, trackedFlights, proxy };
}

const section = (name: string) => within(screen.getByRole('region', { name }));

describe('the Tracked Flight screen', () => {
  it('shows the plane, where it is, and the Predicted Departure from a late Inbound Leg', async () => {
    const { trackedFlights, proxy } = await openFlight({
      flight: { ok: true, value: assignedAnswer() },
      position: { ok: true, value: AIRBORNE_INBOUND },
    });

    expect(await screen.findByText('Updated just now')).toBeInTheDocument();
    expect(screen.getByText('Paris CDG → Nice NCE')).toBeInTheDocument();
    expect(
      screen.getByText('Scheduled departure 14:30 CDG'),
    ).toBeInTheDocument();

    const plane = section('Your plane');
    expect(plane.getByText('Plane F-GKXC · A320neo')).toBeInTheDocument();
    expect(
      plane.getByText('In the air from Lisbon, lands 14:05 CDG'),
    ).toBeInTheDocument();
    expect(
      plane.getByText('Position data: adsb.lol contributors (ODbL)'),
    ).toBeInTheDocument();

    const prediction = section('Departure');
    expect(prediction.getByText('Estimate')).toBeInTheDocument();
    expect(prediction.getByText('14:40 CDG')).toBeInTheDocument();
    expect(prediction.getByText('Predicted departure')).toBeInTheDocument();
    expect(prediction.getByText('+10 min')).toBeInTheDocument();
    expect(
      prediction.getByText('Inbound AF7521 expected at 14:05 CDG'),
    ).toBeInTheDocument();
    expect(
      prediction.getByText('+ 35 min turnaround (A320neo)'),
    ).toBeInTheDocument();
    expect(prediction.getByText('= 14:40 CDG')).toBeInTheDocument();
    expect(
      prediction.getByText('Airline: 14:30 CDG (scheduled)'),
    ).toBeInTheDocument();

    expect(proxy.calls).toEqual(['flight 2026-12-22', 'position F-GKXC']);
    expect(
      trackedFlights.records.get('AF1504:2026-12-22')?.snapshot?.fetchedAt,
    ).toBe(NOW);
  });

  it('lists the Rotation with its Turnarounds, highlighting the Inbound Leg', async () => {
    await openFlight({
      flight: { ok: true, value: assignedAnswer() },
      position: { ok: true, value: AIRBORNE_INBOUND },
    });

    const day = within(
      await screen.findByRole('list', { name: "The plane's day" }),
    );
    const legs = day.getAllByRole('listitem').map((item) => item.textContent);
    expect(legs).toEqual([
      expect.stringContaining('AF7520 CDG → LIS'),
      expect.stringContaining('66 min on the ground at LIS'),
      expect.stringContaining('AF7521 LIS → CDG'),
      expect.stringContaining('25 min on the ground at CDG'),
      expect.stringContaining('AF1504 CDG → NCE'),
    ]);
    expect(legs[0]).toContain('Departure 08:03 CDG (actual)');
    expect(legs[0]).toContain('Landed');
    expect(legs[2]).toContain('Inbound');
    expect(legs[2]).toContain('Arrival 14:05 CDG (expected)');
    expect(legs[4]).toContain('Your flight');
  });

  it('shows an Unassigned flight with its Airline Times and planned type', async () => {
    const { proxy } = await openFlight({
      flight: { ok: true, value: unassignedAnswer() },
    });

    const plane = section('Your plane');
    expect(
      await plane.findByText('Plane not assigned yet'),
    ).toBeInTheDocument();
    expect(plane.getByText('Planned aircraft: A318')).toBeInTheDocument();
    expect(
      section('Departure').getByText(
        'No prediction until a plane is assigned.',
      ),
    ).toBeInTheDocument();
    expect(proxy.calls).toEqual(['flight 2026-12-22']);
  });

  it('alerts when the airline swapped the plane', async () => {
    const record = recordSnapshot(newTrackedFlightRecord(AF1504, NOW), {
      fetchedAt: FETCHED_EARLIER,
      flight: assignedAnswer('F-HBXA'),
    });
    const { trackedFlights } = await openFlight(
      { flight: { ok: true, value: assignedAnswer('F-GKXC') } },
      { record },
    );

    expect(
      await screen.findByText('Plane changed: F-HBXA → F-GKXC at 11:00'),
    ).toBeInTheDocument();
    expect(trackedFlights.records.get(record.id)?.lastSeen?.registration).toBe(
      'F-GKXC',
    );
  });

  it('explains why there is no prediction without an Inbound Leg', async () => {
    await openFlight({
      flight: { ok: true, value: assignedAnswer('F-GKXC', [OWN_LEG]) },
      position: { ok: true, value: { kind: 'notSeen' } },
    });

    expect(
      await screen.findByText(
        "No prediction: this is the plane's first flight after its overnight stop.",
      ),
    ).toBeInTheDocument();
  });

  it('shows the last Snapshot offline', async () => {
    await openFlight({}, { record: withSnapshot(), reachable: false });

    expect(
      await screen.findByText('Offline · updated 10:02'),
    ).toBeInTheDocument();
    expect(
      section('Your plane').getByText('Plane F-GKXC · A320neo'),
    ).toBeInTheDocument();
  });

  it('says when the Monthly Budget is used up, keeping the last Snapshot', async () => {
    await openFlight(
      { flight: { ok: false, error: 'budgetReached', until: '2027-01-01' } },
      { record: withSnapshot() },
    );

    expect(
      await screen.findByText(
        "This month's lookups are used up until Fri 1 Jan.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Updated 58 min ago')).toBeInTheDocument();
    expect(section('Departure').getByText('14:40 CDG')).toBeInTheDocument();
  });

  it('says when the Access Code is refused', async () => {
    const user = userEvent.setup();
    renderApp({
      trackedFlights: inMemoryTrackedFlights([
        newTrackedFlightRecord(AF1504, NOW),
      ]),
      proxy: fakeProxy('another-code'),
    });
    await user.click(
      await screen.findByRole('button', { name: 'Open AF1504 on Tue 22 Dec' }),
    );

    expect(
      await screen.findByText(
        'The server refused the Access Code. Check it in Settings.',
      ),
    ).toBeInTheDocument();
  });

  it('says when the flight does not exist', async () => {
    await openFlight({ flight: { ok: false, error: 'flightNotFound' } });

    expect(
      await screen.findByText(
        'No flight AF1504 found on Tue 22 Dec. Check the number and date on your ticket.',
      ),
    ).toBeInTheDocument();
  });

  it('goes back to the list', async () => {
    const { user } = await openFlight({
      flight: { ok: true, value: assignedAnswer() },
    });

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(
      await screen.findByRole('heading', { name: 'Add a flight' }),
    ).toBeInTheDocument();
  });

  it('refreshes on demand', async () => {
    const { user, proxy } = await openFlight({
      flight: { ok: true, value: assignedAnswer() },
      position: { ok: true, value: AIRBORNE_INBOUND },
    });
    await screen.findByText('Updated just now');

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => {
      expect(proxy.calls).toHaveLength(4);
    });
    expect(
      await screen.findByRole('button', { name: 'Refresh' }),
    ).toBeEnabled();
  });

  it('does not look up a flight beyond the Lookahead Window', async () => {
    const user = userEvent.setup();
    const proxy = fakeProxy(ACCESS_CODE, true, {
      flight: { ok: true, value: assignedAnswer() },
    });
    renderApp({
      trackedFlights: inMemoryTrackedFlights([
        newTrackedFlightRecord({ ...AF1504, date: '2026-12-30' }, NOW),
      ]),
      proxy,
    });
    await user.click(
      await screen.findByRole('button', { name: 'Open AF1504 on Wed 30 Dec' }),
    );

    expect(
      await screen.findByText('Lookups start 2 days before departure.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    expect(proxy.calls).toEqual([]);
  });

  it('stops looking up a flight once it has left', async () => {
    const departed = recordSnapshot(newTrackedFlightRecord(AF1504, NOW), {
      fetchedAt: FETCHED_EARLIER,
      flight: {
        ...assignedAnswer(),
        operatingFlight: {
          ...assignedAnswer().operatingFlight,
          leg: { ...OWN_LEG, status: 'departed' },
        },
      },
    });
    const { proxy } = await openFlight(
      { flight: { ok: true, value: assignedAnswer() } },
      { record: departed },
    );

    expect(await screen.findByText('Updated 58 min ago')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    expect(proxy.calls).toEqual([]);
  });

  it('switches the headline to the airline’s time, and keeps the choice', async () => {
    const settings = inMemorySettings({ accessCode: ACCESS_CODE });
    const user = userEvent.setup();
    renderApp({
      settings,
      trackedFlights: inMemoryTrackedFlights([withSnapshot()]),
      proxy: fakeProxy(ACCESS_CODE, true, {
        flight: { ok: true, value: assignedAnswer() },
        position: { ok: true, value: AIRBORNE_INBOUND },
      }),
    });
    await user.click(
      await screen.findByRole('button', { name: 'Open AF1504 on Tue 22 Dec' }),
    );

    await user.click(await screen.findByRole('radio', { name: 'Airline' }));

    const departure = section('Departure');
    expect(departure.getByText('Airline time')).toBeInTheDocument();
    expect(departure.getByText('14:30 CDG')).toBeInTheDocument();
    expect(
      departure.getByText('Predicted: 14:40 CDG (+10 min)'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(settings.current().timeView).toBe('airline');
    });
  });

  it('shows every time in the phone’s time zone, naming it once', async () => {
    const settings = inMemorySettings({ accessCode: ACCESS_CODE });
    const user = userEvent.setup();
    renderApp({
      settings,
      timeZone: 'America/New_York',
      trackedFlights: inMemoryTrackedFlights([withSnapshot()]),
      proxy: fakeProxy(ACCESS_CODE, true, {
        flight: { ok: true, value: assignedAnswer() },
        position: { ok: true, value: AIRBORNE_INBOUND },
      }),
    });
    await user.click(
      await screen.findByRole('button', { name: 'Open AF1504 on Tue 22 Dec' }),
    );

    await user.click(await screen.findByRole('radio', { name: 'Phone time' }));

    expect(
      screen.getByText("Times in your phone's time zone (GMT-5)"),
    ).toBeInTheDocument();
    expect(section('Departure').getByText('08:40')).toBeInTheDocument();
    expect(
      section('Your plane').getByText('In the air from Lisbon, lands 08:05'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(settings.current().clock).toBe('device');
    });
  });

  it('opens with the choices saved last time', async () => {
    const user = userEvent.setup();
    renderApp({
      settings: inMemorySettings({
        accessCode: ACCESS_CODE,
        timeView: 'airline',
        clock: 'device',
      }),
      trackedFlights: inMemoryTrackedFlights([withSnapshot()]),
      proxy: fakeProxy(ACCESS_CODE, false),
    });
    await user.click(
      await screen.findByRole('button', { name: 'Open AF1504 on Tue 22 Dec' }),
    );

    expect(await screen.findByRole('radio', { name: 'Airline' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Phone time' })).toBeChecked();
    expect(section('Departure').getByText('Airline time')).toBeInTheDocument();
  });
});
