import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Calendar, Download, Eye, EyeOff, MapPin, Pencil, Plus, User, Users } from 'lucide-react';
import { Button, Modal, PageHeader } from '../components/ui';
import ColumnLayoutModal from '../components/customers/ColumnLayoutModal.jsx';
import CustomerFormDialog from '../components/customers/CustomerFormDialog.jsx';
import CustomerRegisterTable from '../components/customers/CustomerRegisterTable.jsx';
import { PAGE_SIZES, loadOrder, orderedColumns, saveOrder } from '../components/customers/registerColumns.js';
import { useAuth } from '../auth/authContext.js';
import { can } from '../auth/permissions.js';
import { listCustomers, runAction } from '../services/customerService.js';
import { ACTIONS, STATUS_LABEL } from '../services/customerWorkflow.js';
import { useMasterData } from '../services/masterDataService.js';
import { readJson, writeJson } from '../services/storage/localStore.js';
import { downloadCsv, toCsv } from '../utils/csv.js';
import { localDateIso } from '../utils/dates.js';

const TABS = [['ALL', 'All'], ['CORP', 'Corporate'], ['IND', 'Individual']];
const KPI_KEY = 'ui.kpisHidden.v1';
const BUTTON_VARIANT = { approve: 'primary', submit: 'primary', reject: 'danger', reverse: 'warning', pushback: 'warning', recall: 'secondary' };

const Kpi = ({ icon, label, value, note, tone, onClick }) => {
  const Icon = icon;
  return (
  <button type="button" disabled={!onClick} onClick={onClick} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3 text-left shadow-card enabled:hover:border-primary-soft-border">
    <span className={['grid size-10 shrink-0 place-items-center rounded-md', tone].join(' ')}><Icon size={20} aria-hidden="true" /></span>
    <span className="min-w-0">
      <span className="block text-xs font-semibold text-ink-secondary">{label}</span>
      <span className="block text-2xl font-semibold leading-tight text-ink">{value}</span>
      <span className="block truncate text-xs text-ink-tertiary">{note}</span>
    </span>
  </button>
  );
};

const Filter = ({ label, children }) => (
  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-secondary">
    {label}
    {children}
  </label>
);
const selectClass = 'h-[var(--spacing-control)] rounded-sm border border-line-strong bg-surface px-2 text-md font-normal text-ink outline-none focus:border-primary';

