import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Button, Card, Input } from '../components/ui';
import { login } from '../services/authService.js';
import { setUser } from '../utils/session.js';

// Demo entry values, pre-filled until SAP sign-in is built (see backend/app/services/auth_service.py).
const DEMO_USERNAME = 'admin';
const DEMO_PASSWORD = 'Admin@123';

export default function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState(DEMO_USERNAME);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const next = {};
    if (!username.trim()) next.username = 'Enter your user id.';
    if (!password) next.password = 'Enter your password.';
    return next;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const { user } = await login(username.trim(), password);
      setUser(user);
      navigate('/', { replace: true });
    } catch (err) {
      setMessage(err.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-full place-items-center bg-canvas p-5">
      <div className="w-full max-w-sm">
        <div className="mb-5 flex flex-col items-center gap-3 text-center">
          <span className="grid size-12 place-items-center rounded-md bg-primary text-white">
            <Lock size={22} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold text-ink">Loan Management System</h1>
            <p className="mt-1 text-sm text-ink-secondary">Sign in with your user id and password.</p>
          </div>
        </div>

        <Card>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <Input
              id="username"
              label="User id"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              error={errors.username}
            />

            <div className="flex flex-col gap-1">
              <div className="flex items-end gap-2">
                <Input
                  id="password"
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  error={errors.password}
                  className="flex-1"
                />
                <Button
                  variant="secondary"
                  size="md"
                  className="mb-0"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </Button>
              </div>
            </div>

            {message && (
              <p role="alert" className="rounded-sm border border-error-border bg-error-soft px-3 py-2 text-sm text-error">
                {message}
              </p>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
