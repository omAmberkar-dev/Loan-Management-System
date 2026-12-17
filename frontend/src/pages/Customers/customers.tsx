import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Download, Eye, EyeOff, Pencil, Plus, Users } from 'lucide-react';
import { useAuth } from '../../auth/authContext';
import { can } from '../../auth/permissions.ts';
import Button from '../../components/Button';
import type { ButtonVariant } from '../../components/Button';
import ColumnLayoutModal from '../../components/ColumnLayoutModal';
import CustomerFormDialog from '../../components/CustomerFormDialog';
import type { DialogMode } from '../../components/CustomerFormDialog';
import CustomerRegisterTable, { PAGE_SIZES, loadOrder, orderedColumns, saveOrder } from '../../components/CustomerRegisterTable';
import type { RegisterSort } from '../../components/CustomerRegisterTable';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import { listCustomers, runAction } from '../../services/customerService.ts';
import { ACTIONS, STATUS_LABEL } from '../../services/customerWorkflow.ts';
import { useMasterData } from '../../services/masterDataService.ts';
import { readJson, writeJson } from '../../utils/uiPrefs.ts';
import type { CustomerView, SessionUser, WorkflowAction } from '../../types';
import { downloadCsv, toCsv } from '../../utils/csv.ts';
import { localDateIso } from '../../utils/dates.ts';
import DateInput from '../../components/Fields/DateInput';

type ToastTone = 'success' | 'info' | 'error';
interface Toast {
  message: string;
  tone: ToastTone;
  id: number;
}

const TABS: [key: string, label: string][] = [['ALL', 'All'], ['CORP', 'Corporate'], ['IND', 'Individual']];
const KPI_KEY = 'ui.kpisHidden.v1';
const BUTTON_VARIANT: Record<WorkflowAction, ButtonVariant> = { approve: 'primary', submit: 'primary', reject: 'danger', reverse: 'warning', pushback: 'warning', recall: 'secondary' };

interface KpiProps {
  label: string;
  value: number;
  note: string;
  /* The colour of the dot and of the rail along the foot of the card. */
  rail: string;
  onClick?: () => void;
}

/* A KPI card: a dot and label, the figure and a note. A card with a click opens its tab. */
const Kpi = ({ label, value, note, rail, onClick }: KpiProps) => (
  <button type="button" disabled={!onClick} onClick={onClick} className="relative flex flex-col gap-0.5 overflow-hidden rounded-lg border border-line bg-surface px-3.5 pb-2.5 pt-2 text-left enabled:hover:border-primary-soft-border">
    <span className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
      <i className={['size-2 rounded-full', rail].join(' ')} aria-hidden="true" />
      {label}
    </span>
    <span className="text-xl font-medium leading-tight tabular-nums text-ink">{value}</span>
    <span className="truncate text-xs text-ink-tertiary">{note}</span>
  </button>
);

const Filter = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-secondary">
    {label}
    {children}
  </label>
);
const selectClass = 'h-[var(--spacing-control)] rounded-sm border border-line-strong bg-surface px-2 text-md font-normal text-ink outline-none focus:border-primary';

