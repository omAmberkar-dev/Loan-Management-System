import { useEffect, useMemo, useState } from 'react';
import { LayoutDashboard } from 'lucide-react';
import Badge from '../../components/Badge';
import type { BadgeTone } from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import KpiCards from '../../components/KpiCards';
import PageHeader from '../../components/PageHeader';
import DataTable from '../../components/Table';
import type { TableColumn } from '../../components/Table';
import { getHealth } from '../../services/healthService';
import { listSanctions } from '../../services/sanctionService.ts';
import { listDrawdowns } from '../../services/drawdownService.ts';
import type { Drawdown, Sanction } from '../../types';
import { isoToDisplay } from '../../utils/dates.ts';

type BackendStatus = 'checking' | 'online' | 'offline';

const STATUS_TONE: Record<BackendStatus, BadgeTone> = { checking: 'neutral', online: 'success', offline: 'error' };
const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' } as const;
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const RECENT_COLUMNS: TableColumn<Sanction>[] = [
  { key: 'sanctionId', label: 'Sanction' },
  { key: 'customer', label: 'Customer' },
  { key: 'limitAmount', label: 'Limit', numeric: true, render: (r) => `${r.currency} ${r.limitAmount.toLocaleString('en-IN')}` },
  { key: 'endDate', label: 'Valid to', render: (r) => isoToDisplay(r.endDate) },
  { key: 'status', label: 'Status', render: (r) => STATUS_LABEL[r.status] },
];

/* A chart panel of the LAS Overview. SAP draws the figures once this screen is connected to them. */
const PANELS = [
  { title: 'Origination pipeline', text: 'Sanctions by stage, from pending to approved.' },
  { title: 'Overdue ageing', text: 'Overdue amounts by ageing bucket.' },
  { title: 'Sanctions vs disbursed', text: 'Sanctioned limit against what has been drawn.' },
];

/*
 * The Overview, in the LAS arrangement: the headline, a KPI strip, the chart panels and the latest sanctions. Every figure
 * is read from SAP (the sanctions and drawdowns saved in the loan service); a figure with no data shows a dash.
 */
export default function Dashboard() {
  const [status, setStatus] = useState<BackendStatus>('checking');
  const [sanctions, setSanctions] = useState<Sanction[] | null>(null);
  const [drawdowns, setDrawdowns] = useState<Drawdown[] | null>(null);

  useEffect(() => {
    getHealth()
      .then(() => setStatus('online'))
      .catch(() => setStatus('offline'));
    listSanctions({}).then(setSanctions).catch(() => setSanctions(null));
    listDrawdowns({}).then(setDrawdowns).catch(() => setDrawdowns(null));
  }, []);

  const kpis = useMemo(() => {
    const count = <T extends { status: string }>(rows: T[] | null, s: string) => (rows ? String(rows.filter((r) => r.status === s).length) : undefined);
    const limit = sanctions?.filter((s) => s.status === 'approved').reduce((t, s) => t + s.limitAmount, 0);
    const drawn = drawdowns?.filter((d) => d.status !== 'rejected').reduce((t, d) => t + d.amount, 0);
    return [
      { label: 'Sanctions pending', value: count(sanctions, 'pending'), caption: 'Waiting for a checker', tone: 'primary' as const },
      { label: 'Sanctions approved', value: count(sanctions, 'approved'), caption: 'Facility made in SAP', tone: 'success' as const },
      { label: 'Drawdowns pending', value: count(drawdowns, 'pending'), caption: 'Waiting for a checker', tone: 'primary' as const },
      { label: 'Drawdowns approved', value: count(drawdowns, 'approved'), caption: 'Loan made in SAP', tone: 'success' as const },
      { label: 'Sanctioned limit', value: limit === undefined ? undefined : inr(limit), caption: 'Approved sanctions' },
      { label: 'Drawn', value: drawn === undefined ? undefined : inr(drawn), caption: 'Pending and approved drawdowns' },
    ];
  }, [sanctions, drawdowns]);

  const recent = (sanctions ?? []).slice(0, 6);

  return (
    <>
      <PageHeader
        icon={LayoutDashboard}
        breadcrumb={['Workspace', 'Overview']}
        title="Your lending operations, at a glance."
        description="Where the loan book stands, from the sanctions and drawdowns saved in SAP."
        actions={<Badge tone={STATUS_TONE[status]}>Backend: {status}</Badge>}
      />

      <div className="flex flex-col gap-4">
        <KpiCards items={kpis} />

        <div className="grid gap-4 lg:grid-cols-3">
          {PANELS.map((p) => (
            <section key={p.title} className="rounded-lg border border-line bg-surface p-4">
              <h2 className="text-md font-medium text-ink">{p.title}</h2>
              <p className="mt-0.5 text-xs text-ink-tertiary">{p.text}</p>
              <EmptyState title="Nothing to show yet">Appears once this chart is connected to SAP.</EmptyState>
            </section>
          ))}
        </div>

        <section className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-md font-medium text-ink">Recent sanctions</h2>
            <p className="text-xs text-ink-tertiary">Track your latest lending opportunities</p>
          </div>
          <DataTable<Sanction>
            columns={RECENT_COLUMNS}
            rows={recent}
            rowKey="sanctionId"
            searchable={false}
            layoutPicker={false}
            grouping={false}
            pageSize={6}
            emptyTitle="No sanctions yet"
            emptyText="Sanctions saved in SAP will be listed here."
          />
        </section>
      </div>
    </>
  );
}
