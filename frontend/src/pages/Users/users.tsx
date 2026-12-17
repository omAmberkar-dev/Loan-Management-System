import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import Badge from '../../components/Badge';
import DataTable from '../../components/Table';
import KpiCards from '../../components/KpiCards';
import PageHeader from '../../components/PageHeader';
import Tabs from '../../components/Tabs';
import { getUsersAndRoles } from '../../services/authService';
import type { UsersAndRoles } from '../../types';
import { isoToDisplay } from '../../utils/dates.ts';

type RoleRow = UsersAndRoles['roles'][number];

/*
 * Users & Roles (ADMIN / superuser), in the LAS arrangement: the page header, a KPI row, then one section with the Users
 * and Roles tabs above the table. Read-only for now: it shows the users, their role, validity dates and the grants each
 * role carries. Editing users and grants arrives with the SAP user and authorisation model.
 */
export default function Users() {
  const [data, setData] = useState<UsersAndRoles | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('users');

  useEffect(() => {
    getUsersAndRoles()
      .then(setData)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not load users.'));
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const active = data?.users.filter((u) => (!u.validFrom || u.validFrom <= today) && (!u.validTo || u.validTo >= today)).length;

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
        <div className="flex flex-col gap-4">
          <KpiCards
            items={[
              { label: 'Users', value: String(data.users.length), caption: 'Registered users', tone: 'primary' },
              { label: 'Active today', value: String(active ?? 0), caption: 'Within their validity dates', tone: 'success' },
              { label: 'Roles', value: String(data.roles.length), caption: 'Roles and their grants' },
            ]}
          />

          <section className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="border-b border-line px-4 pt-1">
              <Tabs items={[{ id: 'users', label: 'Users' }, { id: 'roles', label: 'Roles & grants' }]} active={tab} onSelect={setTab} />
            </div>

            {tab === 'users' && (
              <DataTable
                rowKey="username"
                searchable={false}
                rowsInput
                showCount
                exportName="users.csv"
                emptyTitle="No users"
                columns={[
                  { key: 'username', label: 'Username', render: (u) => <span className="font-semibold text-ink">{u.username}</span> },
                  { key: 'name', label: 'Name' },
                  { key: 'roleLabel', label: 'Role', render: (u) => <Badge tone="info">{u.roleLabel}</Badge> },
                  { key: 'validFrom', label: 'Valid from', render: (u) => isoToDisplay(u.validFrom) || 'No start limit' },
                  { key: 'validTo', label: 'Valid to', render: (u) => isoToDisplay(u.validTo) || 'No end limit' },
                ]}
                rows={data.users}
              />
            )}

            {tab === 'roles' && (
              <>
                <DataTable<RoleRow>
                  rowKey="role"
                  searchable={false}
                  rowsInput
                  showCount
                  exportName="roles.csv"
                  emptyTitle="No roles"
                  columns={[
                    { key: 'label', label: 'Role', render: (r) => <span className="font-semibold text-ink">{r.label}</span> },
                    { key: 'grants', label: 'Grants', value: (r) => r.grants.join(' '), render: (r) => (
                      <span className="flex flex-wrap gap-1.5">
                        {r.grants.map((g) => <code key={g} className="rounded-xs bg-neutral-soft px-1.5 py-0.5 text-xs text-ink">{g}</code>)}
                      </span>
                    ) },
                  ]}
                  rows={data.roles}
                />
                <p className="px-4 pb-3 text-xs text-ink-tertiary">Grants are written area:action. A * matches anything, so *:* is the superuser grant.</p>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