/* Stage 1 of the loan lifecycle: the customer register and its create / edit / review flow. */
export default function Customers() {
  // RequireAuth guarantees a signed-in user on this route.
  const user = useAuth().user as SessionUser;
  const md = useMasterData();
  const [customers, setCustomers] = useState<CustomerView[]>([]);
  const [state, setState] = useState({ loading: true, error: '' });
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateOp, setDateOp] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [sort, setSort] = useState<RegisterSort>({ key: 'createdOn', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[1]);
  const [selectedNo, setSelectedNo] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<{ mode: DialogMode; record: CustomerView | null } | null>(null);
  const [order, setOrder] = useState(loadOrder);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [kpisHidden, setKpisHidden] = useState<boolean>(() => readJson(KPI_KEY, false));
  const [remarkFor, setRemarkFor] = useState<{ action: WorkflowAction; record: CustomerView } | null>(null);
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const columns = useMemo(() => orderedColumns(order), [order]);
  const notify = useCallback((message: string, tone: ToastTone = 'success') => setToast({ message, tone, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const refresh = useCallback(async () => {
    try {
      setCustomers(await listCustomers());
      setState({ loading: false, error: '' });
    } catch (err) {
      setState({ loading: false, error: err instanceof Error ? err.message : 'Could not load customers.' });
    }
  }, []);

  useEffect(() => {
    // The register comes from SAP through the backend.
    refresh();
  }, [refresh]);

  const matchesFilters = useCallback(
    (r: CustomerView) => {
      const q = search.trim().toLowerCase();
      if (q && !r.customerNo.includes(q) && !r.clientName1.toLowerCase().includes(q)) return false;
      if (stateFilter && r.primaryAddress.stateName !== stateFilter) return false;
      if (statusFilter && r.wfStatus !== statusFilter) return false;
      if (dateOp && dateValue) {
        const day = localDateIso(r.createdAt);
        if (dateOp === 'before' && !(day < dateValue)) return false;
        if (dateOp === 'on' && day !== dateValue) return false;
        if (dateOp === 'after' && !(day > dateValue)) return false;
      }
      return true;
    },
    [search, stateFilter, statusFilter, dateOp, dateValue],
  );

  const inTab = (r: CustomerView) => tab === 'ALL' || (tab === 'CORP' ? r.partnerType === '2' : r.partnerType === '1');
  const filtered = useMemo(() => customers.filter(matchesFilters), [customers, matchesFilters]);
  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key) ?? columns[0];
    const pick = (r: CustomerView) => String((col.sort ?? ((x: CustomerView) => col.value(x, md)))(r) ?? '').toLowerCase();
    const dir = sort.dir === 'asc' ? 1 : -1;
    return filtered.filter(inTab).sort((a, b) => pick(a).localeCompare(pick(b), undefined, { numeric: true }) * dir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, tab, sort, columns, md]);

  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const selected = customers.find((c) => c.customerNo === selectedNo) ?? null;
  const today = localDateIso();
  const kpi = {
    total: customers.length,
    corp: customers.filter((r) => r.partnerType === '2').length,
    ind: customers.filter((r) => r.partnerType === '1').length,
    states: new Set(customers.map((r) => r.primaryAddress.stateName)).size,
    today: customers.filter((r) => localDateIso(r.createdAt) === today).length,
  };
  const tabCount = (key: string) => filtered.filter((r) => key === 'ALL' || (key === 'CORP' ? r.partnerType === '2' : r.partnerType === '1')).length;
  const stateOptions = [...new Set(customers.map((r) => r.primaryAddress.stateName))].sort();

  const onSort = (key: string) => {
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));
    setPage(1);
  };
  const reset = () => {
    setSearch(''); setStateFilter(''); setStatusFilter(''); setDateOp(''); setDateValue(''); setTab('ALL'); setPage(1);
  };
  const pickTab = (key: string) => { setTab(key); setPage(1); };

  function exportCsv() {
    const text = toCsv(columns.map((c) => c.label), sorted.map((r) => columns.map((c) => c.value(r, md))));
    downloadCsv(`customer-register-${today}.csv`, text);
    notify(`Exported ${sorted.length} record${sorted.length === 1 ? '' : 's'}.`, 'info');
  }

  async function perform(action: WorkflowAction, record: CustomerView, text = '') {
    setBusy(true);
    try {
      await runAction(record.customerNo, action, { remark: text, version: record.version });
      notify(`${ACTIONS[action].label} done for ${record.customerNo}.`);
      setRemarkFor(null);
      setRemark('');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'The action failed.', 'error');
      setRemarkFor(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  // The action bar only shows with a record selected, so `selected` is set whenever these run.
  const startAction = (action: WorkflowAction) => (ACTIONS[action].remark ? (setRemark(''), setRemarkFor({ action, record: selected! })) : perform(action, selected!));
  const open = (record: CustomerView | null, mode: DialogMode) => setDrawer({ mode, record });
  const toggleKpis = () => setKpisHidden((h) => (writeJson(KPI_KEY, !h), !h));

  return (
    <>
      <PageHeader
        icon={Users}
        breadcrumb={['Customer Onboarding']}
        title="Customer Onboarding"
        description="Create and maintain customer master records and track new registrations"
        actions={
          <Button variant="secondary" size="sm" onClick={toggleKpis} aria-pressed={kpisHidden}>
            {kpisHidden ? <Eye size={14} /> : <EyeOff size={14} />}
            {kpisHidden ? 'Show KPIs' : 'Hide KPIs'}
          </Button>
        }
      />

      {!kpisHidden && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Kpi label="Total Customers" value={kpi.total} note="Registered business partners" rail="bg-primary" onClick={() => pickTab('ALL')} />
          <Kpi label="Corporate" value={kpi.corp} note="Corporate entities" rail="bg-warning" onClick={() => pickTab('CORP')} />
          <Kpi label="Individual" value={kpi.ind} note="Individual customers" rail="bg-ink-tertiary" onClick={() => pickTab('IND')} />
          <Kpi label="States Covered" value={kpi.states} note="Active regions" rail="bg-success" />
          <Kpi label="Added Today" value={kpi.today} note="New registrations" rail="bg-primary" />
        </div>
      )}

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 pt-1">
        <div role="tablist" aria-label="Customer type" className="flex flex-1 gap-1">
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" type="button" aria-selected={tab === key} onClick={() => pickTab(key)} className={['-mb-px border-b-2 px-3 py-2 text-md font-semibold', tab === key ? 'border-primary text-primary' : 'border-transparent text-ink-secondary hover:text-ink'].join(' ')}>
              {label} <span className="ml-1 rounded-full bg-neutral-soft px-1.5 text-xs">{tabCount(key)}</span>
            </button>
          ))}
        </div>
          {can(user, 'customer', 'create') && (
            <div className="ml-auto py-2">
              <Button onClick={() => open(null, 'create')}><Plus size={16} aria-hidden="true" /> Create Customer</Button>
            </div>
          )}
        </div>

        <div className="p-4">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Filter label="Search">
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Customer No or Name…" className={[selectClass, 'w-52 px-2.5'].join(' ')} />
          </Filter>
          <Filter label="State">
            <select value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setPage(1); }} className={selectClass}>
              <option value="">All States</option>
              {stateOptions.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Filter>
          <Filter label="Status">
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className={selectClass}>
              <option value="">All Statuses</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Filter>
          <Filter label="Created Date">
            <span className="flex gap-1">
              <select value={dateOp} onChange={(e) => { setDateOp(e.target.value); setPage(1); }} className={selectClass}>
                <option value="">All Dates</option>
                <option value="before">Created Before</option>
                <option value="on">Created On</option>
                <option value="after">Created After</option>
              </select>
              {dateOp && <div className="w-40"><DateInput aria-label="Filter date" value={dateValue} onChange={(v) => { setDateValue(v); setPage(1); }} /></div>}
            </span>
          </Filter>
          <Button variant="secondary" onClick={reset}>Reset</Button>
          <Button variant="secondary" onClick={() => setLayoutOpen(true)}>Layout</Button>
          <span className="ml-auto flex flex-wrap items-end gap-2">
            <Button variant="secondary" disabled={!selected} onClick={() => open(selected, 'view')}><Eye size={14} aria-hidden="true" /> View</Button>
            <Button variant="secondary" disabled={!selected?.canEdit} title={selected && !selected.canEdit ? 'Not editable in this status or for your role' : undefined} onClick={() => open(selected, 'edit')}>
              <Pencil size={14} aria-hidden="true" /> Edit
            </Button>
            <Button variant="secondary" onClick={exportCsv} disabled={sorted.length === 0}><Download size={14} aria-hidden="true" /> Export</Button>
          </span>
        </div>

        {selected && selected.allowedActions.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-primary-soft-border bg-primary-soft px-3 py-2" aria-label={`Actions for ${selected.customerNo}`}>
            <span className="mr-1 text-sm font-semibold text-ink">{selected.customerNo} · {STATUS_LABEL[selected.wfStatus]}:</span>
            {selected.allowedActions.map((a) => (
              <Button key={a} size="sm" variant={BUTTON_VARIANT[a]} disabled={busy} onClick={() => startAction(a)}>{ACTIONS[a].label}</Button>
            ))}
          </div>
        )}

        {state.error && <p role="alert" className="mb-3 rounded-md border border-error-border bg-error-soft px-3 py-2 text-sm text-error">{state.error}</p>}
        {state.loading ? (
          <p className="py-10 text-center text-ink-secondary">Loading customers…</p>
        ) : (
          <CustomerRegisterTable
            columns={columns} rows={pageRows} total={sorted.length} md={md} sort={sort} onSort={onSort}
            selectedNo={selectedNo} onSelect={setSelectedNo} onOpen={(r) => open(r, 'view')}
            page={Math.min(page, Math.max(1, Math.ceil(sorted.length / pageSize)))} pageSize={pageSize}
            onPage={setPage} onPageSize={(n: number) => { setPageSize(n); setPage(1); }}
          />
        )}
        </div>
      </section>

      {drawer && (
        <CustomerFormDialog
          key={`${drawer.mode}:${drawer.record?.customerNo ?? 'new'}:${drawer.record?.version ?? 0}`}
          mode={drawer.mode}
          record={drawer.record}
          onClose={() => setDrawer(null)}
          onSaved={(saved: CustomerView, message: string) => { setDrawer(null); setSelectedNo(saved.customerNo); notify(message); refresh(); }}
        />
      )}

      {layoutOpen && (
        <ColumnLayoutModal open order={order} onClose={() => setLayoutOpen(false)} onSave={(o: string[]) => { saveOrder(o); setOrder(loadOrder()); setLayoutOpen(false); }} />
      )}

      <Modal
        open={!!remarkFor}
        title={remarkFor ? `${ACTIONS[remarkFor.action].label} ${remarkFor.record.customerNo}` : ''}
        subtitle="A remark is required and is kept in the status history."
        onClose={() => setRemarkFor(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemarkFor(null)}>Cancel</Button>
            <Button variant={remarkFor ? BUTTON_VARIANT[remarkFor.action] : 'primary'} disabled={busy || !remark.trim()} onClick={() => remarkFor && perform(remarkFor.action, remarkFor.record, remark)}>
              {remarkFor ? ACTIONS[remarkFor.action].label : ''}
            </Button>
          </>
        }
      >
        <label className="flex flex-col gap-1 text-xs font-semibold text-ink-secondary">
          Remark <span className="sr-only">(required)</span>
          <textarea value={remark} onChange={(e) => setRemark(e.target.value)} rows={4} maxLength={500} className="rounded-sm border border-line-strong p-2 text-md font-normal text-ink outline-none focus:border-primary" />
        </label>
      </Modal>

      {toast && (
        <div role="status" className={['fixed bottom-4 right-4 z-[70] max-w-sm rounded-md border px-4 py-2.5 text-sm shadow-dialog', toast.tone === 'error' ? 'border-error-border bg-error-soft text-error' : toast.tone === 'info' ? 'border-primary-soft-border bg-primary-soft text-ink' : 'border-success-border bg-success-soft text-success'].join(' ')}>
          {toast.message}
        </div>
      )}
    </>
  );
}
