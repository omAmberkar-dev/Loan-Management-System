import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, HTMLAttributes, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useAuth } from '../../auth/authContext';
import { countryCodes, phoneRuleFor } from '../../data/countryCodes.ts';
import { useIdentityChecks } from '../../hooks/useIdentityChecks.ts';
import { blankPerson, emptyForm, formToPayload, payloadToForm } from '../../services/customerMapper.ts';
import { getHistory, saveCustomer } from '../../services/customerService.ts';
import { STATUS_LABEL, STATUS_TONE } from '../../services/customerWorkflow.ts';
import { useMasterData } from '../../services/masterDataService.ts';
import type { CustomerForm, CustomerView, GstRow, HistoryEntry, KeyIndividual, SessionUser, VerificationType } from '../../types';
import { MAX_INDIVIDUALS, cinApplies, isIndividual, isOrganization, isRegisteredEntity, roleOf, udyamApplies, validateCustomer, validateField } from '../../utils/customerValidation.ts';
import { formatDateTime } from '../../utils/dates.ts';
import Badge from '../Badge';
import Button from '../Button';
import CustomerSummary from '../CustomerSummary';
import DateInput from '../Fields/DateInput';
import { Field, SelectInput, TextInput } from '../Fields/Field';
import { controlClass } from '../Fields/controlClass.ts';
import Modal from '../Modal';

type Checks = ReturnType<typeof useIdentityChecks>;

export type DialogMode = 'create' | 'edit' | 'view';

interface CustomerFormDialogProps {
  mode: DialogMode;
  record: CustomerView | null;
  onClose: () => void;
  onSaved: (saved: CustomerView, message: string) => void;
}

const TITLES: Record<DialogMode, string> = { create: 'New Customer', edit: 'Edit Customer', view: 'Customer Details' };

