import { useCallback, useEffect, useRef, useState } from 'react';
import { getVerificationServices, verifyNumber } from '../../services/verificationService.js';
import { CHECKS, isVerified, keyOf, valueOf } from '../../utils/verificationKeys.js';

const AUTO = ['GSTIN', 'AADHAAR', 'UDYAM'];
const WAIT_MS = 700;

/*
 * FS TPI verification inside the customer form, the way LAS does it: a GSTIN, Aadhaar or Udyam number is checked on its own once
 * it is complete (after a short pause), the bank account when the user presses Verify (it needs the IFSC and holder name too).
 * A verified GSTIN fills the PAN (locked) and the legal name. Editing a verified value takes its tick away. A check the server
 * has not set up is not offered, and does not block Continue. `setForm` / `setErrors` are the dialog's own state setters.
 */
export function useIdentityChecks({ form, setForm, setErrors, readOnly }) {
  const [services, setServices] = useState([]);
  const [status, setStatus] = useState({}); // type -> { busy, message, failed }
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

  const available = useCallback((type) => services.includes(type), [services]);
  const set = (type, patch) => setStatus((s) => ({ ...s, [type]: patch }));

  const run = useCallback(async (type) => {
    const started = latest.current;
    const key = keyOf(type, started);
    if (!key) return;
    set(type, { busy: true });
    try {
      const context = type === 'BANK' ? { pan: started.t_pan, ifsc: started.b_ifsc, accountHolderName: started.b_holder } : type === 'UDYAM' ? { pan: started.t_pan } : undefined;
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
          const { t_pan: _pan, clientName1: _name, 'gst.0': _gst, ...rest } = e;
          return rest;
        });
      } else {
        const field = { AADHAAR: 'cu_aadhaar', UDYAM: 'cu_udyam' }[type];
        if (field) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== field)));
      }
    } catch (e) {
      set(type, { failed: true, message: e.message });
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
      const { GSTIN: _gone, ...verified } = f.verified;
      return { ...f, verified, t_pan: '' };
    });
    setStatus((s) => (s.GSTIN ? { ...s, GSTIN: {} } : s));
  }, [gstinKey, setForm]);

  return {
    services,
    available,
    isVerified: (type) => isVerified(type, form),
    status: (type) => status[type] ?? {},
    verify: run,
    panLocked: available('GSTIN') && isVerified('GSTIN', form),
  };
}
