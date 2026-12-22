import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { ProxyApi } from '../../domain/proxyApi';
import { TextField } from '../form/TextField';

type Status =
  'idle' | 'checking' | 'wrong' | 'unreachable' | 'saveFailed' | 'saved';

interface AccessCodeFormProps {
  proxy: ProxyApi;
  initialCode?: string | undefined;
  submitLabel: string;
  /** Called with a code the Proxy accepted; it saves it. */
  onAccepted: (code: string) => Promise<void>;
}

/** Checks an Access Code with the Proxy before keeping it (ADR 0004). */
export function AccessCodeForm({
  proxy,
  initialCode = '',
  submitLabel,
  onAccepted,
}: AccessCodeFormProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState(initialCode);
  const [status, setStatus] = useState<Status>('idle');

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = code.trim();
    if (trimmed === '') return;
    setStatus('checking');
    const answer = await proxy.checkAccessCode(trimmed);
    if (answer !== 'valid') {
      setStatus(answer);
      return;
    }
    try {
      await onAccepted(trimmed);
      setStatus('saved');
    } catch {
      setStatus('saveFailed');
    }
  };

  const error =
    status === 'wrong'
      ? t('accessCode.wrong')
      : status === 'unreachable'
        ? t('accessCode.unreachable')
        : status === 'saveFailed'
          ? t('app.saveFailed')
          : undefined;

  return (
    <form className="form" onSubmit={(event) => void submit(event)}>
      <TextField
        label={t('accessCode.label')}
        type="password"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={code}
        onChange={(value) => {
          setCode(value);
          setStatus('idle');
        }}
        error={error}
        required
      />
      <div className="form__footer">
        <button
          type="submit"
          className="button"
          disabled={status === 'checking'}
        >
          {status === 'checking' ? t('accessCode.checking') : submitLabel}
        </button>
        {status === 'saved' && (
          <p role="status" className="form__saved">
            {t('accessCode.saved')}
          </p>
        )}
      </div>
    </form>
  );
}
