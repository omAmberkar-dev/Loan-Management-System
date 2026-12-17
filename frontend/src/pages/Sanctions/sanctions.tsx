import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { FileCheck2, Search } from 'lucide-react';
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
import FeesTable, { newFeeRow } from '../../components/FeesTable';
import type { FeeRow } from '../../components/FeesTable';
import Tabs, { StatusTabs } from '../../components/Tabs';
import type { TableColumn } from '../../components/Table';
import { useAuth } from '../../auth/authContext';
import { can } from '../../auth/permissions';
import { approveSanctions, createSanction, getSanction, listSanctions, pushBackSanction, updateSanction } from '../../services/sanctionService.ts';
import type { MasterItem, Sanction, SanctionDraft, SanctionFilter } from '../../types';
import { INTEREST_CALC_METHODS, INTEREST_FREQUENCIES, INTEREST_TYPES } from './sanctionOptions.ts';
import { getLookup } from '../../services/lookupService.ts';
import type { LookupName } from '../../services/lookupService.ts';
import { ApiError } from '../../utils/apiClient.ts';
import { localDateIso } from '../../utils/dates.ts';
import { DEFAULT_PENAL_INTEREST, MAX_ADDITIONAL_INTEREST, MAX_PENAL_INTEREST } from './sanctionRules.ts';
import { dmy, feeProblem, followEnd, followStart, tenureEndDate } from '../../utils/termRules.ts';

/* R002 create form: the fields the user fills in. SAP fills sanction ID, transaction number, loan account number, status and logs. */
const EMPTY_DRAFT: SanctionDraft = {
  companyCode: '', customerId: '', productType: '', productCategory: '', startDate: '', endDate: '', limitAmount: '',
  penalCharges: '', addInterest: '', incremental: false, interestType: '', isSecured: false, gstNumber: '',
  isin: '', issueStart: '', issueEnd: '', issueInterest: '', faceValue: '', intCalc: '', intFreq: '', redemptionPrincipal: '', remarks: '',
};
/* A new form opens as the LAS one does: the start date is today, the end date the end of the 36th month from it, penal charges 18 %. */
const newDraft = (): SanctionDraft => {
  const start = localDateIso();
  return { ...EMPTY_DRAFT, startDate: start, endDate: tenureEndDate(start), penalCharges: DEFAULT_PENAL_INTEREST };
};
const EMPTY_FILTER: SanctionFilter = { customerFrom: '', customerTo: '', sanctionFrom: '', sanctionTo: '', status: '' };

const STATUS_LABEL: Record<Sanction['status'], string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };
const CATEGORY_LABEL: Record<string, string> = { LOAN: 'Loan', DEB: 'Debenture' };

const COLUMNS: TableColumn<Sanction>[] = [
  { key: 'sanctionId', label: 'Sanction' },
  { key: 'customer', label: 'Customer', value: (r) => `${r.customer} ${r.customerName}`, render: (r) => `${r.customerName} (${r.customer})` },
  { key: 'productCategory', label: 'Product', render: (r) => CATEGORY_LABEL[r.productCategory] ?? r.productCategory },
  { key: 'limitAmount', label: 'Limit', numeric: true, render: (r) => `${r.currency} ${r.limitAmount.toLocaleString('en-IN')}` },
  { key: 'endDate', label: 'Valid to' },
  { key: 'status', label: 'Status', render: (r) => r.stage || STATUS_LABEL[r.status] },
];

const messageOf = (e: unknown): string => (e instanceof ApiError || e instanceof Error ? e.message : 'The request failed.');

