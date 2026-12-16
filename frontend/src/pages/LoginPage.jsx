import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import logo from '../assets/fs-logo.png';
import { useAuth } from '../auth/authContext.js';

/*
 * LMS Central sign-in. Layout, tone and structure follow the LAS sign-in (intro on the left, card on the
 * right). There is no sign-up, no role picker and no credential hints: the backend works out the role.
 */
const HIGHLIGHTS = [
  ['KYC & tax', 'PAN, TAN, LEI and GST captured up front'],
  ['Maker-checker', 'Created by one person, approved by another'],
  ['Role based', 'Maker, Checker and Admin see what they should'],
];

const STEPS = [['01', 'Capture'], ['02', 'Submit'], ['03', 'Review'], ['04', 'Approve']];

const PREVIEW_ROWS = [
  ['1000000101', 'Sample Foods Pvt Ltd', 'Approved'],
  ['1000000102', 'Sample Traders', 'Submitted'],
  ['1000000103', 'A. Sample', 'Draft'],
];

function Preview() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-xl border border-line bg-surface shadow-dialog">
      <div className="flex items-center gap-1.5 border-b border-line bg-surface-subtle px-3 py-2">
        <i className="size-2 rounded-full bg-error" />
        <i className="size-2 rounded-full bg-warning" />
        <i className="size-2 rounded-full bg-success" />
        <span className="ml-auto text-xs text-ink-secondary">Customer Onboarding</span>
      </div>
      <div className="grid grid-cols-[8.5rem_1fr]">
        <div className="space-y-1 border-r border-line bg-surface-subtle p-2.5 text-xs font-semibold text-ink-secondary">
          <div className="rounded-sm bg-primary-soft px-2 py-1.5 text-primary">Customers</div>
          <div className="px-2 py-1.5">Users &amp; Roles</div>
        </div>
        <div className="space-y-2 p-3">
          <div className="grid grid-cols-3 gap-2">
            {[['Total', '3'], ['Corporate', '2'], ['Individual', '1']].map(([k, v]) => (
              <div key={k} className="rounded-md border border-line px-2 py-1.5">
                <div className="text-xs text-ink-secondary">{k}</div>
                <div className="text-lg font-semibold text-ink">{v}</div>
              </div>
            ))}
          </div>
          <table className="w-full text-left text-xs">
            <tbody>
              {PREVIEW_ROWS.map(([no, name, status]) => (
                <tr key={no} className="border-t border-divider">
                  <td className="py-1.5 font-semibold text-primary">{no}</td>
                  <td className="py-1.5 text-ink">{name}</td>
                  <td className="py-1.5 text-right text-ink-secondary">{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { status, notice, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [bad, setBad] = useState('');
  const target = location.state?.from && location.state.from !== '/login' ? location.state.from : '/customers';

  if (status === 'authed') return <Navigate to={target} replace />;

  async function submit(e) {
    e.preventDefault();
    if (!username.trim()) {
      setBad('username');
      return setError('Enter your username.');
    }
    if (!password) {
      setBad('password');
      return setError('Enter your password.');
    }
    setBusy(true);
    setError('');
    setBad('');
    try {
      await signIn(username.trim(), password);
      navigate(target, { replace: true });
    } catch (err) {
      setPassword('');
      if (err.status === 401) setBad('password');
      setError(
        err.status
          ? err.message
          : 'Could not reach the server. Make sure the LMS Central backend is running, then try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  const shown = error || notice;
  const inputClass = (field) =>
    [
      'h-10 w-full rounded-md border bg-surface-subtle px-3 text-md text-ink outline-none transition-colors',
      'placeholder:text-ink-disabled focus:border-primary focus:bg-surface',
      bad === field ? 'border-error' : 'border-line-strong',
    ].join(' ');

  return (
    <main className="grid min-h-full gap-5 bg-canvas p-4 sm:p-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(22rem,1fr)]">
      <section className="flex flex-col justify-center gap-6 px-2 py-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Fourth Signal" className="h-9 w-auto" />
          <div className="border-l border-line pl-3">
            <strong className="block text-lg font-extrabold leading-tight text-dark-blue">LMS Central</strong>
            <small className="text-sm text-ink-secondary">Customer onboarding &amp; lending operations</small>
          </div>
        </div>

        <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-dark-blue sm:text-5xl">
          Onboard customers.
          <span className="block text-primary">Keep every step accountable.</span>
        </h1>
        <p className="max-w-xl text-md leading-relaxed text-ink-secondary">
          LMS Central is where operations staff capture customer and KYC details, send them for review and see
          exactly who did what, and when.
        </p>

        <ul className="grid gap-2.5 sm:grid-cols-3">
          {HIGHLIGHTS.map(([title, detail]) => (
            <li key={title} className="rounded-lg border border-line bg-surface p-3">
              <strong className="block text-sm text-ink">{title}</strong>
              <span className="text-xs leading-snug text-ink-secondary">{detail}</span>
            </li>
          ))}
        </ul>

        <div className="hidden max-w-2xl lg:block">
          <Preview />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-secondary" aria-hidden="true">
          <span>From capture to approval</span>
          {STEPS.map(([n, label]) => (
            <b key={n} className="rounded-full border border-line bg-surface px-3 py-1 text-ink">
              <i className="mr-1 not-italic text-primary">{n}</i>
              {label}
            </b>
          ))}
        </div>
      </section>

      <section className="flex flex-col justify-center gap-3">
        <form
          onSubmit={submit}
          noValidate
          className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-dialog sm:p-8"
        >
          <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary">
            <Lock size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink">Welcome</h2>
            <p className="mt-1 text-sm text-ink-secondary">Sign in to continue to LMS Central.</p>
          </div>
          <hr className="border-line" />

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink-secondary">
            <span>
              Username<b className="text-error"> *</b>
            </span>
            <input
              className={inputClass('username')}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (bad === 'username') setBad('');
              }}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
              aria-invalid={bad === 'username'}
              placeholder="Enter your username"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink-secondary">
            <span>
              Password<b className="text-error"> *</b>
            </span>
            <span className="flex gap-2">
              <input
                className={inputClass('password')}
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (bad === 'password') setBad('');
                }}
                autoComplete="current-password"
                aria-invalid={bad === 'password'}
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
                className="grid size-10 shrink-0 place-items-center rounded-md border border-line-strong bg-surface-subtle text-ink-secondary hover:text-primary"
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>

          {shown && (
            <div role="alert" className="rounded-md border border-error-border bg-error-soft px-3 py-2 text-sm text-error">
              {shown}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary text-md font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Signing in…
              </>
            ) : (
              <>
                Sign in <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>
        </form>
        <p className="text-center text-xs text-ink-secondary">Fourth Signal · LMS Central</p>
      </section>
    </main>
  );
}
