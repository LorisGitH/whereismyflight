import { useId, type InputHTMLAttributes } from 'react';
import { describedBy } from './describedBy';

interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id' | 'value' | 'onChange'
> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string | undefined;
}

/** A labelled input with an optional hint and an inline error, as in letsgetfit. */
export function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  ...inputProps
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
        {hint !== undefined && (
          <span id={hintId} className="field__hint">
            {hint}
          </span>
        )}
      </label>
      <input
        {...inputProps}
        id={id}
        className="field__input"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy(error !== undefined && errorId)}
      />
      {error !== undefined && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}
