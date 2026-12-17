import { TrendingUp } from 'lucide-react';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface RatesRow {
  drawdown_no: string;
  company_code: string;
  customer_no: string;
  customer_name: string;
  effective_from: string;
  old_rate: number;
  new_rate: number;
  benchmark: string;
  status: string;
}

const COLUMNS: TableColumn<RatesRow>[] = [
  { key: 'company_code', label: 'Co. Code' },
  { key: 'customer_no', label: 'Customer No.' },
  { key: 'customer_name', label: 'Customer Name' },
  { key: 'drawdown_no', label: 'Drawdown No.' },
  { key: 'effective_from', label: 'Effective from' },
  { key: 'old_rate', label: 'Old rate %', numeric: true },
  { key: 'new_rate', label: 'New rate %', numeric: true },
  { key: 'benchmark', label: 'Benchmark' },
  { key: 'status', label: 'Status' },
];

export default function Rates() {
  return (
    <ListScreen<RatesRow>
      icon={TrendingUp}
      breadcrumb={['Reports', 'Interest rates']}
      title="Interest rate history"
      description="ROI report · Rate changes on a drawdown. Whether this is its own stage is still an open decision in the architecture."
      columns={COLUMNS}
      rowKey="drawdown_no"
      kpis={[
        { label: 'Rate changes', caption: 'In the period' },
        { label: 'Average rate %', caption: 'Across drawdowns' },
        { label: 'Highest rate %', caption: 'Across drawdowns' },
      ]}
      criteria={[
        { label: 'Customer', kind: 'select' },
        { label: 'Drawdown', kind: 'select' },
        { label: 'From', kind: 'date' },
        { label: 'To', kind: 'date' },
      ]}
      searchLabel="Search rate changes…"
    />
  );
}
