import { useCallback, useEffect, useRef, useState } from 'react';
import { getVerificationServices, verifyNumber } from '../../services/verificationService.js';
import { CHECKS, isVerified, keyOf, valueOf } from '../../utils/verificationKeys.js';

const AUTO = ['PAN']; // as in LAS only the PAN checks itself; the others have a Verify button
const WAIT_MS = 700;

/*
 * FS TPI verification inside the customer form, the way LAS does it: a GSTIN, Aadhaar or Udyam number is checked on its own once
 * it is complete (after a short pause), the bank account when the user presses Verify (it needs the IFSC and holder name too).
 * A verified GSTIN fills the PAN (locked) and the legal name. Editing a verified value takes its tick away. A check the server
 * has not set up is not offered, and does not block Continue. `setForm` / `setErrors` are the dialog's own state setters.
 */
export function useIdentityChecks({ form, setForm, setErrors, readOnly, states = [] }) {
  const [services, setServices] = useState([]);
  const [loaded, setLoaded] = useState(null); // null while asking; '' once the list is in; else why it could not be read
  const [status, setStatus] = useState({}); // type -> { busy, message, failed }
  const [locks, setLocks] = useState({}); // form fields a verified GSTIN filled: locked until the GSTIN changes
  const latest = useRef(form);
  latest.current = form;
  const lockedNow = useRef(locks);
  lockedNow.current = locks;

  useEffect(() => {
    if (readOnly) return undefined;
    let live = true;
    getVerificationServices()
      .then((list) => live && (setServices(list), setLoaded('')))
      .catch((e) => live && (setServices([]), setLoaded(e.message || 'The verification services could not be read.')));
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
      const lookup = type === 'BANK' && !started.b_ifsc.trim() && !started.b_holder.trim(); // an account asked for by its number alone
      const context =
        type === 'BANK' ? { pan: started.t_pan, ifsc: started.b_ifsc, accountHolderName: started.b_holder, ...(lookup && { lookup: '1' }) }
        : type === 'UDYAM' ? { pan: started.t_pan }
        : type === 'AADHAAR' && started.cu_dob ? { dateOfBirth: started.cu_dob }
        : undefined;
      const result = await verifyNumber(type, valueOf(type, started), context);
      if (keyOf(type, latest.current) !== key) return set(type, {}); // edited while the check ran: this answer is for an older value
      if (!result.verified) return set(type, { failed: true, message: result.message });
      if (type === 'GSTIN') {
        // The fields a verified GSTIN filled are locked with it (state only when it is one of the form's states).
        const fill = result.fill ?? {};
        const known = states.some((s) => s.desc.trim().toLowerCase() === (fill.state ?? '').trim().toLowerCase());
        setLocks({ ...(fill.address && { p_address1: true }), ...(fill.pincode && { p_postalCode: true }), ...(known && { p_stateCode: true }) });
      }
      set(type, { message: result.message, panVerified: result.panVerified, panMessage: result.panMessage });
      setForm((f) => {
        const next = { ...f };
        if (type === 'BANK' && result.fill) {
          Object.assign(next, { b_ifsc: result.fill.ifsc ?? f.b_ifsc, b_holder: result.fill.accountHolderName ?? f.b_holder, b_bank: result.fill.bankName ?? f.b_bank, b_branch: result.fill.branchName ?? f.b_branch });
        }
        next.verified = { ...f.verified, [type]: type === 'BANK' ? keyOf('BANK', next) : key };
        // A PAN the server has just checked together with the GSTIN needs no second call.
        if (type === 'GSTIN' && result.panVerified && result.fill?.pan) next.verified.PAN = keyOf('PAN', { ...next, t_pan: result.fill.pan });
        if (type === 'GSTIN') {
          if (result.fill?.pan) next.t_pan = result.fill.pan;
          if (result.fill?.name) next.clientName1 = result.fill.name;
          // The registered address, PIN and state of the GSTIN fill the customer's registered address (all still editable).
          if (result.fill?.address) next.p_address1 = result.fill.address;
          if (result.fill?.pincode) next.p_postalCode = result.fill.pincode;
          const state = states.find((s) => s.desc.trim().toLowerCase() === (result.fill?.state ?? '').trim().toLowerCase());
          if (state) next.p_stateCode = state.code;
        }
        return next;
      });
      if (type === 'GSTIN') {
        setErrors((e) => {
          const { t_pan: _pan, clientName1: _name, 'gst.0': _gst, p_address1: _a, p_postalCode: _p, p_stateCode: _s, ...rest } = e;
          return rest;
        });
      } else {
        const field = { PAN: 't_pan', AADHAAR: 'cu_aadhaar', UDYAM: 'cu_udyam', BANK: 'b_account' }[type];
        if (field) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== field)));
      }
    } catch (e) {
      set(type, { failed: true, message: e.message });
    }
  }, [setForm, setErrors, states]);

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
      // What the GSTIN filled goes with it (as in LAS), to be filled again by checking the new one.
      const cleared = Object.fromEntries(Object.keys(lockedNow.current).map((k) => [k, k === 'p_stateCode' ? '' : '']));
      return { ...f, verified, t_pan: '', ...cleared };
    });
    setStatus((s) => (s.GSTIN ? { ...s, GSTIN: {} } : s));
    setLocks((l) => (Object.keys(l).length ? {} : l));
  }, [gstinKey, setForm]);

  return {
    services,
    notice: loaded === null ? '' : loaded || (services.length ? '' : 'No FS TPI verification service is set up on the server.'),
    available,
    isVerified: (type) => isVerified(type, form),
    status: (type) => status[type] ?? {},
    verify: run,
    canVerify: (type) => Boolean(keyOf(type, form)),
    // A PAN is locked once verified, or while it is the one a verified GSTIN filled.
    panLocked: (available('PAN') && isVerified('PAN', form)) || (available('GSTIN') && isVerified('GSTIN', form)),
    locked: (name) => Boolean(locks[name]),
  };
}
