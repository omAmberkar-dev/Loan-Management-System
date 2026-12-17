import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';

/*
 * Reports, in the LAS arrangement: the list of reports on the left, grouped by what they answer, and the open report on
 * the right. The read-only reports from the architecture (stage 14); each shows its figures once SAP serves it.
 */
const GROUPS: { name: string; items: { id: string; title: string; text: string }[] }[] = [
  {
    name: 'Portfolio',
    items: [
      { id: 'customers', title: 'List of customers', text: 'Customers with their status.' },
      { id: 'sanctions', title: 'Sanctions', text: 'Sanctions by customer, with status and limit.' },
      { id: 'loans', title: 'Customer-wise loan portfolio', text: 'Sanctioned, drawn and available limit per customer and product.' },
    ],
  },
  {
    name: 'Servicing',
    items: [
      { id: 'invoices', title: 'Customer-wise invoices', text: 'Invoices with their status.' },
      { id: 'receipts', title: 'Receipts and allocation history', text: 'Receipts and how each was allocated.' },
    ],
  },
  {
    name: 'Risk',
    items: [
      { id: 'dpd', title: 'Days past due', text: 'Overdue amounts by ageing bucket, per customer and drawdown.' },
      { id: 'exposure', title: 'Exposure', text: 'Sanctioned, drawn and available limit per customer and product.' },
      { id: 'roi', title: 'Rate of interest', text: 'Weighted rate across drawdowns, and how it has moved.' },
      { id: 'trend', title: 'Portfolio trend', text: 'Outstanding and disbursed amounts over time.' },
    ],
  },
];

export default function Reports() {
  const [open, setOpen] = useState(GROUPS[0].items[0].id);
  const report = GROUPS.flatMap((g) => g.items).find((i) => i.id === open) ?? GROUPS[0].items[0];

  return (
    <>
      <PageHeader
        icon={BarChart3}
        breadcrumb={['Reports', 'Reports']}
        title="Reports"
        description="Read-only views over the loan book. SAP produces the figures."
      />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <nav aria-label="Reports" className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-3">
          {GROUPS.map((g) => (
            <div key={g.name}>
              <h2 className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-ink-tertiary">{g.name}</h2>
              <ul className="flex flex-col gap-0.5">
                {g.items.map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      aria-current={i.id === open ? 'page' : undefined}
                      onClick={() => setOpen(i.id)}
                      className={`w-full rounded-sm px-2 py-1.5 text-left text-md ${i.id === open ? 'bg-primary-soft font-medium text-primary' : 'text-ink hover:bg-surface-hover'}`}
                    >
                      {i.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <section className="rounded-lg border border-line bg-surface">
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <h2 className="text-lg font-semibold text-ink">{report.title}</h2>
              <p className="mt-0.5 text-sm text-ink-secondary">{report.text}</p>
            </div>
            <Badge>Not connected</Badge>
          </div>
          <EmptyState title="No data yet">This report shows its figures once it is connected to SAP.</EmptyState>
        </section>
      </div>
    </>
  );
}
