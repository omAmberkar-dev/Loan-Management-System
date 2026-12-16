import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './authContext';
import { can } from './permissions';

/* Everything inside needs a signed-in user; otherwise go to /login and come back afterwards. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') {
    return <div className="grid h-full place-items-center text-sm text-ink-secondary">Loading…</div>;
  }
  if (status !== 'authed') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/* Inside RequireAuth: a page that also needs one grant, e.g. users:manage. */
export function RequireGrant({ area, action, children }: { area: string; action: string; children: ReactNode }) {
  const { user } = useAuth();
  if (!can(user, area, action)) {
    return (
      <div className="rounded-lg border border-error-border bg-error-soft p-5 text-sm text-error" role="alert">
        You do not have access to this page.
      </div>
    );
  }
  return children;
}
