import { BarChart3, Percent, ShieldAlert, TrendingUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Badge from '../../components/Badge';
import Card from '../../components/Card';
import PageHeader from '../../components/PageHeader';

// The read-only reports from the architecture (stage 14). Each opens its own screen once SAP serves it.
const REPORTS: { title: string; text: string; icon: LucideIcon }[] = [
  { title: 'Days past due', text: 'Overdue amounts by ageing bucket, per customer and drawdown.', icon: ShieldAlert },
  { title: 'Exposure', text: 'Sanctioned, drawn and available limit per customer and product.', icon: BarChart3 },
  { title: 'Rate of interest', text: 'Weighted rate across drawdowns, and how it has moved.', icon: Percent },
  { title: 'Portfolio trend', text: 'Outstanding and disbursed amounts over time.', icon: TrendingUp },
];

export default function Reports() {
  return (
    <>
      <PageHeader
        icon={BarChart3}
        breadcrumb={['Reports', 'Reports']}
        title="Reports"
        description="Read-only views over the loan book. SAP produces the figures."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {REPORTS.map(({ title, text, icon: Icon }) => (
          <Card key={title}>
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
                <Icon size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-ink">{title}</h2>
                  <Badge>Not connected</Badge>
                </div>
                <p className="mt-1 text-sm text-ink-secondary">{text}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