/* Shape checks only (required, numbers, dates in order). R002's own validation runs in SAP. */
function validateDraft(d: SanctionDraft, fees: FeeRow[]): string | null {
  if (!d.companyCode) return 'Choose a company code.';
  if (!d.customerId) return 'Choose a customer.';
  if (!d.productType) return 'Choose a product type.';
  if (!d.productCategory) return 'Choose a product category.';
  if (!d.startDate) return 'Enter the start date.';
  if (!d.endDate) return 'Enter the end date.';
  if (d.endDate < d.startDate) return 'End date cannot be before the start date.';
  if (!(Number(d.limitAmount) >= 1)) return 'Enter a limit amount of at least ₹1.';
  if (Number(d.penalCharges) < 0 || Number(d.addInterest) < 0) return 'Penal charges and additional interest cannot be negative.';
  if (Number(d.penalCharges) > MAX_PENAL_INTEREST) return `Penal charges cannot be more than ${MAX_PENAL_INTEREST}%.`;
  if (Number(d.addInterest) > MAX_ADDITIONAL_INTEREST) return `Additional interest cannot be more than ${MAX_ADDITIONAL_INTEREST}%.`;
  // Each fee date lies within the sanction's start and end date, both included.
  const fee = feeProblem(fees, { from: d.startDate, to: d.endDate }, Number(d.limitAmount) || 0);
  if (fee) return fee;
  if (d.isSecured || d.productCategory === 'DEB') {
    if (!d.isin.trim()) return 'Enter the ISIN.';
    if (!d.issueStart || !d.issueEnd) return 'Enter the issue start and end dates.';
    if (d.issueEnd <= d.issueStart) return 'The issue end must be after the issue start.';
    if (!(Number(d.faceValue) > 0)) return 'Enter a face value above zero.';
    if (Number(d.issueInterest) > 0 && (!d.intCalc || !d.intFreq)) {
      return 'Choose the interest calculation method and frequency for the issue interest.';
    }
  }
  return null;
}

const KPI_DOT = { pending: "bg-primary", approved: "bg-success", rejected: "bg-error" } as const;
const KPI_LABEL = { pending: "Pending approval", approved: "Approved", rejected: "Rejected" } as const;
const KPI_CAPTION = { pending: "Waiting for an approver", approved: "Approved in SAP", rejected: "Rejected in SAP" } as const;

/* LAS KPI card: a dot and label on top, the figure, a caption, and a tone rail along the foot. */
function KpiStrip({ rows }: { rows: Sanction[] }) {
  const count = (s: Sanction["status"]) => rows.filter((r) => r.status === s).length;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {(Object.keys(KPI_LABEL) as (keyof typeof KPI_LABEL)[]).map((s) => (
        <div key={s} className="relative flex flex-col gap-0.5 overflow-hidden rounded-lg border border-line bg-surface px-3.5 pb-2.5 pt-2">
          <span className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <i className={`size-2 rounded-full ${KPI_DOT[s]}`} aria-hidden="true" />
            {KPI_LABEL[s]}
          </span>
          <strong className="text-xl font-medium leading-tight tabular-nums text-ink">{count(s)}</strong>
          <small className="text-xs text-ink-tertiary">{KPI_CAPTION[s]}</small>
        </div>
      ))}
    </div>
  );
}

/* One flat form layout: three columns, no nested box or section bars. */
/* A checkbox drawn as a small bordered button, so the flags sit neatly in a row. */
const Flag = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex h-7 cursor-pointer items-center gap-2 rounded-sm border border-line-strong bg-surface px-2.5 text-md text-ink hover:bg-surface-hover">
    <input type="checkbox" className="size-3.5 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

const Row2 = ({ children }: { children: ReactNode }) => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;

/* The status tab each sanction status maps to. The filter sends the status; "all" sends none. */
const TAB_STATUS: Record<string, SanctionFilter['status']> = { all: '', approved: 'approved', pending: 'pending', rejected: 'rejected' };
const TAB_KEYS = ['all', 'approved', 'pending', 'rejected'];

const LIST_LABEL: Record<LookupName, string> = {
  'company-codes': 'company codes',
  'business-partners': 'customers',
  'product-types': 'product types',
  'fee-flow-types': 'fee flow types',
};