/* One step of the dialog. Every step stays mounted (only hidden) so field ids and errors keep working. */
function Block({ n, step, title, children }: { n: number; step: number; title: string; children: ReactNode }) {
  return (
    <section hidden={n !== step} aria-label={title}>
      <h3 className="mb-3 text-sm font-semibold text-dark-blue">{title}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

/* The four steps follow the Customer Portal's sections; `keys` says which error keys belong to each. */
const STEPS = [
  { n: 1, title: 'Customer Information', keys: ['partnerType', 'clientName1', 'c_', 't_', 'gst.', 'cu_', 'o_'] },
  { n: 2, title: 'Address & Key Individuals', keys: ['p_', 's_', 'cp_', 'people'] },
  { n: 3, title: 'Bank Details', keys: ['b_'] },
  { n: 4, title: 'Rating & Segment', keys: ['r_', 'sg_'] },
];
const stepOf = (key: string): number => (key === 'o_ucic' ? 4 : STEPS.find((s) => s.keys.some((k) => key.startsWith(k)))?.n ?? 1);
const spaceAadhaar = (v: unknown): string => String(v).replace(/\D/g, '').slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ');
const years = Array.from({ length: new Date().getFullYear() - 1799 }, (_, i) => String(new Date().getFullYear() - i)).map((y) => ({ code: y, desc: y }));

/* The note under a PAN filled from a verified GSTIN: whether that PAN is itself on the PAN records. */
const panNote = ({ panVerified, panMessage }: { panVerified?: boolean; panMessage?: string }) =>
  panVerified ? 'Filled from the verified GSTIN · PAN verified' : panMessage ? `Filled from the verified GSTIN · ${panMessage}` : 'Filled from the verified GSTIN';

/* The tick, spinner or reason under a field that FS TPI checks. */
function VerifyNote({ checks, type }: { checks: Checks; type: VerificationType }) {
  if (!checks.available(type)) return null;
  const { busy, failed, message } = checks.status(type);
  if (busy) return <span className="text-ink-secondary">Verifying…</span>;
  if (checks.isVerified(type)) return null;
  if (failed) return <span className="text-error">{message}</span>;
  return null;
}

/* The Verify button beside a field FS TPI checks, or, once its number is verified, the badge saying so (as in LAS). */
function WithVerify({ checks, type, readOnly, children }: { checks: Checks; type: VerificationType; readOnly: boolean; children: ReactNode }) {
  if (!checks.available(type) || readOnly) return children;
  const { busy } = checks.status(type);
  const verified = checks.isVerified(type);
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">{children}</div>
      {verified ? (
        <span className="mt-1.5 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-success"><Check size={14} aria-hidden="true" /> Verified</span>
      ) : (
        <Button type="button" variant="secondary" size="sm" disabled={busy || !checks.canVerify(type)} onClick={() => checks.verify(type)} aria-label={`Verify ${type}`}>
          {busy ? 'Verifying…' : 'Verify'}
        </Button>
      )}
    </div>
  );
}

const Group = ({ children }: { children: ReactNode }) => <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-ink-tertiary">{children}</p>;
const Row = ({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 }) => (
  <div className={['grid gap-3', cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'].join(' ')}>{children}</div>
);

/* "+ Add Number" / "+ Add Email": extra values held as a list of strings. */
interface StringListProps {
  items: string[];
  onChange: (items: string[]) => void;
  errors: Record<string, string>;
  listKey: string;
  addLabel: string;
  placeholder?: string;
  disabled?: boolean;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
}

function StringList({ items, onChange, errors, listKey, addLabel, placeholder, disabled, inputMode }: StringListProps) {
  return (
    <div className="space-y-2">
      {items.map((value, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextInput
              value={value}
              inputMode={inputMode}
              placeholder={placeholder}
              disabled={disabled}
              error={errors[`${listKey}.${i}`]}
              onChange={(e) => onChange(items.map((v, j) => (j === i ? e.target.value : v)))}
            />
            {errors[`${listKey}.${i}`] && <p className="mt-1 text-xs text-error">{errors[`${listKey}.${i}`]}</p>}
          </div>
          {!disabled && (
            <button type="button" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))} className="grid size-8 shrink-0 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover hover:text-error">
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ))}
      {!disabled && (
        <button type="button" onClick={() => onChange([...items, ''])} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          <Plus size={14} /> {addLabel}
        </button>
      )}
    </div>
  );
}

/*
 * The customer form, in a drawer on the right (as in the reference HTML's sidebar).
 *   mode "create"  empty form, saves a new draft
 *   mode "edit"    the record's form; the service refuses it unless the status allows editing
 *   mode "view"    read-only, with the status history
 */
export default function CustomerFormDialog({ mode, record, onClose, onSaved }: CustomerFormDialogProps) {
  const md = useMasterData();
  // The customers screen sits behind RequireAuth, so a user is always signed in here.
  const user = useAuth().user as SessionUser;
  const readOnly = mode === 'view';
  const initial = useMemo(() => (record ? payloadToForm(record) : emptyForm()), [record]);
  const [form, setForm] = useState<CustomerForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [step, setStep] = useState(1);
  const [showAccount, setShowAccount] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    if (!record) return undefined;
    let live = true;
    getHistory(user, record.customerNo).catch((): HistoryEntry[] => []).then((rows) => live && setHistory(rows));
    return () => {
      live = false;
    };
  }, [record, user]);

  const dirty = !readOnly && JSON.stringify(form) !== JSON.stringify(initial);
  const checks = useIdentityChecks({ form, setForm, setErrors, readOnly, states: md.state });
  const requestClose = useCallback(() => (dirty ? setDiscard(true) : onClose()), [dirty, onClose]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !confirm && !discard && requestClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirm, discard, requestClose]);

  const change = useCallback((key: string, value: unknown) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  }, []);

  const field = (key: string): string => String((form as unknown as Record<string, unknown>)[key] ?? '');

  const blur = (key: string) => {
    const msg = validateField(key, form);
    setErrors((e) => {
      const next = { ...e };
      if (msg) next[key] = msg;
      else delete next[key];
      return next;
    });
  };

  const bind = (key: string, upper = false) => ({
    id: `f-${key}`,
    value: field(key),
    error: errors[key],
    disabled: readOnly,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => change(key, upper ? e.target.value.toUpperCase() : e.target.value),
    onBlur: () => blur(key),
  });
  const bindDate = (key: string) => ({ id: `f-${key}`, value: field(key), error: errors[key], disabled: readOnly, onChange: (v: string) => change(key, v) });

  const setPerson = (i: number, patch: Partial<KeyIndividual>) => {
    setForm((f) => ({ ...f, people: f.people.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[`people.${i}.${k}`]);
      delete next.people;
      return next;
    });
  };

  const setGst = (i: number, patch: Partial<GstRow>) => {
    setForm((f) => ({ ...f, gstRows: f.gstRows.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
    setErrors((e) => {
      const next = { ...e };
      delete next[`gst.${i}`];
      return next;
    });
  };

  const stepErrors = (n: number) => Object.keys(validateCustomer(form)).filter((k) => stepOf(k) === n);

  function focusField(key: string) {
    const el = document.getElementById(key.startsWith('gst.') ? `f-${key.replace('.', '-')}` : `f-${key}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  }

  function showErrors(found: Record<string, string>) {
    setErrors(found);
    setAttempted(true);
  }

  /* Continue: check this step only, then move on. The last step checks everything and opens the review. */
  function next() {
    const found = validateCustomer(form, { services: checks.services });
    if (step < 4) {
      const mine = Object.keys(found).filter((k) => stepOf(k) === step);
      if (mine.length) {
        showErrors(found);
        setServerError('');
        return setTimeout(() => focusField(mine[0]), 50);
      }
      setAttempted(false);
      return setStep(step + 1);
    }
    const keys = Object.keys(found);
    if (keys.length) {
      showErrors(found);
      setServerError('');
      const first = keys[0];
      setStep(stepOf(first));
      return setTimeout(() => focusField(first), 50);
    }
    setServerError('');
    setAttempted(false);
    setConfirm(true);
  }

  async function submit() {
    setSaving(true);
    try {
      const saved = await saveCustomer(
        user,
        formToPayload(form),
        record ? { version: record.version } : undefined,
      );
      setConfirm(false);
      onSaved(saved, mode === 'create' ? 'Customer created as a draft.' : 'Changes saved.');
    } catch (err) {
      setConfirm(false);
      setServerError(err instanceof Error ? err.message : 'The customer could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const registered = isRegisteredEntity(form.o_legal);
  const individual = isIndividual(form.partnerType);
  const organization = isOrganization(form.partnerType);
  const role = roleOf(form.o_legal);
  const title = TITLES[mode] + (record ? ` · ${record.customerNo}` : '');

  const goTo = (n: number) => (readOnly || n <= step ? setStep(n) : null);
  const stepCount = record ? 5 : 4;
  const errorCount = attempted ? stepErrors(step).length : 0;

  return (
    <>
      <div className="fixed inset-0 z-40 grid place-items-center bg-ink/45 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-dialog">
        <header className="relative flex items-center gap-4 overflow-hidden bg-primary px-5 py-4 text-white">
          <span aria-hidden="true" className="pointer-events-none absolute -top-28 right-10 size-56 rounded-full border-[36px] border-white/15" />
          <span className="relative grid size-12 shrink-0 place-items-center rounded-xl bg-white/15"><UserPlus size={26} aria-hidden="true" /></span>
          <div className="relative min-w-0 flex-1">
            <h2 className="truncate text-xl font-semibold">{title}</h2>
            <p className="flex flex-wrap items-center gap-2 text-sm text-white/80">
              {mode === 'view' ? 'Customer record' : `${STEPS[step - 1]?.title ?? 'Status history'} · Fields marked * are required`}
              {record && <Badge tone={STATUS_TONE[record.wfStatus]}>{STATUS_LABEL[record.wfStatus]}</Badge>}
            </p>
          </div>
          <button type="button" onClick={requestClose} aria-label="Close dialog" className="relative grid size-9 place-items-center rounded-md text-white hover:bg-white/15">
            <X size={20} />
          </button>
        </header>

        <ol aria-label={`Step ${step} of ${stepCount}`} className="mx-5 mt-4 flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3">
          {[...STEPS, ...(record ? [{ n: 5, title: 'History' }] : [])].map((s, idx, all) => (
            <li key={s.n} aria-current={s.n === step ? 'step' : undefined} className={['flex items-center gap-2 text-xs font-semibold', idx < all.length - 1 ? 'flex-1' : '', s.n === step ? 'text-dark-blue' : 'text-ink-secondary'].join(' ')}>
              <button type="button" onClick={() => goTo(s.n)} className="flex items-center gap-2 whitespace-nowrap">
                <i className={['grid size-6 shrink-0 place-items-center rounded-full border text-[11px] not-italic', s.n < step || s.n === step ? 'border-primary bg-primary text-white' : 'border-line-strong bg-surface'].join(' ')}>
                  {s.n < step ? <Check size={13} /> : s.n}
                </i>
                <span className="hidden sm:inline">{s.title}</span>
              </button>
              {idx < all.length - 1 && <span aria-hidden="true" className={['h-px flex-1', s.n < step ? 'bg-primary' : 'bg-line'].join(' ')} />}
            </li>
          ))}
        </ol>

        {record?.wfStatus === 'PUSHED_BACK' && record.lastRemark && (
          <p className="mx-5 mt-3 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-ink">
            <strong>Returned by checker:</strong> {record.lastRemark}
          </p>
        )}
        {(serverError || errorCount > 0) && (
          <p role="alert" className="mx-5 mt-3 rounded-md border border-error-border bg-error-soft px-3 py-2 text-sm text-error">
            {serverError || `Please review this step. ${errorCount} ${errorCount === 1 ? 'field needs' : 'fields need'} your attention before you continue.`}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <Block n={1} step={step} title="Customer Information">
            {!readOnly && checks.notice && (
              <p role="status" className="rounded-sm border border-warning bg-warning-soft px-3 py-2 text-xs text-ink">
                Verification is off: {checks.notice} GSTIN, PAN, Aadhaar, Udyam and bank numbers cannot be verified until it is.
              </p>
            )}
            <Group>Contact Details</Group>
            <Row>
              <Field label="Email Address" required error={errors.c_email1} htmlFor="f-c_email1">
                <TextInput type="email" {...bind('c_email1')} />
              </Field>
              <Field label="Phone Number" required error={errors.c_mobile1} htmlFor="f-c_mobile1">
                <div className="flex gap-2">
                  <div className="w-28 shrink-0">
                    <select aria-label="Country code" value={form.c_phoneCode} disabled={readOnly} onChange={(e) => change('c_phoneCode', e.target.value)} className={[controlClass, 'border-line-strong'].join(' ')}>
                    {countryCodes.map((c) => <option key={c.code} value={c.code}>{c.code} {c.country}</option>)}
                  </select>
                  </div>
                  <div className="min-w-0 flex-1"><TextInput maxLength={phoneRuleFor(form.c_phoneCode).max} inputMode="numeric" {...bind('c_mobile1')} /></div>
                </div>
              </Field>
            </Row>
            <Row>
              <Field label="Telephone" htmlFor="f-c_telephone">
                <TextInput inputMode="tel" {...bind('c_telephone')} />
              </Field>
              <label className="flex items-center gap-2 pt-5 text-md text-ink">
                <input type="checkbox" checked={form.c_emailIntimation} disabled={readOnly} onChange={(e) => change('c_emailIntimation', e.target.checked)} className="size-4 accent-primary" />
                Email Intimation
              </label>
            </Row>
            <Row>
              <StringList items={form.c_phones} onChange={(v) => change('c_phones', v)} errors={errors} listKey="c_phones" addLabel="Add Number" placeholder="Additional mobile" inputMode="numeric" disabled={readOnly} />
              <StringList items={form.c_emails} onChange={(v) => change('c_emails', v)} errors={errors} listKey="c_emails" addLabel="Add Email" placeholder="Additional email" disabled={readOnly} />
            </Row>

            <Group>Customer Information</Group>
            <Row>
              <Field label="Customer Type" required error={errors.partnerType} htmlFor="f-partnerType">
                <SelectInput options={md.partnerType} {...bind('partnerType')} />
              </Field>
              <Field label="Legal Constitution" required error={errors.o_legal} htmlFor="f-o_legal">
                <SelectInput options={md.legalConstitution} {...bind('o_legal')} />
              </Field>
            </Row>
            <div className="grid gap-3 sm:grid-cols-2">
              {form.gstRows.slice(0, 1).map((row, i) => (
                <Field key={i} label="GSTIN" required error={errors[`gst.${i}`]} htmlFor={`f-gst-${i}`} hint={<VerifyNote checks={checks} type="GSTIN" />}>
                  <WithVerify checks={checks} type="GSTIN" readOnly={readOnly}>
                    <TextInput id={`f-gst-${i}`} maxLength={15} placeholder="GSTIN" value={row.gstNo} disabled={readOnly} error={errors[`gst.${i}`]} onChange={(e) => setGst(i, { gstNo: e.target.value.toUpperCase() })} />
                  </WithVerify>
                </Field>
              ))}
              <Field label="PAN" required error={errors.t_pan} htmlFor="f-t_pan" hint={checks.panLocked && !checks.isVerified('PAN') && !checks.status('PAN').busy ? panNote(checks.status('GSTIN')) : <VerifyNote checks={checks} type="PAN" />}>
                <WithVerify checks={checks} type="PAN" readOnly={readOnly}>
                  <TextInput maxLength={10} placeholder="ABCDE1234F" {...bind('t_pan', true)} readOnly={checks.panLocked} />
                </WithVerify>
              </Field>
              <Field label="Customer Legal Name" required error={errors.clientName1} htmlFor="f-clientName1">
                <TextInput maxLength={80} {...bind('clientName1')} />
              </Field>
              {individual && (
                <Field label="Aadhaar Number" required error={errors.cu_aadhaar} htmlFor="f-cu_aadhaar" hint={<VerifyNote checks={checks} type="AADHAAR" />}>
                  <WithVerify checks={checks} type="AADHAAR" readOnly={readOnly}>
                    <TextInput inputMode="numeric" maxLength={14} placeholder="2345 6789 0123" {...bind('cu_aadhaar')} onChange={(e) => change('cu_aadhaar', spaceAadhaar(e.target.value))} />
                  </WithVerify>
                </Field>
              )}
              {individual && (
                <Field label="Date of Birth" error={errors.cu_dob} htmlFor="f-cu_dob">
                  <DateInput {...bindDate('cu_dob')} />
                </Field>
              )}
              {organization && (
                <Field label="Year of Establishment" required error={errors.cu_year} htmlFor="f-cu_year">
                  <SelectInput options={years} placeholder="Select year" {...bind('cu_year')} />
                </Field>
              )}
              <Field label="MSME Status" required error={errors.cu_msme} htmlFor="f-cu_msme">
                <SelectInput options={md.msmeStatus} {...bind('cu_msme')} />
              </Field>
              {(cinApplies(form.cu_msme) || registered) && (
                <Field label="CIN" required error={errors.o_cin} htmlFor="f-o_cin">
                  <TextInput maxLength={21} {...bind('o_cin', true)} />
                </Field>
              )}
              {udyamApplies(form.cu_msme) && (
                <Field label="MSME / Udyam Registration Number" required error={errors.cu_udyam} htmlFor="f-cu_udyam" hint={<VerifyNote checks={checks} type="UDYAM" />}>
                  <WithVerify checks={checks} type="UDYAM" readOnly={readOnly}>
                    <TextInput maxLength={30} {...bind('cu_udyam', true)} />
                  </WithVerify>
                </Field>
              )}
              <Field label="Relationship Manager" required error={errors.c_rm} htmlFor="f-c_rm">
                <SelectInput options={md.relationshipManager} placeholder="Select RM" {...bind('c_rm')} />
              </Field>
            </div>

            <Group>Tax &amp; Company Details</Group>
            <Row cols={3}>
              <Field label="TAN" required error={errors.t_tan} htmlFor="f-t_tan">
                <TextInput maxLength={10} {...bind('t_tan', true)} />
              </Field>
              <Field label="LEI" required error={errors.t_lei} htmlFor="f-t_lei">
                <TextInput maxLength={20} {...bind('t_lei', true)} />
              </Field>
              <Field label="Business Category" required error={errors.o_category} htmlFor="f-o_category">
                <SelectInput options={md.businessCategory} {...bind('o_category')} />
              </Field>
            </Row>
            <Row>
              <Field label="COI Date" required error={errors.o_coiDate} htmlFor="f-o_coiDate">
                <DateInput {...bindDate('o_coiDate')} />
              </Field>
              <Field label="Date of Incorporation" required error={errors.o_doi} htmlFor="f-o_doi">
                <DateInput {...bindDate('o_doi')} />
              </Field>
            </Row>
            {registered && (
              <Row>
                <Field label="Company Reg. Number" required error={errors.o_regNo} htmlFor="f-o_regNo">
                  <TextInput {...bind('o_regNo')} />
                </Field>
              </Row>
            )}
          </Block>

          <Block n={2} step={step} title="Address & Key Individuals">
            <Group>Registered Address</Group>
            <Field label="Address" required error={errors.p_address1} htmlFor="f-p_address1">
              <TextInput {...bind('p_address1')} disabled={readOnly || checks.locked('p_address1')} />
            </Field>
            <Row>
              <Field label="District / County" required error={errors.p_district} htmlFor="f-p_district">
                <TextInput {...bind('p_district')} />
              </Field>
              <Field label="City" required error={errors.p_city} htmlFor="f-p_city">
                <TextInput {...bind('p_city')} />
              </Field>
            </Row>
            <Row cols={3}>
              <Field label="Postal / PIN Code" required error={errors.p_postalCode} htmlFor="f-p_postalCode">
                <TextInput maxLength={6} inputMode="numeric" {...bind('p_postalCode')} disabled={readOnly || checks.locked('p_postalCode')} />
              </Field>
              <Field label="State" required error={errors.p_stateCode} htmlFor="f-p_stateCode">
                <SelectInput options={md.state} {...bind('p_stateCode')} disabled={readOnly || checks.locked('p_stateCode')} />
              </Field>
              <Field label="Country" required error={errors.p_country} htmlFor="f-p_country">
                <SelectInput options={md.country} {...bind('p_country')} />
              </Field>
            </Row>

            <Group>Secondary Address</Group>
            <label className="flex items-center gap-2 text-md text-ink">
              <input type="checkbox" checked={form.s_same} disabled={readOnly} onChange={(e) => change('s_same', e.target.checked)} className="size-4 accent-primary" />
              Same as Registered Address
            </label>
            {!form.s_same && (
              <>
                <Field label="Address" required error={errors.s_address1} htmlFor="f-s_address1">
                  <TextInput {...bind('s_address1')} />
                </Field>
                <Row>
                  <Field label="City" required error={errors.s_city} htmlFor="f-s_city">
                    <TextInput {...bind('s_city')} />
                  </Field>
                  <Field label="State" required error={errors.s_stateCode} htmlFor="f-s_stateCode">
                    <SelectInput options={md.state} {...bind('s_stateCode')} />
                  </Field>
                </Row>
                <Row>
                  <Field label="Postal / PIN Code" required error={errors.s_postalCode} htmlFor="f-s_postalCode">
                    <TextInput maxLength={6} inputMode="numeric" {...bind('s_postalCode')} />
                  </Field>
                  <Field label="Country" required error={errors.s_country} htmlFor="f-s_country">
                    <SelectInput options={md.country} {...bind('s_country')} />
                  </Field>
                </Row>
              </>
            )}

            <Group>Contact Person Details</Group>
            <Field label="Contact Person" required error={errors.cp_name} htmlFor="f-cp_name">
              <TextInput {...bind('cp_name')} />
            </Field>
            <Row>
              <Field label="Mobile No" required error={errors.cp_mobile1} htmlFor="f-cp_mobile1">
                <TextInput maxLength={10} inputMode="numeric" {...bind('cp_mobile1')} />
              </Field>
              <Field label="Email ID" required error={errors.cp_email} htmlFor="f-cp_email">
                <TextInput type="email" {...bind('cp_email')} />
              </Field>
            </Row>
            <Row>
              <StringList items={form.cp_phones} onChange={(v) => change('cp_phones', v)} errors={errors} listKey="cp_phones" addLabel="Add Number" placeholder="Additional mobile" inputMode="numeric" disabled={readOnly} />
              <StringList items={form.cp_emails} onChange={(v) => change('cp_emails', v)} errors={errors} listKey="cp_emails" addLabel="Add Email" placeholder="Additional email" disabled={readOnly} />
            </Row>

            {role && (
              <>
                <Group>{role.plural}</Group>
                {errors.people && <p role="alert" className="text-xs text-error">{errors.people}</p>}
                {form.people.map((p, i) => {
                  type PersonChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
                  const pf = (k: keyof KeyIndividual, extra: { onChange?: PersonChange } = {}) => ({ id: `f-people-${i}-${k}`, value: p[k], disabled: readOnly, error: errors[`people.${i}.${k}`], onChange: ((e) => setPerson(i, { [k]: e.target.value })) as PersonChange, ...extra });
                  const pe = (k: keyof KeyIndividual) => errors[`people.${i}.${k}`];
                  return (
                    <section key={i} aria-label={`${role.singular} ${i + 1}`} className="space-y-3 rounded-lg border border-line p-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-ink">{role.singular} {i + 1}</h4>
                        {!readOnly && (
                          <button type="button" aria-label={`Remove ${role.singular} ${i + 1}`} onClick={() => setForm((f) => ({ ...f, people: f.people.filter((_, j) => j !== i) }))} className="grid size-7 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover hover:text-error">
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                      <Row cols={3}>
                        <Field label="PAN" required error={pe('pan')} htmlFor={`f-people-${i}-pan`}>
                          <TextInput maxLength={10} placeholder="ABCDE1234F" {...pf('pan', { onChange: (e) => setPerson(i, { pan: e.target.value.toUpperCase() }) })} />
                        </Field>
                        <Field label="Aadhaar Number" error={pe('aadhaar')} htmlFor={`f-people-${i}-aadhaar`}>
                          <TextInput maxLength={14} inputMode="numeric" placeholder="2345 6789 0123" {...pf('aadhaar', { onChange: (e) => setPerson(i, { aadhaar: spaceAadhaar(e.target.value) }) })} />
                        </Field>
                        <Field label="Mobile Number" required error={pe('mobile')} htmlFor={`f-people-${i}-mobile`}>
                          <TextInput maxLength={10} inputMode="numeric" {...pf('mobile')} />
                        </Field>
                      </Row>
                      <Field label="Name" required error={pe('name')} htmlFor={`f-people-${i}-name`}>
                        <TextInput {...pf('name')} />
                      </Field>
                      <Field label="Address Line 1" required error={pe('addressLine1')} htmlFor={`f-people-${i}-addressLine1`}>
                        <TextInput {...pf('addressLine1')} />
                      </Field>
                      <Row>
                        <Field label="Address Line 2"><TextInput {...pf('addressLine2')} /></Field>
                        <Field label="Address Line 3"><TextInput {...pf('addressLine3')} /></Field>
                      </Row>
                      <Row cols={3}>
                        <Field label="Pin Code" required error={pe('pinCode')} htmlFor={`f-people-${i}-pinCode`}>
                          <TextInput maxLength={6} inputMode="numeric" {...pf('pinCode')} />
                        </Field>
                        <Field label="District"><TextInput {...pf('district')} /></Field>
                        <Field label="City" required error={pe('city')} htmlFor={`f-people-${i}-city`}>
                          <TextInput {...pf('city')} />
                        </Field>
                      </Row>
                      <Field label="State" required error={pe('state')} htmlFor={`f-people-${i}-state`}>
                        <SelectInput options={md.state} {...pf('state')} />
                      </Field>
                    </section>
                  );
                })}
                {!readOnly && (
                  <button type="button" disabled={form.people.length >= MAX_INDIVIDUALS} onClick={() => setForm((f) => ({ ...f, people: [...f.people, blankPerson()] }))} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline disabled:opacity-50">
                    <Plus size={14} /> Add {role.singular}
                  </button>
                )}
              </>
            )}
          </Block>

          <Block n={3} step={step} title="Bank Details">
            <p className="text-xs text-ink-tertiary">Bank details are optional. Any detail entered is checked.</p>
            <Row>
              <Field label="Account Number" error={errors.b_account} htmlFor="f-b_account" hint={<VerifyNote checks={checks} type="BANK" />}>
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1"><TextInput type={showAccount ? 'text' : 'password'} inputMode="numeric" autoComplete="new-password" {...bind('b_account')} /></div>
                  <button type="button" onClick={() => setShowAccount((s) => !s)} aria-label={showAccount ? 'Hide Account Number' : 'Show Account Number'} aria-pressed={showAccount} className="grid size-8 shrink-0 place-items-center rounded-sm border border-line-strong text-ink-secondary hover:text-primary">
                    {showAccount ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  {checks.available('BANK') && !readOnly && (checks.isVerified('BANK') ? (
                    <span className="mt-1.5 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-success"><Check size={14} aria-hidden="true" /> Verified</span>
                  ) : (
                    <Button type="button" variant="secondary" size="sm" disabled={checks.status('BANK').busy || !checks.canVerify('BANK')} onClick={() => checks.verify('BANK')}>
                      {checks.status('BANK').busy ? 'Verifying…' : 'Verify'}
                    </Button>
                  ))}
                </div>
              </Field>
              <Field label="Bank Name" error={errors.b_bank} htmlFor="f-b_bank">
                <TextInput autoComplete="off" {...bind('b_bank')} />
              </Field>
              <Field label="Branch Name" error={errors.b_branch} htmlFor="f-b_branch">
                <TextInput {...bind('b_branch')} />
              </Field>
              <Field label="IFSC Code" error={errors.b_ifsc} htmlFor="f-b_ifsc">
                <TextInput maxLength={11} placeholder="HDFC0001234" {...bind('b_ifsc', true)} />
              </Field>
              <Field label="Account Holder Name" error={errors.b_holder} htmlFor="f-b_holder">
                <TextInput autoComplete="off" {...bind('b_holder')} />
              </Field>
            </Row>
          </Block>

          <Block n={4} step={step} title="Rating & Segment">
            <Group>Rating Details</Group>
            <Row>
              <Field label="Rating Score" required error={errors.r_score} htmlFor="f-r_score">
                <SelectInput options={md.ratingScore} placeholder="Select Rating" {...bind('r_score')} />
              </Field>
              <Field label="Rating Agency" required error={errors.r_agency} htmlFor="f-r_agency">
                <SelectInput options={md.ratingAgency} {...bind('r_agency')} />
              </Field>
            </Row>
            <Group>Segment Details</Group>
            <Row>
              <Field label="UCIC" required error={errors.o_ucic} htmlFor="f-o_ucic">
                <TextInput {...bind('o_ucic')} />
              </Field>
              <Field label="Segment List" required error={errors.sg_list} htmlFor="f-sg_list">
                <SelectInput options={md.segmentList} {...bind('sg_list')} />
              </Field>
            </Row>
            <Row>
              <Field label="Segment Tagging" htmlFor="f-sg_tagging">
                <SelectInput options={md.segmentTagging} {...bind('sg_tagging')} />
              </Field>
              <Field label="Business Type" required error={errors.sg_bizType} htmlFor="f-sg_bizType">
                <SelectInput options={md.businessType} {...bind('sg_bizType')} />
              </Field>
            </Row>
            <Row>
              <Field label="Industry Type" htmlFor="f-sg_industry">
                <SelectInput options={md.industryType} {...bind('sg_industry')} />
              </Field>
              <Field label="Class of Act 1" htmlFor="f-sg_classOfAct1">
                <SelectInput options={md.classOfAct1} {...bind('sg_classOfAct1')} />
              </Field>
            </Row>
          </Block>

          {record && (
            <Block n={5} step={step} title="Status history">
              {history.length === 0 ? (
                <p className="text-sm text-ink-secondary">No history yet.</p>
              ) : (
                <ol className="space-y-2">
                  {history.map((h) => (
                    <li key={h.id} className="rounded-md border border-line px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-ink">{h.action}</strong>
                        <span className="text-xs text-ink-secondary">{formatDateTime(h.at)} · {h.actor}</span>
                      </div>
                      {h.to && <div className="text-xs text-ink-secondary">{h.from ? `${STATUS_LABEL[h.from]} → ` : ''}{STATUS_LABEL[h.to]}</div>}
                      {h.remark && <div className="mt-1 text-ink">“{h.remark}”</div>}
                    </li>
                  ))}
                </ol>
              )}
            </Block>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-5 py-3">
          <span className="flex gap-2">
            <Button variant="secondary" onClick={requestClose}>{readOnly ? 'Close' : <><X size={16} aria-hidden="true" /> Cancel</>}</Button>
            {!readOnly && <Button variant="secondary" onClick={() => { setForm(initial); setErrors({}); setServerError(''); setAttempted(false); }}>Clear Data</Button>}
          </span>
          <span className="flex gap-2">
            {step > 1 && <Button variant="secondary" onClick={() => setStep(step - 1)}><ArrowLeft size={16} aria-hidden="true" /> Back</Button>}
            {readOnly ? (
              step < stepCount && <Button onClick={() => setStep(step + 1)}>Next <ArrowRight size={16} aria-hidden="true" /></Button>
            ) : (
              <Button onClick={next}>{step === 4 ? (mode === 'edit' ? 'Review changes' : 'Review customer') : 'Continue'} <ArrowRight size={16} aria-hidden="true" /></Button>
            )}
          </span>
        </footer>
      </div>
      </div>

      <Modal
        open={discard}
        title="Discard this customer?"
        subtitle="Everything you have entered will be lost."
        onClose={() => setDiscard(false)}
        footer={<><Button variant="secondary" onClick={() => setDiscard(false)}>Keep editing</Button><Button variant="danger" onClick={onClose}>Discard</Button></>}
      >
        <p className="text-md text-ink-secondary">Your progress is not saved anywhere until you create the customer.</p>
      </Modal>

      <Modal
        open={confirm}
        wide
        title={`${mode === 'edit' ? 'Save changes' : 'Create customer'} — ${form.clientName1}`}
        subtitle="Review the details before saving."
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>Back</Button>
            <Button disabled={saving} onClick={submit}>{saving ? 'Saving…' : mode === 'edit' ? 'Save Changes' : 'Create Customer'}</Button>
          </>
        }
      >
        <CustomerSummary payload={formToPayload(form)} md={md} />
      </Modal>
    </>
  );
}
