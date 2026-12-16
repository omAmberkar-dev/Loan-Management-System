import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { getVerificationServices, verifyNumber } from '../services/verificationService.ts';
import type { VerificationContext } from '../services/verificationService.ts';
import type { CustomerForm, VerificationType } from '../types/customer.ts';
import { isVerified, keyOf, valueOf } from '../utils/verificationKeys.ts';

const AUTO: VerificationType[] = ['GSTIN', 'AADHAAR', 'UDYAM'];
const WAIT_MS = 700;

/*
 * FS TPI verification inside the customer form, the way LAS does it: a GSTIN, Aadhaar or Udyam number is checked on its own once
 * it is complete (after a short pause), the bank account when the user presses Verify (it needs the IFSC and holder name too).
 * A verified GSTIN fills the PAN (locked) and the legal name. Editing a verified value takes its tick away. A check the server
 * has not set up is not offered, and does not block Continue. `setForm` / `setErrors` are the dialog's own state setters.
 */
interface CheckStatus {
  busy?: boolean;
  message?: string;
  failed?: boolean;
}

interface UseIdentityChecksArgs {
  form: CustomerForm;
  setForm: Dispatch<SetStateAction<CustomerForm>>;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  readOnly: boolean;
}

export function useIdentityChecks({ form, setForm, setErrors, readOnly }: UseIdentityChecksArgs) {
  const [services, setServices] = useState<string[]>([]);
  const [status, setStatus] = useState<Record<string, CheckStatus>>({}); // type -> { busy, message, failed }
  const latest = useRef(form);
  latest.current = form;

  useEffect(() => {
    if (readOnly) return undefined;
    let live = true;
    getVerificationServices().then((list) => live && setServices(list)).catch(() => live && setServices([]));
    return () => {
      live = false;
    };
  }, [readOnly]);

  const available = useCallback((type: VerificationType) => services.includes(type), [services]);
  const set = (type: VerificationType, patch: CheckStatus) => setStatus((s) => ({ ...s, [type]: patch }));

  const run = useCallback(async (type: VerificationType) => {
    const started = latest.current;
    const key = keyOf(type, started);
    if (!key) return;
    set(type, { busy: true });
    try {
      const context: VerificationContext | undefined = type === 'BANK' ? { pan: started.t_pan, ifsc: started.b_ifsc, accountHolderName: started.b_holder } : type === 'UDYAM' ? { pan: started.t_pan } : undefined;
      const result = await verifyNumber(type, valueOf(type, started), context);
      if (keyOf(type, latest.current) !== key) return set(type, {}); // edited while the check ran: this answer is for an older value
      if (!result.verified) return set(type, { failed: true, message: result.message });
      set(type, { message: result.message });
      setForm((f) => {
        const next = { ...f, verified: { ...f.verified, [type]: key } };
        if (type === 'GSTIN') {
          if (result.fill?.pan) next.t_pan = result.fill.pan;
          if (result.fill?.name) next.clientName1 = result.fill.name;
        }
        return next;
      });
      if (type === 'GSTIN') {
        setErrors((e) => {
          const rest = { ...e };
          delete rest.t_pan;
          delete rest.clientName1;
          delete rest['gst.0'];
          return rest;
        });
      } else {
        const field = ({ AADHAAR: 'cu_aadhaar', UDYAM: 'cu_udyam' } as Record<string, string>)[type];
        if (field) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== field)));
      }
    } catch (e) {
      set(type, { failed: true, message: e instanceof Error ? e.message : 'The check could not be run.' });
    }
  }, [setForm, setErrors]);

  // Each automatic check runs once its number is complete and not yet verified.
  const keys = AUTO.map((t) => keyOf(t, form)).join('~');
  useEffect(() => {
    if (readOnly) return undefined;
    const timer = setTimeout(() => {
      AUTO.forEach((type) => {
        const f = latest.current;
        if (services.includes(type) && keyOf(type, f) && !isVerified(type, f)) run(type);
      });
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [keys, services, readOnly, run]);

  // A verified GSTIN that has been edited no longer vouches for the PAN it filled: drop both.
  const gstinKey = keyOf('GSTIN', form);
  useEffect(() => {
    setForm((f) => {
      if (!f.verified?.GSTIN || f.verified.GSTIN === keyOf('GSTIN', f)) return f;
      const verified = { ...f.verified };
      delete verified.GSTIN;
      return { ...f, verified, t_pan: '' };
    });
    setStatus((s) => (s.GSTIN ? { ...s, GSTIN: {} } : s));
  }, [gstinKey, setForm]);

  return {
    services,
    available,
    isVerified: (type: VerificationType) => isVerified(type, form),
    status: (type: VerificationType): CheckStatus => status[type] ?? {},
    verify: run,
    panLocked: available('GSTIN') && isVerified('GSTIN', form),
  };
}
