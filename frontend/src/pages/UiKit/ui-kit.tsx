import { Banknote, CheckCircle2, Clock, FileText, LayoutGrid } from 'lucide-react';
import Badge from '../../components/Badge';
import type { BadgeTone } from '../../components/Badge';
import Button from '../../components/Button';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/Table';
import type { TableColumn } from '../../components/Table';

/*
 * Reference page: the building blocks for a new screen (header, KPI cards, table, empty state).
 * The rows are sample data for the layout only; they are not SAP records.
 */
const STATUS_TONE: Record<string, BadgeTone> = { Draft: 'neutral', Submitted: 'info', Approved: 'success', 'Pushed back': 'warning' };
const STATUSES = Object.keys(STATUS_TONE);

interface SampleRow {
  id: number;
  ref: string;
  name: string;
  status: string;
  amount: number;
}

const SAMPLE_ROWS: SampleRow[] = Array.from({ length: 23 }, (_, i) => ({
  id: i + 1,
  ref: `SAMPLE-${String(i + 1).padStart(3, '0')}`,
  name: `Sample item ${i + 1}`,
  status: STATUSES[i % STATUSES.length],
  amount: (i + 1) * 125000,
}));

const inr = (value: number) => `₹ ${value.toLocaleString('en-IN')}`;

const COLUMNS: TableColumn<SampleRow>[] = [
  { key: 'ref', label: 'Reference' },
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status', render: (row) => <Badge tone={STATUS_TONE[row.status]}>{row.status}</Badge> },
  { key: 'amount', label: 'Amount', numeric: true, render: (row) => inr(row.amount) },
];

export default function UiKit() {
  return (
    <>
      <PageHeader
        icon={LayoutGrid}
        breadcrumb={['Reference', 'UI kit']}
        title="Page building blocks"
        description="Copy this layout for a new list screen. The rows are sample data, not SAP records."
        actions={<Button>New</Button>}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open items" value="23" caption="Sample figure" icon={FileText} tone="blue" />
        <StatCard label="Awaiting approval" value="6" caption="Sample figure" icon={Clock} tone="amber" />
        <StatCard label="Approved" value="12" caption="Sample figure" icon={CheckCircle2} tone="green" />
        <StatCard label="Total value" value="₹ 3.0 Cr" caption="Sample figure" icon={Banknote} tone="navy" />
      </div>

      <DataTable columns={COLUMNS} rows={SAMPLE_ROWS} pageSize={8} />

      <Card title="Empty state" className="mt-5">
        <EmptyState title="No records yet" action={<Button variant="secondary">Create the first one</Button>}>
          Shown when a list has nothing to show.
        </EmptyState>
      </Card>
    </>
  );
}
