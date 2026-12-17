import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { HandCoins, Search } from 'lucide-react';
import Button from '../../components/Button';
import PageHeader from '../../components/PageHeader';
import DataTable from '../../components/Table';
import Modal from '../../components/Modal';
import { Field, TextInput } from '../../components/Fields/Field';
import Combobox from '../../components/Combobox';
import AmountInput from '../../components/Fields/AmountInput';
import DateInput from '../../components/Fields/DateInput';
import Notification from '../../components/Notification';
import Toast from '../../components/Toast';
import Section from '../../components/Section';
import Tabs, { StatusTabs } from '../../components/Tabs';
import FeesTable, { newFeeRow } from '../../components/FeesTable';
import type { FeeRow } from '../../components/FeesTable';
import type { TableColumn } from '../../components/Table';
import { useAuth } from '../../auth/authContext';
import { can } from '../../auth/permissions';
import { approveDrawdowns, createDrawdown, getDrawdown, listDrawdowns, pushBackDrawdown, updateDrawdown } from '../../services/drawdownService.ts';
import { listSanctions } from '../../services/sanctionService.ts';
import { getLookup } from '../../services/lookupService.ts';
import type { Drawdown, DrawdownDraft, DrawdownFilter, MasterItem, Sanction } from '../../types';
import { CALC_METHODS, INTEREST_CATEGORIES, INTEREST_FREQUENCY, PERIODIC_REPAYMENT, REPAYMENT_FREQUENCIES, REPAYMENT_TYPES } from './drawdownOptions.ts';
import { drawdownProblem, newDrawdownDates } from './drawdownRules.ts';
import { dmy, followStart, tenureEndDate } from '../../utils/termRules.ts';
import { ApiError } from '../../utils/apiClient.ts';
import { isoToDisplay, localDateIso } from '../../utils/dates.ts';

const EMPTY_DRAFT: DrawdownDraft = {
  sanctionId: '', companyCode: '', amount: '', startDate: '', endDate: '', repaymentType: '', repaymentFreq: '',
  interestCategory: INTEREST_CATEGORIES[0].code, rate: '', calcMethod: CALC_METHODS[0].code, monthEnd: false, remarks: '',
};
const EMPTY_FILTER: DrawdownFilter = { sanctionFrom: '', sanctionTo: '', drawdownFrom: '', drawdownTo: '', status: '' };

const STATUS_LABEL: Record<Drawdown['status'], string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

const COLUMNS: TableColumn<Drawdown>[] = [
  { key: 'drawdownId', label: 'Drawdown' },
  { key: 'sanctionId', label: 'Sanction' },
  { key: 'amount', label: 'Amount', numeric: true, render: (r) => `${r.currency} ${r.amount.toLocaleString('en-IN')}` },
  { key: 'rate', label: 'Rate %', numeric: true },
  { key: 'startDate', label: 'Start', render: (r) => isoToDisplay(r.startDate) },
  { key: 'endDate', label: 'End', render: (r) => isoToDisplay(r.endDate) },
  { key: 'status', label: 'Status', render: (r) => r.stage || STATUS_LABEL[r.status] },
];

const messageOf = (e: unknown): string => (e instanceof ApiError || e instanceof Error ? e.message : 'The request failed.');

const KPI_TONE = { pending: 'bg-primary', approved: 'bg-success', rejected: 'bg-error' } as const;
const KPI_LABEL = { pending: 'Pending approval', approved: 'Approved', rejected: 'Rejected' } as const;
const KPI_CAPTION = { pending: 'Waiting for an approver', approved: 'Loan created in SAP', rejected: 'Rejected in SAP' } as const;

function KpiStrip({ rows }: { rows: Drawdown[] }) {
  const count = (s: Drawdown['status']) => rows.filter((r) => r.status === s).length;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {(Object.keys(KPI_LABEL) as (keyof typeof KPI_LABEL)[]).map((s) => (
        <div key={s} className="relative flex flex-col gap-0.5 overflow-hidden rounded-lg border border-line bg-surface px-3.5 pb-2.5 pt-2">
          <span className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <i className={`size-2 rounded-full ${KPI_TONE[s]}`} aria-hidden="true" />
            {KPI_LABEL[s]}
          </span>
          <strong className="text-xl font-medium leading-tight tabular-nums text-ink">{count(s)}</strong>
          <small className="text-xs text-ink-tertiary">{KPI_CAPTION[s]}</small>
        </div>
      ))}
    </div>
  );
}

