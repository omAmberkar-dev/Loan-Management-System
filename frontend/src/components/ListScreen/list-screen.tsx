import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import PageHeader from '../PageHeader';
import DataTable from '../Table';
import type { TableColumn } from '../Table';

/*
 * The layout every list screen uses: the page header (icon, breadcrumb, title, description, actions) above a DataTable.
 * Pass `rows` once a SAP-backed service exists; until then the table shows its empty state.
 * A screen file only describes its columns and wording, so all list screens look and behave the same.
 */
interface ListScreenProps<Row> {
  icon: LucideIcon;
  breadcrumb: string[];
  title: string;
  description: string;
  columns: TableColumn<Row>[];
  rows?: Row[];
  rowKey: string;
  actions?: ReactNode;
  toolbar?: ReactNode;
  loading?: boolean;
  emptyTitle?: string;
  emptyText?: string;
}

export default function ListScreen<Row>({
  icon,
  breadcrumb,
  title,
  description,
  columns,
  rows = [],
  rowKey,
  actions,
  toolbar,
  loading = false,
  emptyTitle = 'No records yet',
  emptyText = 'Records will be listed here once this screen is connected to SAP.',
}: ListScreenProps<Row>) {
  return (
    <>
      <PageHeader icon={icon} breadcrumb={breadcrumb} title={title} description={description} actions={actions} />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        loading={loading}
        toolbar={toolbar}
        emptyTitle={emptyTitle}
        emptyText={emptyText}
      />
    </>
  );
}
