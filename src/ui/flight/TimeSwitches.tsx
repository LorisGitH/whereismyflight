import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { Clock, TimeView } from '../../domain/settings/settings';

interface TimeSwitchesProps {
  timeView: TimeView;
  clock: Clock;
  onTimeView: (timeView: TimeView) => void;
  onClock: (clock: Clock) => void;
}

/** The Time View and Clock choices, as two small segmented controls. */
export function TimeSwitches({
  timeView,
  clock,
  onTimeView,
  onClock,
}: TimeSwitchesProps) {
  const { t } = useTranslation();
  const id = useId();

  const group = <Value extends string>(
    name: string,
    legend: string,
    choices: readonly { value: Value; label: string }[],
    selected: Value,
    onSelect: (value: Value) => void,
  ) => (
    <fieldset className="switch">
      <legend className="switch__legend">{legend}</legend>
      <div className="switch__choices">
        {choices.map((choice) => (
          <label key={choice.value} className="switch__choice">
            <input
              type="radio"
              name={`${id}-${name}`}
              value={choice.value}
              checked={selected === choice.value}
              onChange={() => {
                onSelect(choice.value);
              }}
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="switches">
      {group(
        'timeView',
        t('switches.timeView'),
        [
          { value: 'predicted', label: t('switches.predicted') },
          { value: 'airline', label: t('switches.airline') },
        ],
        timeView,
        onTimeView,
      )}
      {group(
        'clock',
        t('switches.clock'),
        [
          { value: 'airport', label: t('switches.airport') },
          { value: 'device', label: t('switches.device') },
        ],
        clock,
        onClock,
      )}
    </div>
  );
}
