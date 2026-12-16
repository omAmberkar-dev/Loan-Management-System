import { TrendingUp } from 'lucide-react';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface RatesRow {
  drawdown_id: string;
  effective_from: string;
  old_rate: number;
  new_rate: number;
  status: string;
}

const COLUMNS: TableColumn<RatesRow>[] = [
  { key: 'drawdown_id', label: 'Drawdown ID' },
  { key: 'effective_from', label: 'Effective from' },
  { key: 'old_rate', label: 'Old rate %', numeric: true },
  { key: 'new_rate', label: 'New rate %', numeric: true },
  { key: 'status', label: 'Status' },
];

export default function Rates() {
  return (
    <ListScreen<RatesRow>
      icon={TrendingUp}
      breadcrumb={['Reports', 'Interest rates']}
      title="Interest rate history"
      description="Rate changes on a drawdown. Whether this is its own stage is still an open decision in the architecture."
      columns={COLUMNS}
      rowKey="drawdown_id"
    />
  );
}
