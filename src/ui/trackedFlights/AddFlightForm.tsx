import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { CalendarDate } from '../../domain/calendarDate';
import {
  parseTrackedFlight,
  type TrackedFlight,
  type TrackedFlightErrors,
} from '../../domain/flight/trackedFlight';
import { TextField } from '../form/TextField';

interface AddFlightFormProps {
  /** Today on the phone, the date picker's default. */
  today: CalendarDate;
  onAdd: (flight: TrackedFlight) => Promise<'added' | 'duplicate'>;
}

export function AddFlightForm({ today, onAdd }: AddFlightFormProps) {
  const { t } = useTranslation();
  const [flightNumber, setFlightNumber] = useState('');
  const [date, setDate] = useState(today);
  const [errors, setErrors] = useState<TrackedFlightErrors>({});
  const [problem, setProblem] = useState<'duplicate' | 'saveFailed'>();

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(undefined);
    const parsed = parseTrackedFlight({ flightNumber, date });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    try {
      if ((await onAdd(parsed.value)) === 'duplicate') {
        setProblem('duplicate');
        return;
      }
      setFlightNumber('');
    } catch {
      setProblem('saveFailed');
    }
  };

  return (
    <section className="card" aria-labelledby="add-flight-title">
      <h2 id="add-flight-title" className="card__title">
        {t('addFlight.title')}
      </h2>
      <form
        className="form"
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <div className="form__row">
          <TextField
            label={t('addFlight.flightNumber')}
            placeholder={t('addFlight.flightNumberPlaceholder')}
            value={flightNumber}
            onChange={setFlightNumber}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            error={
              errors.flightNumber &&
              t(`addFlight.flightNumberErrors.${errors.flightNumber}`)
            }
          />
          <TextField
            label={t('addFlight.date')}
            type="date"
            value={date}
            onChange={setDate}
            error={errors.date && t(`addFlight.dateErrors.${errors.date}`)}
          />
        </div>
        <div className="form__footer">
          <button type="submit" className="button">
            {t('addFlight.submit')}
          </button>
          {problem && (
            <p role="alert" className="field__error">
              {problem === 'duplicate'
                ? t('addFlight.duplicate')
                : t('app.saveFailed')}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
