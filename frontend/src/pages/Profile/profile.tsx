import { UserRound } from 'lucide-react';
import { useAuth } from '../../auth/authContext';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';

/* A titled panel, as the LAS profile page's: a bold heading with a one-line note, then the rows. */
function Panel({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface">
      <header className="border-b border-line px-4 py-3">
        <h2 className="text-md font-medium text-ink">{title}</h2>
        <p className="text-xs text-ink-tertiary">{note}</p>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export default function Profile() {
  const { user } = useAuth();
  const rows = [
    ['Name', user?.name || '—'],
    ['User id', user?.username || '—'],
  ];
  const grants = user?.grants ?? [];

  return (
    <>
      <PageHeader
        icon={UserRound}
        breadcrumb={['Account', 'Profile']}
        title={user?.name || 'Profile'}
        description="Your sign-in details."
      />
      <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
        <Panel title="My profile" note="From your sign-in">
          <dl className="grid grid-cols-[120px_1fr] gap-y-3 text-md">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-ink-secondary">{label}</dt>
                <dd className="text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title="My roles" note="What you can do">
          <div className="mb-3 flex flex-wrap gap-1.5">
            <Badge tone="info">{user?.roleLabel || user?.role || '—'}</Badge>
          </div>
          {grants.length > 0 ? (
            <span className="flex flex-wrap gap-1.5">
              {grants.map((g) => <code key={g} className="rounded-xs bg-neutral-soft px-1.5 py-0.5 text-xs text-ink">{g}</code>)}
            </span>
          ) : (
            <p className="text-sm text-ink-secondary">No grants.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