const Row2 = ({ children }: { children: ReactNode }) => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;

/* A facility of the workbench: an approved sanction, with what its drawdowns have used. */
interface Facility {
  sanctionId: string; companyCode: string; customer: string; facilityNo: string; startDate: string; endDate: string;
  limit: number; currency: string; utilised: number; available: number; utilisation: number; bucket: string; status: 'ACTIVE' | 'EXPIRED';
}
const BUCKETS = ['<1 YR', '1-3 YR', '3-5 YR', '>5 YR'];
/* Remaining term from today to the end date. */
function bucketOf(end: string): string {
  const years = (new Date(end).getTime() - Date.now()) / (365.25 * 24 * 3600 * 1000);
  return years < 1 ? '<1 YR' : years < 3 ? '1-3 YR' : years < 5 ? '3-5 YR' : '>5 YR';
}
const money = (n: number) => n.toLocaleString('en-IN');
const FACILITY_COLUMNS_BASE: TableColumn<Facility>[] = [
  { key: 'customer', label: 'BP' },
  { key: 'facilityNo', label: 'Facility no.' },
  { key: 'startDate', label: 'Start date', render: (r) => isoToDisplay(r.startDate) },
  { key: 'endDate', label: 'End date', render: (r) => isoToDisplay(r.endDate) },
  { key: 'limit', label: 'Limit amount', numeric: true, render: (r) => money(r.limit) },
  { key: 'currency', label: 'Curr' },
  { key: 'utilised', label: 'Utilised', numeric: true, render: (r) => (r.utilised ? money(r.utilised) : '') },
  { key: 'available', label: 'Available', numeric: true, render: (r) => money(r.available) },
  { key: 'utilisation', label: 'Utilisation %', numeric: true, render: (r) => (r.utilised ? `${r.utilisation.toFixed(1)}%` : '') },
  { key: 'bucket', label: 'Bucket', render: (r) => <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">{r.bucket}</span> },
  { key: 'status', label: 'Status', render: (r) => (
    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${r.status === 'ACTIVE' ? 'border-success text-success' : 'border-line-strong text-ink-secondary'}`}>{r.status}</span>
  ) },
];

function WorkbenchKpis({ facilities }: { facilities: Facility[] }) {
  const sum = (f: (x: Facility) => number) => facilities.reduce((t, x) => t + f(x), 0);
  const cards = [
    ['Total facilities', String(facilities.length)], ['Total limit (INR)', money(sum((x) => x.limit))],
    ['Utilised (INR)', money(sum((x) => x.utilised))], ['Available (INR)', money(sum((x) => x.available))],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-0.5 rounded-lg border border-line bg-surface px-3.5 py-2">
          <span className="text-xs text-ink-secondary">{label}</span>
          <strong className="text-xl font-medium leading-tight tabular-nums text-ink">{value}</strong>
        </div>
      ))}
    </div>
  );
}

const TAB_STATUS: Record<string, DrawdownFilter['status']> = { all: '', approved: 'approved', pending: 'pending', rejected: 'rejected' };
const TAB_KEYS = ['all', 'approved', 'pending', 'rejected'];

export default function Drawdowns() {
  const [rows, setRows] = useState<Drawdown[]>([]);
  const [filter, setFilter] = useState<DrawdownFilter>(EMPTY_FILTER);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'success' | 'error'>('success');
  // The corner message after Create and Approve: SAP's loan number on success, SAP's own words on a refusal.
  const [toast, setToast] = useState<{ id: number; tone: 'success' | 'error'; message: string } | null>(null);
  const notify = (tone: 'success' | 'error', message: string) => setToast({ id: Date.now(), tone, message });
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<DrawdownDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { user } = useAuth();
  const [editId, setEditId] = useState<string | null>(null);
  const [pushRow, setPushRow] = useState<Drawdown | null>(null);
  const [pushRemarks, setPushRemarks] = useState('');
  const [pushError, setPushError] = useState<string | null>(null);
  const [formTab, setFormTab] = useState<'basic' | 'fees'>('basic');
  const [fees, setFees] = useState<FeeRow[]>(() => [newFeeRow()]);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'workbench' | 'list'>('workbench');
  const [allDrawdowns, setAllDrawdowns] = useState<Drawdown[]>([]);
  const [wbSearch, setWbSearch] = useState('');
  const [wbCompany, setWbCompany] = useState('');
  const [wbStatus, setWbStatus] = useState('');
  const [wbBucket, setWbBucket] = useState('');
  const loadAll = useCallback(() => { listDrawdowns({}).then(setAllDrawdowns).catch(() => setAllDrawdowns([])); }, []);
  useEffect(loadAll, [loadAll]);

  const load = useCallback((f: DrawdownFilter) => {
    setLoading(true);
    listDrawdowns(f)
      .then((list) => { setRows(list); setLoadError(null); })
      .catch((e: unknown) => setLoadError(messageOf(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => load(filter), [load, filter]);

  /* The lists a drawdown picks from: approved sanctions, product types and fee flow types, all read from SAP. */
  const [sanctions, setSanctions] = useState<Sanction[]>([]);
  const [flowTypes, setFlowTypes] = useState<MasterItem[]>([]);
  const [listsError, setListsError] = useState<string | null>(null);
  useEffect(() => {
    Promise.allSettled([listSanctions({ status: 'approved' }), getLookup('fee-flow-types')]).then(([s, f]) => {
      if (s.status === 'fulfilled') setSanctions(s.value);
      if (f.status === 'fulfilled') setFlowTypes(f.value);
      const failed = [s, f].map((r, i) => (r.status === 'rejected' ? ['approved sanctions', 'fee flow types'][i] : '')).filter(Boolean);
      setListsError(failed.length ? `Not loaded from SAP: ${failed.join(', ')}.` : null);
    });
  }, []);
  const sanctionOptions = useMemo<MasterItem[]>(
    () => sanctions.map((s) => ({ code: s.sanctionId, desc: `${s.customer} · ${s.currency} ${s.limitAmount.toLocaleString('en-IN')}` })),
    [sanctions],
  );
  const chosen = sanctions.find((s) => s.sanctionId === draft.sanctionId);

  const set = <K extends keyof DrawdownDraft>(key: K, value: DrawdownDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setF = <K extends keyof DrawdownFilter>(key: K, value: DrawdownFilter[K]) => setFilter((f) => ({ ...f, [key]: value }));
  /* Picking a sanction opens the dates as LAS does: today (or the sanction's start when later) to the 36th month's end (or the
     sanction's end when sooner). The fee dates follow. A correction keeps its own dates. */
  const pickSanction = (id: string) => {
    const sn = sanctions.find((x) => x.sanctionId === id);
    const dates = editId ? {} : newDrawdownDates(sn, localDateIso());
    setDraft((d) => ({ ...d, ...dates, sanctionId: id, companyCode: sn?.companyCode ?? '' }));
    if (!editId) setFees((rows) => followStart(rows, draft.startDate, (dates as { startDate?: string }).startDate ?? draft.startDate));
  };
  /* The start date moves the end date with it (until the maker sets another) and the fee dates still on it. */
  const changeStart = (v: string) => {
    const cap = chosen?.endDate ?? '';
    setDraft((d) => ({ ...d, startDate: v, endDate: v && (!d.endDate || d.endDate === tenureEndDate(d.startDate, undefined, cap)) ? tenureEndDate(v, undefined, cap) : d.endDate }));
    setFees((rows) => followStart(rows, draft.startDate, v));
  };

  const closeForm = () => { setFormOpen(false); setEditId(null); };

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    const problem = drawdownProblem(draft, fees, chosen, availableFor(draft.sanctionId));
    if (problem) { setFormError(problem); if (problem.startsWith('Fee/Charges')) setFormTab('fees'); return; }
    setSaving(true);
    setFormError(null);
    const request: Promise<{ drawdownId: string }> = editId ? updateDrawdown(editId, draft) : createDrawdown(draft);
    request
      .then((saved) => {
        closeForm();
        setDraft(EMPTY_DRAFT);
        if (editId) { setNoticeTone('success'); setNotice(`Drawdown ${saved.drawdownId} updated in SAP.`); }
        else notify('success', `Drawdown ${saved.drawdownId} saved and submitted. A checker can now approve it.`);
        load(filter);
        loadAll();
      })
      .catch((err: unknown) => {
        setFormError(messageOf(err));
        if (!editId) notify('error', `Drawdown not saved. ${messageOf(err)}`);
      })
      .finally(() => setSaving(false));
  };

  const onApprove = (row: Drawdown) => {
    setBusyId(row.drawdownId);
    setNotice(null);
    approveDrawdowns([row])
      .then(([result]) => {
        setRows((list) => list.map((r) => (r.drawdownId === row.drawdownId ? { ...r, status: 'approved', stage: 'Approved', dealNumber: result?.loanNumber ?? r.dealNumber, allowedActions: [] } : r)));
        notify('success', `Loan ${result?.loanNumber ?? ''} created in SAP. Drawdown ${row.drawdownId} approved.`);
        loadAll();
      })
      .catch((err: unknown) => notify('error', `Drawdown ${row.drawdownId} not approved. ${messageOf(err)}`))
      .finally(() => setBusyId(null));
  };

  const onEdit = (row: Drawdown) => {
    setBusyId(row.drawdownId);
    setNotice(null);
    getDrawdown(row.drawdownId)
      .then((d) => { setDraft(d); setFees(followStart([newFeeRow()], '', d.startDate)); setEditId(row.drawdownId); setFormError(null); setFormTab('basic'); setFormOpen(true); })
      .catch((err: unknown) => { setNoticeTone('error'); setNotice(messageOf(err)); })
      .finally(() => setBusyId(null));
  };

  const onPushBack = () => {
    if (!pushRow) return;
    if (!pushRemarks.trim()) { setPushError('Enter the reason for pushing back.'); return; }
    setBusyId(pushRow.drawdownId);
    pushBackDrawdown(pushRow.drawdownId, pushRemarks.trim())
      .then((updated) => {
        setRows((list) => list.map((r) => (r.drawdownId === updated.drawdownId ? updated : r)));
        setNoticeTone('success');
        setNotice(`Drawdown ${pushRow.drawdownId} pushed back.`);
        setPushRow(null);
        setPushRemarks('');
      })
      .catch((err: unknown) => setPushError(messageOf(err)))
      .finally(() => setBusyId(null));
  };

  /* Every action shows for every user. A button is active only when the user's role grants it (set in Users and
     roles) and the row lists the action. SAP checks it again on save. */
  const GRANT = { edit: 'update', pushback: 'return', approve: 'approve' } as const;
  const canDo = (row: Drawdown, action: keyof typeof GRANT) =>
    can(user, 'drawdown', GRANT[action]) && row.allowedActions.includes(action) && busyId !== row.drawdownId;

  const columns: TableColumn<Drawdown>[] = [
    ...COLUMNS,
    {
      key: 'actions',
      label: 'Actions',
      required: true,
      value: () => '',
      render: (row) => (
        <div className="flex gap-1.5">
          <Button variant="secondary" size="sm" disabled={!canDo(row, 'edit')} onClick={() => onEdit(row)}>Edit</Button>
          <Button variant="secondary" size="sm" disabled={!canDo(row, 'pushback')} onClick={() => { setPushError(null); setPushRemarks(''); setPushRow(row); }}>Push back</Button>
          <Button size="sm" disabled={!canDo(row, 'approve')} onClick={() => onApprove(row)}>Approve</Button>
        </div>
      ),
    },
  ];

  /* Facilities: each approved sanction, with what its pending and approved drawdowns use of the limit. */
  const facilities = useMemo<Facility[]>(() => sanctions.map((sn) => {
    const utilised = allDrawdowns.filter((d) => d.sanctionId === sn.sanctionId && d.companyCode === sn.companyCode && d.status !== 'rejected').reduce((t, d) => t + d.amount, 0);
    return {
      sanctionId: sn.sanctionId, companyCode: sn.companyCode, customer: sn.customer, facilityNo: sn.dealNumber, startDate: sn.startDate, endDate: sn.endDate,
      limit: sn.limitAmount, currency: sn.currency, utilised, available: sn.limitAmount - utilised,
      utilisation: sn.limitAmount > 0 ? (utilised / sn.limitAmount) * 100 : 0, bucket: bucketOf(sn.endDate),
      status: sn.endDate && sn.endDate < new Date().toISOString().slice(0, 10) ? 'EXPIRED' : 'ACTIVE',
    };
  }), [sanctions, allDrawdowns]);
  const wbQ = wbSearch.trim().toLowerCase();
  const visibleFacilities = facilities.filter((f) =>
    (!wbQ || `${f.customer} ${f.facilityNo} ${f.sanctionId}`.toLowerCase().includes(wbQ)) &&
    (!wbCompany || f.companyCode === wbCompany) && (!wbStatus || f.status === wbStatus) && (!wbBucket || f.bucket === wbBucket));
  const openNew = (sanctionId = '') => {
    const sn = sanctions.find((x) => x.sanctionId === sanctionId);
    const dates = newDrawdownDates(sn, localDateIso());
    setFormError(null); setEditId(null); setFormTab('basic'); setFees(followStart([newFeeRow()], '', dates.startDate));
    setDraft({ ...EMPTY_DRAFT, ...dates, sanctionId, companyCode: sn?.companyCode ?? '' });
    setFormOpen(true);
  };
  const facilityColumns: TableColumn<Facility>[] = [
    ...FACILITY_COLUMNS_BASE,
    { key: 'action', label: 'Action', required: true, value: () => '', render: (f) => (
      <Button variant="secondary" size="sm" disabled={f.status !== 'ACTIVE' || !can(user, 'drawdown', 'create')} onClick={() => openNew(f.sanctionId)}>+ Drawdown</Button>
    ) },
  ];
  const selectCls = 'h-7 rounded-sm border border-line-strong bg-surface px-2.5 text-sm text-ink';
  const activeTab = Object.keys(TAB_STATUS).find((k) => TAB_STATUS[k] === filter.status) ?? 'all';
  const periodic = PERIODIC_REPAYMENT.includes(draft.repaymentType);
  /* What a sanction may still draw: its limit less the pending and approved drawdowns. Editing a pending drawdown gives its own
     amount back. */
  const ownPending = editId ? allDrawdowns.find((d) => d.drawdownId === editId && d.status === 'pending')?.amount ?? 0 : 0;
  function availableFor(id: string): number {
    const f = facilities.find((x) => x.sanctionId === id);
    return f ? f.available + ownPending : 0;
  }
  const overLimit = !!chosen && Number(draft.amount) > availableFor(chosen.sanctionId);
  const q = search.trim().toLowerCase();
  const visibleRows = q ? rows.filter((r) => [r.drawdownId, r.sanctionId, r.dealNumber].join(' ').toLowerCase().includes(q)) : rows;

  return (
    <>
      <PageHeader icon={HandCoins} breadcrumb={['Lending', 'Drawdowns']} title="Drawdowns" description="Drawdown creation and approval · Disbursements against an approved sanction" />

      <Tabs items={[{ id: 'workbench', label: 'Drawdown Workbench' }, { id: 'list', label: 'List Of Drawdowns' }]} active={view} onSelect={(id) => setView(id as 'workbench' | 'list')} />

      {view === 'workbench' && (
        <div className="mt-4 flex flex-col gap-4">
          <WorkbenchKpis facilities={facilities} />
          <section className="overflow-hidden rounded-lg border border-line bg-surface">
            <h2 className="px-4 pt-3 text-md font-medium text-ink">Facility records</h2>
            <DataTable<Facility>
              columns={facilityColumns}
              rows={visibleFacilities}
              rowKey="sanctionId"
              loading={false}
              searchable={false}
              rowsInput
              showCount
              exportName="facilities.csv"
              leading={<>
                <label className="relative w-[240px]">
                  <span className="sr-only">Search facilities</span>
                  <Search size={14} aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
                  <input type="search" placeholder="Search BP / facility no." value={wbSearch} onChange={(e) => setWbSearch(e.target.value)}
                    className="h-7 w-full rounded-sm border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-ink-disabled" />
                </label>
                <select aria-label="Filter company code" value={wbCompany} onChange={(e) => setWbCompany(e.target.value)} className={selectCls}>
                  <option value="">Co.Code: All</option>
                  {[...new Set(facilities.map((f) => f.companyCode))].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select aria-label="Filter facility status" value={wbStatus} onChange={(e) => setWbStatus(e.target.value)} className={selectCls}>
                  <option value="">Status: All</option>
                  <option value="ACTIVE">Active</option>
                  <option value="EXPIRED">Expired</option>
                </select>
                <select aria-label="Filter bucket" value={wbBucket} onChange={(e) => setWbBucket(e.target.value)} className={selectCls}>
                  <option value="">All buckets</option>
                  {BUCKETS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                <Button variant="secondary" size="sm" onClick={() => { setWbSearch(''); setWbCompany(''); setWbStatus(''); setWbBucket(''); }}>Reset</Button>
              </>}
              emptyTitle="No facilities found"
              emptyText="Approved sanctions are listed here as facilities a drawdown can be raised against."
            />
          </section>
        </div>
      )}

      {view === 'list' && (
      <div className="mt-4 flex flex-col gap-4">
        <KpiStrip rows={rows} />

        <section className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
            <StatusTabs keys={TAB_KEYS} active={activeTab} count={() => 0} onSelect={(key) => setF('status', TAB_STATUS[key] ?? '')} />
          </div>

          {notice && <div className="px-4 pt-3"><Notification tone={noticeTone} onDismiss={() => setNotice(null)}>{notice}</Notification></div>}

          <DataTable<Drawdown>
            columns={columns}
            rows={visibleRows}
            rowKey="drawdownId"
            loading={loading}
            searchable={false}
            rowsInput
            showCount
            exportName="drawdowns.csv"
            leading={<>
              <label className="relative w-[300px]">
                <span className="sr-only">Search drawdowns</span>
                <Search size={14} aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
                <input
                  type="search"
                  placeholder="Search all drawdowns…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-7 w-full rounded-sm border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-ink-disabled"
                />
              </label>
              <select
                aria-label="Filter status"
                value={filter.status}
                onChange={(e) => setF('status', e.target.value as DrawdownFilter['status'])}
                className="h-7 rounded-sm border border-line-strong bg-surface px-2.5 text-sm text-ink"
              >
                <option value="">All statuses</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </>}
            totals={{
              drawdownId: 'Totals',
              amount: visibleRows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            }}
            emptyTitle={loadError ? 'Drawdowns are not available' : 'No drawdowns found'}
            emptyText={loadError ?? 'Drawdowns matching the filter will be listed here.'}
          />
        </section>
      </div>
      )}

      <Modal
        open={formOpen}
        wide
        title={editId ? `Edit drawdown ${editId}` : 'New drawdown'}
        subtitle={editId ? 'Saves the changes in SAP.' : 'Saves the drawdown in SAP as pending.'}
        onClose={closeForm}
        footer={
          <div className="flex w-full flex-col gap-3">
            <Field label="Remarks" htmlFor="d-remarks">
              <textarea
                id="d-remarks"
                rows={2}
                maxLength={255}
                placeholder="Remarks for the checker (optional)"
                value={draft.remarks}
                onChange={(e) => set('remarks', e.target.value)}
                className="w-full rounded-sm border border-line-strong bg-surface px-3 py-2 text-md text-ink placeholder:text-ink-disabled"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={closeForm}>Cancel</Button>
              <Button type="submit" form="drawdown-form" disabled={saving}>{saving ? 'Saving…' : editId ? 'Save changes' : 'Create drawdown'}</Button>
            </div>
          </div>
        }
      >
        <form
          id="drawdown-form"
          onSubmit={onCreate}
          // Enter inside a field must not create the drawdown: only the Create button does.
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault(); }}
          className="flex flex-col gap-4"
        >
          {listsError && <Notification tone="warning">{listsError}</Notification>}

          <Tabs items={[{ id: 'basic', label: 'Basic Details' }, { id: 'fees', label: 'Fees & Charges' }]} active={formTab} onSelect={(id) => setFormTab(id as 'basic' | 'fees')} sub />

          {formTab === 'basic' && (<>
            <Section title="Sanction">
              <Row2>
                <Field label="Sanction" required htmlFor="d-sanction"><Combobox dense id="d-sanction" value={draft.sanctionId} onChange={pickSanction} options={sanctionOptions} placeholder="Select an approved sanction" /></Field>
                <Field label="Company code" htmlFor="d-cc"><TextInput dense id="d-cc" readOnly value={draft.companyCode} /></Field>
                <Field label="Customer" htmlFor="d-cust"><TextInput dense id="d-cust" readOnly value={chosen?.customer ?? ''} /></Field>
                <Field label="Facility no." htmlFor="d-fac"><TextInput dense id="d-fac" readOnly value={chosen?.dealNumber ?? ''} /></Field>
              </Row2>
            </Section>

            <Section title="Transaction, amount and term">
              <Row2>
                <Field label="Drawdown amount" required htmlFor="d-amt"><AmountInput dense id="d-amt" label="Drawdown amount" value={draft.amount} onChange={(v) => set('amount', v)} /></Field>
                <Field label="Start date" required htmlFor="d-start"><DateInput id="d-start" value={draft.startDate} onChange={changeStart} /></Field>
                <Field label="End date" required htmlFor="d-end"><DateInput id="d-end" value={draft.endDate} onChange={(v) => set('endDate', v)} /></Field>
                <Field label="Currency" htmlFor="d-cur"><TextInput dense id="d-cur" readOnly value={chosen?.currency ?? 'INR'} /></Field>
                <Field label="Principal repayment type" required htmlFor="d-rtype"><Combobox dense id="d-rtype" value={draft.repaymentType} onChange={(v) => setDraft((d) => ({ ...d, repaymentType: v, repaymentFreq: PERIODIC_REPAYMENT.includes(v) ? d.repaymentFreq : '' }))} options={REPAYMENT_TYPES} /></Field>
                {periodic && <Field label="Principal repayment frequency" required htmlFor="d-rfreq"><Combobox dense id="d-rfreq" value={draft.repaymentFreq} onChange={(v) => set('repaymentFreq', v)} options={REPAYMENT_FREQUENCIES} /></Field>}
              </Row2>
              {overLimit && <Notification tone="warning">The amount is above what this sanction may still draw.</Notification>}
            </Section>

            <Section title="Interest details">
              <Row2>
                <Field label="Interest category" required htmlFor="d-icat"><Combobox dense id="d-icat" value={draft.interestCategory} onChange={(v) => set('interestCategory', v)} options={INTEREST_CATEGORIES} /></Field>
                <Field label="Interest rate (%)" required htmlFor="d-rate"><TextInput dense id="d-rate" type="number" min="0" step="0.0001" placeholder="e.g. 8.50" value={draft.rate} onChange={(e) => set('rate', e.target.value)} /></Field>
                <Field label="Interest frequency" htmlFor="d-ifreq"><TextInput dense id="d-ifreq" readOnly value={INTEREST_FREQUENCY} /></Field>
                <Field label="Interest calculation method" required htmlFor="d-calc"><Combobox dense id="d-calc" value={draft.calcMethod} onChange={(v) => set('calcMethod', v)} options={CALC_METHODS} /></Field>
              </Row2>
              <label className="flex h-7 w-fit cursor-pointer items-center gap-2 rounded-sm border border-line-strong bg-surface px-2.5 text-md text-ink hover:bg-surface-hover">
                <input type="checkbox" className="size-3.5 accent-primary" checked={draft.monthEnd} onChange={(e) => set('monthEnd', e.target.checked)} />
                Month end
              </label>
            </Section>
          </>)}

          {formTab === 'fees' && (
            <div className="min-h-[min(40vh,320px)]">
              <p className="mb-2 text-xs text-ink-tertiary">
                Fee dates must fall between the drawdown's start date{draft.startDate ? ` (${dmy(draft.startDate)})` : ''} and end date{draft.endDate ? ` (${dmy(draft.endDate)})` : ''}.
              </p>
              <FeesTable rows={fees} onChange={setFees} principal={Number(draft.amount) || 0} flowTypes={flowTypes} />
            </div>
          )}

          {formError && <Notification tone="error">{formError}</Notification>}
        </form>
      </Modal>

      <Modal
        open={pushRow !== null}
        title={`Push back ${pushRow?.drawdownId ?? ''}`}
        subtitle="Sends the drawdown back to the maker with a reason."
        onClose={() => setPushRow(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPushRow(null)}>Cancel</Button>
            <Button onClick={onPushBack} disabled={busyId !== null}>Push back</Button>
          </>
        }
      >
        <Field label="Reason" required htmlFor="dpb-remarks" error={pushError ?? undefined}>
          <TextInput dense id="dpb-remarks" maxLength={255} value={pushRemarks} onChange={(e) => setPushRemarks(e.target.value)} />
        </Field>
      </Modal>
      {toast && <Toast key={toast.id} tone={toast.tone} onDismiss={() => setToast(null)}>{toast.message}</Toast>}
    </>
  );
}
