import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../auth/authContext';
import AuthEmblem from '../../components/AuthEmblem';
import Button from '../../components/Button';
import Captcha from '../../components/Fields/Captcha';
import Input from '../../components/Fields/Input';
import LoginIntro from '../../components/LoginIntro';
import SapBridgeChip from '../../components/SapBridgeChip';
import SapStatusNotice from '../../components/SapStatusNotice';
import ThemeToggle from '../../components/ThemeToggle';
import { ApiError } from '../../utils/apiClient';

// TEMPORARY: the demo account is filled in so the app can be tried without typing it. Remove these two lines and the
// resets below when sign-in moves to SAP (see backend/app/services/auth_service.py, DEMO_USER).
const DEMO_USERNAME = 'demo';
const DEMO_PASSWORD = 'demo';

type FieldErrors = Partial<Record<'username' | 'password' | 'captcha', string>>;

export default function Login() {
  const { status, notice, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState(DEMO_USERNAME);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [captchaId, setCaptchaId] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaRefresh, setCaptchaRefresh] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Back to the page that sent the person here, else the customers list.
  const from = (location.state as { from?: string } | null)?.from;
  const target = from && from !== '/login' ? from : '/customers';

  if (status === 'authed') return <Navigate to={target} replace />;

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!username.trim()) next.username = 'Enter your user id.';
    if (!password) next.password = 'Enter your password.';
    if (!captchaInput) next.captcha = 'Enter the security code.';
    return next;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await signIn(username.trim(), password, captchaId, captchaInput);
      navigate(target, { replace: true });
    } catch (err) {
      // A sign-in attempt uses the security code up, so a new one is loaded either way.
      setCaptchaRefresh((n) => n + 1);
      if (err instanceof ApiError && err.details?.details?.field === 'captcha') {
        setErrors({ captcha: err.message });
      } else {
        setPassword(DEMO_PASSWORD);
        setMessage(
          err instanceof ApiError
            ? err.message
            : 'Could not reach the server. Make sure the Loan Management System backend is running, then try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-full gap-5 bg-canvas p-5 lg:h-screen lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
      <div className="fixed right-4 top-4 z-50 flex items-center gap-2">
        <SapBridgeChip />
        <ThemeToggle />
      </div>
      <LoginIntro />

      <section className="flex min-h-0 flex-col items-center justify-center gap-4 lg:overflow-y-auto lg:pr-4">
        <SapStatusNotice />
        <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-dialog">
          <AuthEmblem />
          <h2 className="mt-3 text-center text-xl font-bold text-ink">Welcome</h2>
          <p className="mt-1 border-b border-divider pb-4 text-center text-sm text-ink-secondary">
            Sign in to continue to LMS.
          </p>

          <form className="mt-4 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <Input
              id="username"
              label="Username"
              required
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              error={errors.username}
            />

            <div className="flex items-end gap-2">
              <Input
                id="password"
                label="Password"
                required
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={errors.password}
                className="flex-1"
              />
              <Button
                variant="secondary"
                className="shrink-0 px-2.5"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </Button>
            </div>

            <Captcha
              value={captchaInput}
              onChange={setCaptchaInput}
              onLoaded={setCaptchaId}
              refreshSignal={captchaRefresh}
              error={errors.captcha}
            />

            {(message || notice) && (
              <p role="alert" className="rounded-sm border border-error-border bg-error-soft px-3 py-2 text-sm text-error">
                {message || notice}
              </p>
            )}

            <Button type="submit" variant="secondary" disabled={submitting} className="w-full">
              {submitting ? 'Signing in…' : 'Sign in'}
              {!submitting && <ArrowRight size={14} aria-hidden="true" />}
            </Button>
          </form>
        </div>
        <p className="text-xs text-ink-tertiary">Fourth Signal · LMS</p>
      </section>
    </main>
  );
}