/* Stage 1 of the loan lifecycle: the customer register and its create / edit / review flow. */
export default function CustomersPage() {
  const { user } = useAuth();
  const md = useMasterData();
  const [customers, setCustomers] = useState([]);
  const [state, setState] = useState({ loading: true, error: '' });
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateOp, setDateOp] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [sort, setSort] = useState({ key: 'createdOn', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[1]);
  const [selectedNo, setSelectedNo] = useState(null);
  const [drawer, setDrawer] = useState(null); // { mode, record }
  const [order, setOrder] = useState(loadOrder);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [kpisHidden, setKpisHidden] = useState(() => readJson(KPI_KEY, false));
  const [remarkFor, setRemarkFor] = useState(null); // { action, record }
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const columns = useMemo(() => orderedColumns(order), [order]);
  const notify = useCallback((message, tone = 'success') => setToast({ message, tone, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const refresh = useCallback(async () => {
    try {
      setCustomers(await listCustomers(user));
      setState({ loading: false, error: '' });
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  }, [user]);

  useEffect(() => {
    // Reading the local store on mount; with SAP this becomes a network call.
    refresh();
  }, [refresh]);

  const matchesFilters = useCallback(
    (r) => {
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

  const inTab = (r) => tab === 'ALL' || (tab === 'CORP' ? r.partnerType === '2' : r.partnerType === '1');
  const filtered = useMemo(() => customers.filter(matchesFilters), [customers, matchesFilters]);
  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key) ?? columns[0];
    const pick = (r) => String((col.sort ?? ((x) => col.value(x, md)))(r) ?? '').toLowerCase();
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
  const tabCount = (key) => filtered.filter((r) => key === 'ALL' || (key === 'CORP' ? r.partnerType === '2' : r.partnerType === '1')).length;
  const stateOptions = [...new Set(customers.map((r) => r.primaryAddress.stateName))].sort();

  const onSort = (key) => {
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));
    setPage(1);
  };
  const reset = () => {
    setSearch(''); setStateFilter(''); setStatusFilter(''); setDateOp(''); setDateValue(''); setTab('ALL'); setPage(1);
  };
  const pickTab = (key) => { setTab(key); setPage(1); };

  function exportCsv() {
    const text = toCsv(columns.map((c) => c.label), sorted.map((r) => columns.map((c) => c.value(r, md))));
    downloadCsv(`customer-register-${today}.csv`, text);
    notify(`Exported ${sorted.length} record${sorted.length === 1 ? '' : 's'}.`, 'info');
  }

  async function perform(action, record, text = '') {
    setBusy(true);
    try {
      await runAction(user, record.customerNo, action, { remark: text, version: record.version });
      notify(`${ACTIONS[action].label} done for ${record.customerNo}.`);
      setRemarkFor(null);
      setRemark('');
      await refresh();
    } catch (err) {
      notify(err.message, 'error');
      setRemarkFor(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const startAction = (action) => (ACTIONS[action].remark ? (setRemark(''), setRemarkFor({ action, record: selected })) : perform(action, selected));
  const open = (record, mode) => setDrawer({ mode, record });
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
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Kpi icon={Users} label="Total Customers" value={kpi.total} note="Registered business partners" tone="bg-primary-soft text-primary" onClick={() => pickTab('ALL')} />
          <Kpi icon={Building2} label="Corporate" value={kpi.corp} note="Corporate entities" tone="bg-warning-soft text-warning" onClick={() => pickTab('CORP')} />
          <Kpi icon={User} label="Individual" value={kpi.ind} note="Individual customers" tone="bg-neutral-soft text-ink-secondary" onClick={() => pickTab('IND')} />
          <Kpi icon={MapPin} label="States Covered" value={kpi.states} note="Active regions" tone="bg-success-soft text-success" />
          <Kpi icon={Calendar} label="Added Today" value={kpi.today} note="New registrations" tone="bg-primary-soft text-bright-blue" />
        </div>
      )}

      <section className="rounded-lg border border-line bg-surface p-4 shadow-card">
        <div role="tablist" aria-label="Customer type" className="mb-4 flex gap-1 border-b border-divider">
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" type="button" aria-selected={tab === key} onClick={() => pickTab(key)} className={['-mb-px border-b-2 px-3 py-2 text-md font-semibold', tab === key ? 'border-primary text-primary' : 'border-transparent text-ink-secondary hover:text-ink'].join(' ')}>
              {label} <span className="ml-1 rounded-full bg-neutral-soft px-1.5 text-xs">{tabCount(key)}</span>
            </button>
          ))}
        </div>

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
              {dateOp && <input type="date" value={dateValue} onChange={(e) => { setDateValue(e.target.value); setPage(1); }} className={[selectClass, 'px-2'].join(' ')} />}
            </span>
          </Filter>
          <Button variant="secondary" onClick={reset}>Reset</Button>
          <Button variant="secondary" onClick={() => setLayoutOpen(true)}>Layout</Button>
          <span className="ml-auto flex flex-wrap items-end gap-2">
            {can(user, 'customer', 'create') && (
              <Button onClick={() => open(null, 'create')}><Plus size={16} aria-hidden="true" /> Create Customer</Button>
            )}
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
            onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }}
          />
        )}
      </section>

      {drawer && (
        <CustomerFormDialog
          key={`${drawer.mode}:${drawer.record?.customerNo ?? 'new'}:${drawer.record?.version ?? 0}`}
          mode={drawer.mode}
          record={drawer.record}
          onClose={() => setDrawer(null)}
          onSaved={(saved, message) => { setDrawer(null); setSelectedNo(saved.customerNo); notify(message); refresh(); }}
        />
      )}

      {layoutOpen && (
        <ColumnLayoutModal open order={order} onClose={() => setLayoutOpen(false)} onSave={(o) => { saveOrder(o); setOrder(loadOrder()); setLayoutOpen(false); }} />
      )}

      <Modal
        open={!!remarkFor}
        title={remarkFor ? `${ACTIONS[remarkFor.action].label} ${remarkFor.record.customerNo}` : ''}
        subtitle="A remark is required and is kept in the status history."
        onClose={() => setRemarkFor(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemarkFor(null)}>Cancel</Button>
            <Button variant={remarkFor ? BUTTON_VARIANT[remarkFor.action] : 'primary'} disabled={busy || !remark.trim()} onClick={() => perform(remarkFor.action, remarkFor.record, remark)}>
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
