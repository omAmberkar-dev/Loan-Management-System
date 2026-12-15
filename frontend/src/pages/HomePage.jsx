import { useEffect, useState } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '../components/ui';
import { getHealth } from '../services/healthService.js';

const STATUS_TONE = { checking: 'neutral', online: 'success', offline: 'error' };

export default function HomePage() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    getHealth()
      .then(() => setStatus('online'))
      .catch(() => setStatus('offline'));
  }, []);

  return (
    <>
      <PageHeader
        icon={LayoutDashboard}
        breadcrumb={['Workspace', 'Overview']}
        title="Your lending operations, at a glance."
        actions={<Badge tone={STATUS_TONE[status]}>Backend: {status}</Badge>}
      />
      <Card title="Getting started">
        <p className="mb-4 text-md text-ink-secondary">
          The frontend and backend base is in place. Build new screens as pages, reusable pieces as components.
        </p>
        <Button>Get started</Button>
      </Card>
    </>
  );
}
