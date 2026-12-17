import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link2, Plus, RefreshCw } from 'lucide-react';
import Button from '../../components/Button';
import DataTable from '../../components/Table';
import type { TableColumn } from '../../components/Table';
import KpiCards from '../../components/KpiCards';
import Modal from '../../components/Modal';
import Notification from '../../components/Notification';
import PageHeader from '../../components/PageHeader';
import Tabs from '../../components/Tabs';
import Toast from '../../components/Toast';
import { Field, TextInput } from '../../components/Fields/Field';
import { createEndpoint, deleteEndpoint, listEndpoints, updateEndpoint } from '../../services/endpointService.ts';
import type { Endpoint, EndpointKind, MissingEndpoint } from '../../services/endpointService.ts';
import { ApiError } from '../../utils/apiClient.ts';

/*
 * URL settings (admin), in the LAS arrangement: the addresses the application calls, kept in SAP (table ZFS_LMSW_T010).
 * Overview shows the status of the read and a warning about changes. Each section lists the addresses of one kind, with the
 * address editable in place. Adding, changing and deleting an address write to SAP and take effect for every user.
 */
const SECTIONS: { id: EndpointKind; title: string; note: string }[] = [
  { id: 'odata', title: 'OData services', note: 'The SAP OData services the application calls (addresses starting /sap/).' },
  { id: 'external', title: 'External APIs', note: 'Third-party and shared services (addresses starting http:// or https://).' },
  { id: 'other', title: 'Other', note: 'Addresses that are neither: check them, or delete the ones no longer used.' },
];

const DISCLAIMER =
  'Changing an address here writes it to SAP, and every user starts using the new address after the save. A wrong address ' +
  'stops the screens that call it until it is corrected. Check the address with the SAP team before you save it.';

const messageOf = (e: unknown): string => (e instanceof ApiError || e instanceof Error ? e.message : 'The request failed.');

