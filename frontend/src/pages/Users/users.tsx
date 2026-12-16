import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import Badge from '../../components/Badge';
import Card from '../../components/Card';
import PageHeader from '../../components/PageHeader';
import { getUsersAndRoles } from '../../services/authService';
import type { UsersAndRoles } from '../../types';
import { isoToDisplay } from '../../utils/dates.ts';

/*
 * Users & Roles (ADMIN / superuser). Read-only for now: it shows the users, their role, validity dates and
 * the grants each role carries. Editing users and grants arrives with the SAP user and authorisation model.
 */
export default function Users() {
  const [data, setData] = useState<UsersAndRoles | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getUsersAndRoles()
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not load users.'));
  }, []);

  return (
    <>
      <PageHeader
        icon={ShieldCheck}
        breadcrumb={['Administration', 'Users & Roles']}
        title="Users & Roles"
        description="Who can sign in, their role, validity dates and the grants they carry"
      />
      {error && <p role="alert" className="mb-4 rounded-md border border-error-border bg-error-soft px-3 py-2 text-sm text-error">{error}</p>}
      {!data && !error && <p className="text-ink-secondary">Loading…</p>}
      {data && (
        <div className="space-y-5">
          <Card title="Users">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-md">
                <thead className="text-xs uppercase tracking-wide text-ink-secondary">
                  <tr>{['Username', 'Name', 'Role', 'Valid from', 'Valid to'].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u.username} className="border-t border-divider">
                      <td className="px-3 py-2 font-semibold text-ink">{u.username}</td>
                      <td className="px-3 py-2">{u.name}</td>
                      <td className="px-3 py-2"><Badge tone="info">{u.roleLabel}</Badge></td>
                      <td className="px-3 py-2">{isoToDisplay(u.validFrom) || 'No start limit'}</td>
                      <td className="px-3 py-2">{isoToDisplay(u.validTo) || 'No end limit'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Roles and grants">
            <ul className="grid gap-3 md:grid-cols-3">
              {data.roles.map((r) => (
                <li key={r.role} className="rounded-md border border-line p-3">
                  <strong className="block text-md text-ink">{r.label}</strong>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {r.grants.map((g) => <code key={g} className="rounded-xs bg-neutral-soft px-1.5 py-0.5 text-xs text-ink">{g}</code>)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-tertiary">Grants are written area:action. A * matches anything, so *:* is the superuser grant.</p>
          </Card>
        </div>
      )}
    </>
  );
}
