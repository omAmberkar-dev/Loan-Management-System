import { HandCoins } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface DrawdownsRow {
  drawdown_id: string;
  sanction_id: string;
  amount: number;
  rate: number;
  drawn_on: string;
  status: string;
}

const COLUMNS: TableColumn<DrawdownsRow>[] = [
  { key: 'drawdown_id', label: 'Drawdown ID' },
  { key: 'sanction_id', label: 'Sanction ID' },
  { key: 'amount', label: 'Amount', numeric: true },
  { key: 'rate', label: 'Rate %', numeric: true },
  { key: 'drawn_on', label: 'Drawn on' },
  { key: 'status', label: 'Status' },
];

export default function Drawdowns() {
  return (
    <ListScreen<DrawdownsRow>
      icon={HandCoins}
      breadcrumb={['Lending', 'Drawdowns']}
      title="Drawdowns"
      description="Disbursements against a sanction. Approval posts to the ledger after the drawing-power check in SAP."
      columns={COLUMNS}
      rowKey="drawdown_id"
      actions={<Button disabled title="Available once this screen is connected to SAP">New drawdown</Button>}
    />
  );
}