export default function UrlSettings() {
  const [rows, setRows] = useState<Endpoint[]>([]);
  const [missing, setMissing] = useState<MissingEndpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [tab, setTab] = useState<string>('overview');
  const [drafts, setDrafts] = useState<Record<string, { route?: string; isActive?: boolean }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; tone: 'success' | 'error'; message: string } | null>(null);
  const notify = (tone: 'success' | 'error', message: string) => setToast({ id: Date.now(), tone, message });
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ endpointId: '', route: '', isActive: true });
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Endpoint | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    listEndpoints()
      .then((list) => { setRows(list.endpoints); setMissing(list.missing); setLoadError(null); setLoadedAt(new Date()); })
      .catch((e: unknown) => setLoadError(messageOf(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const count = (k: EndpointKind) => rows.filter((r) => r.kind === k).length;
  const sections = SECTIONS.filter((s) => s.id !== 'other' || count('other') > 0);

  const valueOf = (r: Endpoint) => ({ route: drafts[r.endpointId]?.route ?? r.route, isActive: drafts[r.endpointId]?.isActive ?? r.isActive });
  const changed = (r: Endpoint) => {
    const v = valueOf(r);
    return v.route.trim() !== r.route || v.isActive !== r.isActive;
  };
  const draft = (id: string, patch: { route?: string; isActive?: boolean }) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const save = (r: Endpoint) => {
    const v = valueOf(r);
    if (!v.route.trim()) { notify('error', `The address of ${r.endpointId} cannot be empty.`); return; }
    setBusy(r.endpointId);
    updateEndpoint(r.endpointId, { route: v.route.trim(), isActive: v.isActive, version: r.version })
      .then(() => {
        setDrafts((d) => { const next = { ...d }; delete next[r.endpointId]; return next; });
        notify('success', `Address ${r.endpointId} saved in SAP.`);
        load();
      })
      .catch((e: unknown) => notify('error', `Address ${r.endpointId} not saved. ${messageOf(e)}`))
      .finally(() => setBusy(null));
  };

  const remove = () => {
    if (!deleting) return;
    const r = deleting;
    setBusy(r.endpointId);
    deleteEndpoint(r.endpointId, r.version)
      .then(() => { setDeleting(null); notify('success', `Address ${r.endpointId} deleted from SAP.`); load(); })
      .catch((e: unknown) => { setDeleting(null); notify('error', `Address ${r.endpointId} not deleted. ${messageOf(e)}`); })
      .finally(() => setBusy(null));
  };

  /* Adds every address the application needs that the map lacks, each with the address it starts from; they are edited here after. */
  const addMissing = async () => {
    setBusy('missing');
    const added: string[] = [];
    try {
      for (const m of missing) {
        await createEndpoint({ endpointId: m.endpointId, route: m.route, isActive: true });
        added.push(m.endpointId);
      }
      notify('success', `Added ${added.join(', ')} to SAP.`);
    } catch (e: unknown) {
      notify('error', `${added.length ? `Added ${added.join(', ')}, then stopped. ` : ''}${messageOf(e)}`);
    } finally {
      setBusy(null);
      load();
    }
  };

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    const id = form.endpointId.trim();
    if (!/^[A-Za-z0-9_.-]{1,5}$/.test(id)) { setFormError('The API name is 1 to 5 characters: letters, digits, dots, dashes and underscores.'); return; }
    if (!form.route.trim()) { setFormError('Enter the address.'); return; }
    setBusy('new');
    setFormError(null);
    createEndpoint({ endpointId: id, route: form.route.trim(), isActive: form.isActive })
      .then(() => { setAdding(false); setForm({ endpointId: '', route: '', isActive: true }); notify('success', `Address ${id} added in SAP.`); load(); })
      .catch((err: unknown) => setFormError(messageOf(err)))
      .finally(() => setBusy(null));
  };

  const columns: TableColumn<Endpoint>[] = useMemo(() => [
    { key: 'endpointId', label: 'API name', render: (r) => <code className="text-xs text-ink">{r.endpointId}</code> },
    {
      key: 'route', label: 'Address', value: (r) => r.route,
      render: (r) => (
        <input
          aria-label={`Address of ${r.endpointId}`}
          value={valueOf(r).route}
          disabled={busy === r.endpointId}
          onChange={(e) => draft(r.endpointId, { route: e.target.value })}
          className="h-7 w-full min-w-[22rem] rounded-sm border border-line-strong bg-surface px-2 text-sm text-ink"
        />
      ),
    },
    {
      key: 'isActive', label: 'Active', value: (r) => (r.isActive ? 'Yes' : 'No'),
      render: (r) => (
        <input type="checkbox" aria-label={`${r.endpointId} is active`} className="size-3.5 accent-primary" checked={valueOf(r).isActive} disabled={busy === r.endpointId} onChange={(e) => draft(r.endpointId, { isActive: e.target.checked })} />
      ),
    },
    {
      key: 'actions', label: 'Actions', required: true, value: () => '',
      render: (r) => (
        <div className="flex gap-1.5">
          {changed(r) && <Button size="sm" disabled={busy === r.endpointId} onClick={() => save(r)}>Save</Button>}
          <Button size="sm" variant="secondary" disabled={busy === r.endpointId} onClick={() => setDeleting(r)}>Delete</Button>
        </div>
      ),
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [drafts, busy]);

  const section = sections.find((s) => s.id === tab);

  return (
    <>
      <PageHeader
        icon={Link2}
        breadcrumb={['Administration', 'URL settings']}
        title="URL settings"
        description="Every OData and external address the application calls is read from here, kept in SAP. Edit them only on this page."
      />

      <div className="flex flex-col gap-4">
        <section className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 pt-1">
            <div className="min-w-0 flex-1">
              <Tabs items={[{ id: 'overview', label: 'Overview' }, ...sections.map((s) => ({ id: s.id, label: s.title }))]} active={tab} onSelect={setTab} />
            </div>
            <div className="ml-auto flex items-center gap-2 py-2">
              <Button size="sm" variant="secondary" onClick={load} disabled={loading}><RefreshCw size={14} aria-hidden="true" /> Reload addresses</Button>
              <Button size="sm" onClick={() => { setFormError(null); setAdding(true); }}><Plus size={14} aria-hidden="true" /> Add address</Button>
            </div>
          </div>

          {loadError && <div className="px-4 pt-3"><Notification tone="error">{loadError}</Notification></div>}
          {!loadError && missing.length > 0 && (
            <div className="px-4 pt-3">
              <Notification tone="warning">
                <span className="flex flex-wrap items-center gap-3">
                  <span>
                    The application calls {missing.length} address{missing.length === 1 ? '' : 'es'} that {missing.length === 1 ? 'is' : 'are'} not in the map yet, so the screens that use {missing.length === 1 ? 'it' : 'them'} stop working:{' '}
                    {missing.map((m) => `${m.endpointId} (${m.purpose})`).join('; ')}.
                  </span>
                  <Button size="sm" onClick={addMissing} disabled={busy !== null}>{busy === 'missing' ? 'Adding…' : 'Add missing addresses'}</Button>
                </span>
              </Notification>
            </div>
          )}

          {tab === 'overview' && (
            <div className="flex flex-col gap-4 p-4">
              <KpiCards items={[
                { label: 'OData addresses', value: loadError ? undefined : String(count('odata')), caption: 'Start with /sap/' },
                { label: 'External addresses', value: loadError ? undefined : String(count('external')), caption: 'http:// or https://' },
                { label: 'Inactive', value: loadError ? undefined : String(rows.filter((r) => !r.isActive).length), caption: 'Switched off' },
              ]} />
              <dl className="grid max-w-xl grid-cols-[180px_1fr] gap-y-2 text-md">
                <dt className="text-ink-secondary">Connection to SAP</dt><dd className="text-ink">{loadError ? 'Not established' : loadedAt ? 'Connected' : 'Reading…'}</dd>
                <dt className="text-ink-secondary">Read from SAP at</dt><dd className="text-ink">{loadedAt ? loadedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</dd>
                <dt className="text-ink-secondary">Table</dt><dd className="text-ink">ZFS_LMSW_T010</dd>
              </dl>
              <p role="note" className="rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-ink"><strong>Disclaimer.</strong> {DISCLAIMER}</p>
            </div>
          )}

          {section && (
            <>
              <p className="px-4 pt-3 text-sm text-ink-secondary">{section.note}</p>
              <DataTable<Endpoint>
                columns={columns}
                rows={rows.filter((r) => r.kind === section.id)}
                rowKey="endpointId"
                loading={loading}
                searchable
                rowsInput
                showCount
                exportName={`${section.id}-addresses.csv`}
                emptyTitle={loadError ? 'Addresses are not available' : 'No addresses yet'}
                emptyText={loadError ?? 'Add the first address with Add address.'}
              />
            </>
          )}
        </section>
      </div>

      <Modal
        open={adding}
        title="Add address"
        subtitle="Writes a new address to SAP."
        onClose={() => setAdding(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
            <Button type="submit" form="endpoint-form" disabled={busy === 'new'}>{busy === 'new' ? 'Saving…' : 'Add'}</Button>
          </div>
        }
      >
        <form id="endpoint-form" onSubmit={onAdd} className="flex flex-col gap-3">
          <Field label="API name" required htmlFor="ep-id"><TextInput dense id="ep-id" maxLength={5} value={form.endpointId} onChange={(e) => setForm((f) => ({ ...f, endpointId: e.target.value }))} placeholder="e.g. LN001" /></Field>
          <Field label="Address" required htmlFor="ep-route"><TextInput dense id="ep-route" maxLength={1028} value={form.route} onChange={(e) => setForm((f) => ({ ...f, route: e.target.value }))} placeholder="/sap/opu/odata4/… or https://…" /></Field>
          <label className="flex w-fit items-center gap-2 text-md text-ink"><input type="checkbox" className="size-3.5 accent-primary" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} /> Active</label>
          {formError && <Notification tone="error">{formError}</Notification>}
        </form>
      </Modal>

      <Modal
        open={deleting !== null}
        title={`Delete ${deleting?.endpointId ?? ''}`}
        subtitle="Removes this address from SAP."
        onClose={() => setDeleting(null)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="danger" onClick={remove} disabled={busy !== null}>Delete</Button>
          </div>
        }
      >
        <p className="text-md text-ink">Screens that call this address stop working until it is added again. This cannot be undone.</p>
      </Modal>

      {toast && <Toast key={toast.id} tone={toast.tone} onDismiss={() => setToast(null)}>{toast.message}</Toast>}
    </>
  );
}