export default function Sanctions() {
  const [rows, setRows] = useState<Sanction[]>([]);
  const [filter, setFilter] = useState<SanctionFilter>(EMPTY_FILTER);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'success' | 'error'>('success');
  // The corner message after Create and Approve: SAP's facility number on success, SAP's own words on a refusal.
  const [toast, setToast] = useState<{ id: number; tone: 'success' | 'error'; message: string } | null>(null);
  const notify = (tone: 'success' | 'error', message: string) => setToast({ id: Date.now(), tone, message });
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<SanctionDraft>(newDraft);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { user } = useAuth();
  const [editId, setEditId] = useState<string | null>(null);
  const [pushRow, setPushRow] = useState<Sanction | null>(null);
  const [pushRemarks, setPushRemarks] = useState('');
  const [pushError, setPushError] = useState<string | null>(null);

  const load = useCallback((f: SanctionFilter) => {
    setLoading(true);
    listSanctions(f)
      .then((list) => { setRows(list); setLoadError(null); })
      .catch((e: unknown) => setLoadError(messageOf(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => load(filter), [load, filter]);

  /* Drop-down lists come from SAP through the backend (services/lookupService.ts). A list that fails to load stays empty. */
  const [lists, setLists] = useState<Partial<Record<LookupName, MasterItem[]>>>({});
  const [listsError, setListsError] = useState<string | null>(null);
  useEffect(() => {
    const names: LookupName[] = ['company-codes', 'business-partners', 'product-types', 'fee-flow-types'];
    Promise.allSettled(names.map((n) => getLookup(n))).then((results) => {
      const next: Partial<Record<LookupName, MasterItem[]>> = {};
      const failed: string[] = [];
      results.forEach((r, i) => { if (r.status === 'fulfilled') next[names[i]] = r.value; else failed.push(LIST_LABEL[names[i]]); });
      setLists(next);
      setListsError(failed.length ? `Not loaded from SAP: ${failed.join(', ')}.` : null);
    });
  }, []);
  const opts = (n: LookupName): MasterItem[] => lists[n] ?? [];

  /* Business partners are searched on SAP, not in the loaded list: typing a number or name asks SAP for the
     matching partners (all of them, however many). Names seen so far are kept, so the picked one still reads. */
  const [partnerOpts, setPartnerOpts] = useState<MasterItem[] | null>(null);
  const partnerNames = useRef(new Map<string, string>());
  const partnerQuery = useRef<number | undefined>(undefined);
  const remember = (items: MasterItem[]) => {
    for (const i of items) partnerNames.current.set(i.code, i.desc);
    return items;
  };
  const searchPartners = (q: string) => {
    window.clearTimeout(partnerQuery.current);
    partnerQuery.current = window.setTimeout(() => {
      getLookup('business-partners', q.trim())
        .then((items) => setPartnerOpts(remember(items)))
        .catch(() => setPartnerOpts(null));
    }, 300);
  };
  const partnerChoices = useMemo<MasterItem[]>(() => {
    const base = partnerOpts ?? lists['business-partners'] ?? [];
    const picked = draft.customerId;
    return picked && !base.some((o) => o.code === picked)
      ? [{ code: picked, desc: partnerNames.current.get(picked) ?? picked }, ...base]
      : base;
  }, [partnerOpts, lists, draft.customerId]);

  /* The start date drives two things, as in LAS: the end date follows it (until the maker sets another), and so do the
     dates of the fee rows that are still the start date. */
  const changeStart = (v: string) => {
    setDraft((d) => ({ ...d, startDate: v, endDate: v ? followEnd(d.endDate, d.startDate, v) : d.endDate }));
    setFees((rows) => followStart(rows, draft.startDate, v));
  };
  const set = <K extends keyof SanctionDraft>(key: K, value: SanctionDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setF = <K extends keyof SanctionFilter>(key: K, value: SanctionFilter[K]) => setFilter((f) => ({ ...f, [key]: value }));

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    const problem = validateDraft(draft, fees);
    if (problem) { setFormError(problem); if (problem.startsWith('Fee/Charges')) setFormTab('fees'); return; }
    setSaving(true);
    setFormError(null);
    const body = { ...draft, isin: draft.isin.trim(), gstNumber: draft.gstNumber.trim() };
    const request: Promise<{ sanctionId: string }> = editId ? updateSanction(editId, body) : createSanction(body);
    request
      .then((saved) => {
        setFormOpen(false);
        setDraft(newDraft());
        setEditId(null);
        if (editId) {
          setNoticeTone('success');
          setNotice(`Sanction ${saved.sanctionId} updated in SAP.`);
        } else {
          notify('success', `Sanction ${saved.sanctionId} saved and submitted. A checker can now approve it.`);
        }
        load(filter);
      })
      .catch((err: unknown) => {
        setFormError(messageOf(err));
        if (!editId) notify('error', `Sanction not saved. ${messageOf(err)}`);
      })
      .finally(() => setSaving(false));
  };

  const onApprove = (row: Sanction) => {
    setBusyId(row.sanctionId);
    setNotice(null);
    approveSanctions([row])
      .then(([result]) => {
        // SAP made the facility and the row is approved: it has no further actions.
        setRows((list) => list.map((r) => (r.sanctionId === row.sanctionId ? { ...r, status: 'approved', stage: 'Approved', dealNumber: result?.facilityNumber ?? r.dealNumber, allowedActions: [] } : r)));
        notify('success', `Facility ${result?.facilityNumber ?? ''} created in SAP. Sanction ${row.sanctionId} approved.`);
      })
      .catch((err: unknown) => notify('error', `Sanction ${row.sanctionId} not approved. ${messageOf(err)}`))
      .finally(() => setBusyId(null));
  };

  const onEdit = (row: Sanction) => {
    setBusyId(row.sanctionId);
    setNotice(null);
    getSanction(row.sanctionId)
      .then((d) => { setDraft(d); setFees(followStart([newFeeRow()], '', d.startDate)); setEditId(row.sanctionId); setFormError(null); setFormTab('basic'); setFormOpen(true); })
      .catch((err: unknown) => { setNoticeTone('error'); setNotice(messageOf(err)); })
      .finally(() => setBusyId(null));
  };

  const onPushBack = () => {
    if (!pushRow) return;
    if (!pushRemarks.trim()) { setPushError('Enter the reason for pushing back.'); return; }
    setBusyId(pushRow.sanctionId);
    pushBackSanction(pushRow.sanctionId, pushRemarks.trim())
      .then((updated) => {
        setRows((list) => list.map((r) => (r.sanctionId === updated.sanctionId ? updated : r)));
        setNoticeTone('success');
        setNotice(`Sanction ${pushRow.sanctionId} pushed back.`);
        setPushRow(null);
        setPushRemarks('');
      })
      .catch((err: unknown) => setPushError(messageOf(err)))
      .finally(() => setBusyId(null));
  };

  /* Every action shows for every user. A button is active only when the user's role grants it (set in
     Users and roles) and SAP lists the action for this sanction. SAP still checks it again on save. */
  const GRANT = { edit: 'update', pushback: 'return', approve: 'approve' } as const;
  const canDo = (row: Sanction, action: keyof typeof GRANT) =>
    can(user, 'sanction', GRANT[action]) && row.allowedActions.includes(action) && busyId !== row.sanctionId;

  const columns: TableColumn<Sanction>[] = [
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

  const activeTab = Object.keys(TAB_STATUS).find((k) => TAB_STATUS[k] === filter.status) ?? 'all';

  const showSecurity = draft.isSecured || draft.productCategory === 'DEB';
  /* Form tabs, as LAS's pop-up: Basic Details, and Security Details when the security fields apply. */
  const [formTab, setFormTab] = useState<'basic' | 'fees' | 'security'>('basic');
  const [fees, setFees] = useState<FeeRow[]>(() => [newFeeRow()]);
  /* All three tabs show; Security Details opens only while Secured is ticked. */
  const currentFormTab = formTab === 'security' && !draft.isSecured ? 'basic' : formTab;
  const formTabs = [
    { id: 'basic', label: 'Basic Details' },
    { id: 'fees', label: 'Fees & Charges' },
    { id: 'security', label: 'Security Details', disabled: !draft.isSecured },
  ];
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const visibleRows = q ? rows.filter((r) => [r.sanctionId, r.customer, r.customerName].join(" ").toLowerCase().includes(q)) : rows;


  return (
    <>
      <PageHeader
        icon={FileCheck2}
        breadcrumb={["Lending", "Sanctions"]}
        title="Sanctions"
        description="Sanction creation and approval · Loan and debenture"
      />

      <div className="flex flex-col gap-4">
        {/* 1. KPIs across the full width */}
        <KpiStrip rows={rows} />

        <section className="overflow-hidden rounded-lg border border-line bg-surface">
          {/* 2. Status tabs, search and the new-sanction action on one row */}
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
            {/* Counts come from the server once the list is filtered, so the tabs show none for now. */}
            <StatusTabs keys={TAB_KEYS} active={activeTab} count={() => 0} onSelect={(key) => setF("status", TAB_STATUS[key] ?? "")} />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Button onClick={() => { setFormError(null); setDraft(newDraft()); setEditId(null); setFormTab('basic'); setFees(followStart([newFeeRow()], '', localDateIso())); setFormOpen(true); }}>New sanction</Button>
            </div>
          </div>

          {notice && <div className="px-4 pt-3"><Notification tone={noticeTone} onDismiss={() => setNotice(null)}>{notice}</Notification></div>}

          {/* 4. The table, as on LAS */}
          <DataTable<Sanction>
            columns={columns}
            rows={visibleRows}
            rowKey="sanctionId"
            loading={loading}
            searchable={false}
            rowsInput
            showCount
            exportName="sanctions.csv"
            leading={<>
              <label className="relative w-[300px]">
                <span className="sr-only">Search sanctions</span>
                <Search size={14} aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
                <input
                  type="search"
                  placeholder="Search all sanctions…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-7 w-full rounded-sm border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-ink-disabled"
                />
              </label>
              <select
                aria-label="Filter status"
                value={filter.status}
                onChange={(e) => setF("status", e.target.value as SanctionFilter['status'])}
                className="h-7 rounded-sm border border-line-strong bg-surface px-2.5 text-sm text-ink"
              >
                <option value="">All statuses</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </>}
            totals={{
              sanctionId: 'Totals',
              limitAmount: visibleRows.reduce((sum, r) => sum + (Number(r.limitAmount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            }}
            emptyTitle={loadError ? "Sanctions are not available" : "No sanctions found"}
            emptyText={loadError ?? "Sanctions matching the filter will be listed here."}
          />
        </section>
      </div>

      <Modal
        open={formOpen}
        wide
        title={editId ? `Edit sanction ${editId}` : 'New sanction'}
        subtitle={editId ? 'Saves the changes in SAP.' : 'Creates the sanction in SAP (R002).'}
        onClose={() => { setFormOpen(false); setEditId(null); }}
        footer={
          /* One row: the remarks box (always visible, whichever tab is open) and the Create button. */
          <div className="flex w-full items-stretch gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="s-remarks" className="sr-only">Remarks</label>
              <textarea
                id="s-remarks"
                rows={1}
                maxLength={255}
                placeholder="Remarks for the checker (optional)"
                value={draft.remarks}
                onChange={(e) => set('remarks', e.target.value)}
                className="block h-[var(--spacing-control)] w-full resize-none rounded-sm border border-line-strong bg-surface px-3 py-1.5 text-md text-ink placeholder:text-ink-disabled"
              />
            </div>
            <Button type="submit" form="sanction-form" disabled={saving} className="h-auto! self-stretch">{saving ? 'Saving…' : editId ? 'Save changes' : 'Create'}</Button>
          </div>
        }
      >
        <form
          id="sanction-form"
          onSubmit={onCreate}
          // Enter inside a field must not create the sanction: only the Create button does.
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault(); }}
          className="flex flex-col gap-4"
        >
          {listsError && <Notification tone="warning">{listsError}</Notification>}

          <Tabs items={formTabs} active={currentFormTab} onSelect={(id) => setFormTab(id as 'basic' | 'fees' | 'security')} sub />

          {currentFormTab === 'basic' && (<>
          <Section title="Customer and product">
            <Row2>
              <Field label="Company code" required htmlFor="s-cc"><Combobox dense id="s-cc" value={draft.companyCode} onChange={(v) => set('companyCode', v)} options={opts('company-codes')} /></Field>
              <Field label="Customer ID" required htmlFor="s-cust"><Combobox dense id="s-cust" value={draft.customerId} onChange={(v) => set('customerId', v)} options={partnerChoices} onSearch={searchPartners} /></Field>
              <Field label="Product type" required htmlFor="s-ptype"><Combobox dense id="s-ptype" value={draft.productType} onChange={(v) => set('productType', v)} options={opts('product-types')} /></Field>
              <Field label="Product category" required htmlFor="s-cat">
                <Combobox dense id="s-cat" value={draft.productCategory} onChange={(v) => set('productCategory', v as SanctionDraft['productCategory'])} options={[{ code: 'LOAN', desc: 'Loan' }, { code: 'DEB', desc: 'Debenture' }]} />
              </Field>
            </Row2>
          </Section>

          <Section title="Validity, limit and tax">
            <Row2>
              <Field label="Start date" required htmlFor="s-start"><DateInput id="s-start" value={draft.startDate} onChange={changeStart} /></Field>
              <Field label="End date" required htmlFor="s-end"><DateInput id="s-end" value={draft.endDate} onChange={(v) => set('endDate', v)} /></Field>
              <Field label="Limit amount" required htmlFor="s-limit"><AmountInput dense id="s-limit" label="Limit amount" value={draft.limitAmount} onChange={(v) => set('limitAmount', v)} /></Field>
              <Field label="GST number" htmlFor="s-gst"><TextInput dense id="s-gst" maxLength={20} value={draft.gstNumber} onChange={(e) => set('gstNumber', e.target.value.toUpperCase())} /></Field>
            </Row2>
          </Section>

          <Section title="Interest and security">
            <Row2>
              <Field label="Interest type" htmlFor="s-itype"><Combobox dense id="s-itype" value={draft.interestType} onChange={(v) => set('interestType', v)} options={INTEREST_TYPES} /></Field>
              <Field label="Penal charges" htmlFor="s-penal"><TextInput dense id="s-penal" type="number" min="0" step="0.0000001" value={draft.penalCharges} onChange={(e) => set('penalCharges', e.target.value)} /></Field>
              <Field label="Additional interest" htmlFor="s-addint"><TextInput dense id="s-addint" type="number" min="0" step="0.0001" value={draft.addInterest} onChange={(e) => set('addInterest', e.target.value)} /></Field>
            </Row2>
            <div className="flex flex-wrap gap-2">
              <Flag label="Incremental" checked={draft.incremental} onChange={(v) => set('incremental', v)} />
              <Flag label="Secured" checked={draft.isSecured} onChange={(v) => set('isSecured', v)} />
            </div>
          </Section>

          </>)}

          {currentFormTab === 'fees' && (
            <div className="min-h-[min(40vh,320px)]">
              <p className="mb-2 text-xs text-ink-tertiary">
                Fee dates must fall between the start date{draft.startDate ? ` (${dmy(draft.startDate)})` : ''} and the end date{draft.endDate ? ` (${dmy(draft.endDate)})` : ''}.
              </p>
              <FeesTable rows={fees} onChange={setFees} principal={Number(draft.limitAmount) || 0} flowTypes={opts('fee-flow-types')} />
            </div>
          )}

          {currentFormTab === 'security' && (<>
            {!showSecurity && <Notification tone="warning">Tick Secured on Basic Details (or choose the Debenture category) to make these fields required.</Notification>}
            <Section title="Security issue">
              <Row2>
                <Field label="ISIN" required htmlFor="d-isin"><TextInput dense id="d-isin" maxLength={12} value={draft.isin} onChange={(e) => set('isin', e.target.value.toUpperCase())} /></Field>
                <Field label="Issue start date" required htmlFor="d-is"><DateInput id="d-is" value={draft.issueStart} onChange={(v) => set('issueStart', v)} /></Field>
                <Field label="Issue end date" required htmlFor="d-ie"><DateInput id="d-ie" value={draft.issueEnd} onChange={(v) => set('issueEnd', v)} /></Field>
                <Field label="Issue interest rate" htmlFor="d-int"><TextInput dense id="d-int" type="number" min="0" step="0.0001" value={draft.issueInterest} onChange={(e) => set('issueInterest', e.target.value)} /></Field>
                <Field label="Face value" required htmlFor="d-fv"><AmountInput dense id="d-fv" label="Face value" value={draft.faceValue} onChange={(v) => set('faceValue', v)} /></Field>
              </Row2>
            </Section>

            <Section title="Security interest and redemption">
              <Row2>
                <Field label="Interest calculation method" htmlFor="d-calc"><Combobox dense id="d-calc" value={draft.intCalc} onChange={(v) => set('intCalc', v)} options={INTEREST_CALC_METHODS} /></Field>
                <Field label="Interest repayment frequency" htmlFor="d-freq"><Combobox dense id="d-freq" value={draft.intFreq} onChange={(v) => set('intFreq', v)} options={INTEREST_FREQUENCIES} /></Field>
                <Field label="Redemption principal" htmlFor="d-red"><AmountInput dense id="d-red" label="Redemption principal" value={draft.redemptionPrincipal} onChange={(v) => set('redemptionPrincipal', v)} /></Field>
              </Row2>
            </Section>
          </>)}

          {formError && <Notification tone="error">{formError}</Notification>}
        </form>
      </Modal>

      <Modal
        open={pushRow !== null}
        title={`Push back ${pushRow?.sanctionId ?? ''}`}
        subtitle="Sends the sanction back to the maker with a reason."
        onClose={() => setPushRow(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPushRow(null)}>Cancel</Button>
            <Button onClick={onPushBack} disabled={busyId !== null}>Push back</Button>
          </>
        }
      >
        <Field label="Reason" required htmlFor="pb-remarks" error={pushError ?? undefined}>
          <TextInput dense id="pb-remarks" maxLength={255} value={pushRemarks} onChange={(e) => setPushRemarks(e.target.value)} />
        </Field>
      </Modal>
      {toast && <Toast key={toast.id} tone={toast.tone} onDismiss={() => setToast(null)}>{toast.message}</Toast>}
    </>
  );
}
