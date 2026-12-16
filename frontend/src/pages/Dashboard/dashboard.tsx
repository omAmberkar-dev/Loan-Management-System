import { useEffect, useState } from 'react';
import { Banknote, ClipboardCheck, Gauge, LayoutDashboard } from 'lucide-react';
import Badge from '../../components/Badge';
import type { BadgeTone } from '../../components/Badge';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { getHealth } from '../../services/healthService';

type BackendStatus = 'checking' | 'online' | 'offline';

const STATUS_TONE: Record<BackendStatus, BadgeTone> = { checking: 'neutral', online: 'success', offline: 'error' };

// The figures come from SAP. Until the SAP service is connected each card shows a dash, never a made-up number.
const KPIS = [
  { label: 'Sanctioned limit', icon: Banknote, tone: 'blue' },
  { label: 'Outstanding', icon: Gauge, tone: 'navy' },
  { label: 'Awaiting approval', icon: ClipboardCheck, tone: 'amber' },
] as const;

export default function Dashboard() {
  const [status, setStatus] = useState<BackendStatus>('checking');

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

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {KPIS.map(({ label, icon, tone }) => (
          <StatCard key={label} label={label} value="—" caption="From SAP" icon={icon} tone={tone} />
        ))}
      </div>

      <Card title="Recent activity">
        <EmptyState title="Nothing to show yet">
          Sanctions, drawdowns and receipts will appear here once this screen is connected to SAP.
        </EmptyState>
      </Card>
    </>
  );
}
