import { BadgePercent } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface ChargesRow {
  fee_id: string;
  applies_to: string;
  type: string;
  amount: number;
  status: string;
}

const COLUMNS: TableColumn<ChargesRow>[] = [
  { key: 'fee_id', label: 'Fee ID' },
  { key: 'applies_to', label: 'Applies to' },
  { key: 'type', label: 'Type' },
  { key: 'amount', label: 'Amount', numeric: true },
  { key: 'status', label: 'Status' },
];

export default function Charges() {
  return (
    <ListScreen<ChargesRow>
      icon={BadgePercent}
      breadcrumb={['Servicing', 'Charges']}
      title="Fees and charges"
      description="Fees against a sanction or drawdown, and penal interest. Posted by SAP."
      columns={COLUMNS}
      rowKey="fee_id"
      actions={<Button disabled title="Available once this screen is connected to SAP">New charge</Button>}
    />
  );
}
