import { useTranslation } from 'react-i18next';
import { minimumTurnaround } from '../../domain/aircraft/minimumTurnaround';
import { whereabouts } from '../../domain/aircraft/whereabouts';
import type { Rotation } from '../../domain/flight/rotation';
import type { TrackedFlightRecord } from '../../domain/flight/trackedFlightRecord';
import { formatLocalTime } from '../time';
import type { TimeFormatter } from '../timeFormat';
import { describeLegTimes } from './describeLegTimes';
import { describeWhereabouts } from './describeWhereabouts';

interface PlaneSectionProps {
  record: TrackedFlightRecord;
  rotation: Rotation | undefined;
  /** The phone's time zone, for when a Swap was seen. */
  timeZone: string;
  time: TimeFormatter;
}

/** The Assignment, any Swap, and where the Aircraft is right now. */
export function PlaneSection({
  record,
  rotation,
  timeZone,
  time,
}: PlaneSectionProps) {
  const { t } = useTranslation();
  const { snapshot, lastSwap } = record;
  if (!snapshot) return null;
  const { assignment, plannedAircraftType } = snapshot.flight.operatingFlight;
  const { position } = snapshot;

  return (
    <section className="card" aria-labelledby="plane-title">
      <h3 id="plane-title" className="card__title">
        {t('plane.title')}
      </h3>
      {lastSwap && (
        <p className="alert">
          {t('plane.swap', {
            from: lastSwap.from,
            to: lastSwap.to,
            time: formatLocalTime(lastSwap.at, timeZone),
          })}
        </p>
      )}
      {assignment ? (
        <p className="plane__identity">
          {t('plane.assigned', {
            registration: assignment.registration,
            type: minimumTurnaround(assignment.aircraftType).name,
          })}
        </p>
      ) : (
        <>
          <p className="plane__identity">{t('plane.unassigned')}</p>
          <p>
            {describeLegTimes(snapshot.flight.operatingFlight.leg, t, time)}
          </p>
          {plannedAircraftType && (
            <p className="muted">
              {t('plane.planned', {
                type: minimumTurnaround(plannedAircraftType).name,
              })}
            </p>
          )}
        </>
      )}
      {assignment && position && rotation && (
        <>
          <p className="plane__whereabouts">
            {describeWhereabouts(whereabouts(position, rotation), t, time)}
          </p>
          <p className="credit">{t('plane.positionCredit')}</p>
        </>
      )}
    </section>
  );
}
