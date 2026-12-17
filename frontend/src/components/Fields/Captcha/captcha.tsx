import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { CaptchaChallenge } from '../../../types';
import { getCaptcha } from '../../../services/authService';
import Button from '../../Button';
import Input from '../Input';

/*
 * The sign-in security code: a picture made by the server, a refresh button, a countdown and the field to type it in.
 * The picture is replaced on its own when the countdown ends; typing starts again with an empty field.
 * The code is case-sensitive, and the browser never knows the answer.
 *
 * value / onChange   the text typed (controlled by the page)
 * onLoaded(id)       called with the id of the code on screen ('' while there is none)
 * refreshSignal      change this number to load a new code (after a failed sign-in, which uses the code up)
 */
interface CaptchaProps {
  value: string;
  onChange: (value: string) => void;
  onLoaded: (captchaId: string) => void;
  refreshSignal?: number;
  error?: string;
}

export default function Captcha({ value, onChange, onLoaded, refreshSignal = 0, error }: CaptchaProps) {
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [failed, setFailed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const load = useCallback(async () => {
    setFailed(false);
    onChange('');
    try {
      const next = await getCaptcha();
      setCaptcha(next);
      setSecondsLeft(next.expires_in);
      onLoaded(next.captcha_id);
    } catch {
      setCaptcha(null);
      setFailed(true);
      onLoaded('');
    }
  }, [onChange, onLoaded]);

  // First code, and a new one whenever the page asks for it.
  useEffect(() => {
    void load();
  }, [load, refreshSignal]);

  // Count down once a second; at zero, replace the code.
  useEffect(() => {
    if (!captcha) return undefined;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [captcha]);

  useEffect(() => {
    if (captcha && secondsLeft <= 0) void load();
  }, [captcha, secondsLeft, load]);

  const share = captcha ? Math.max(0, secondsLeft) / captcha.expires_in : 0;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="captcha" className="text-sm font-medium text-ink-secondary">
        Security code<span className="text-error"> *</span>
      </label>
      <div className="flex items-center gap-2">
        {captcha ? (
          <img
            src={captcha.image}
            alt="Security code"
            draggable={false}
            className="box-border h-[var(--spacing-control)] w-0 min-w-0 flex-1 basis-0 select-none rounded-sm border border-line-strong bg-surface-subtle object-cover"
          />
        ) : (
          <span className="grid h-[var(--spacing-control)] w-0 min-w-0 flex-1 basis-0 place-items-center rounded-sm border border-line-strong bg-surface-subtle text-xs text-ink-tertiary">
            {failed ? 'Not loaded' : 'Loading…'}
          </span>
        )}
        <Button variant="secondary" className="shrink-0 px-2.5" aria-label="Get a new security code" onClick={() => void load()}>
          <RefreshCw size={15} aria-hidden="true" />
        </Button>
        <Input
          id="captcha"
          className={['min-w-0 flex-1 basis-0 [&_input]:h-[var(--spacing-control)] [&_input]:w-full', error ? '[&_input]:border-error' : ''].join(' ')}
          placeholder="Enter the code"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={10}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'captcha-error' : undefined}
        />
      </div>
      {error && (
        <p id="captcha-error" role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-readonly" aria-hidden="true">
        <div
          className={['h-full rounded-full transition-[width] duration-1000 ease-linear', share > 0.25 ? 'bg-primary' : 'bg-warning'].join(' ')}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <p className="text-xs text-ink-tertiary" aria-live="off">
        {failed ? 'The code could not be loaded. Use the refresh button.' : `Expires in ${Math.max(0, secondsLeft)}s · letters are case-sensitive`}
      </p>
    </div>
  );
}
