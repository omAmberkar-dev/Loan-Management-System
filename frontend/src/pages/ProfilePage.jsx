import { UserRound } from 'lucide-react';
import { Badge, Card, PageHeader } from '../components/ui';
import { getUser } from '../utils/session.js';

export default function ProfilePage() {
  const user = getUser();
  const rows = [
    ['Name', user?.name || '—'],
    ['User id', user?.username || '—'],
  ];

  return (
    <>
      <PageHeader
        icon={UserRound}
        breadcrumb={['Account', 'Profile']}
        title={user?.name || 'Profile'}
        description="Your sign-in details."
      />
      <Card title="Account details" className="max-w-2xl">
        <dl className="grid grid-cols-[140px_1fr] gap-y-3 text-md">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-ink-secondary">{label}</dt>
              <dd className="text-ink">{value}</dd>
            </div>
          ))}
          <dt className="text-ink-secondary">Roles</dt>
          <dd className="flex flex-wrap gap-1.5">
            {(user?.roles?.length ? user.roles : ['—']).map((role) => (
              <Badge key={role} tone="info">
                {role}
              </Badge>
            ))}
          </dd>
        </dl>
      </Card>
    </>
  );
}
