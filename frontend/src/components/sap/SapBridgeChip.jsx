import { useEffect, useRef, useState } from 'react';
import { Cable } from 'lucide-react';
import { Button, Input } from '../ui';
import { getBridgeStatus } from '../../services/sapService.js';
import { getBridgeEmail, setBridgeEmail } from '../../utils/bridge.js';

const POLL_MS = 10000;

/*
 * The SAP Bridge chip: shown only when the backend runs in SAP bridge mode (SAP_CONNECTION_MODE=bridge in .env).
 * It holds the email this browser uses for SAP Bridge and shows whether the machine signed in with it is connected.
 * Click it to enter or change the email. In direct and relay mode it renders nothing.
 */
export default function SapBridgeChip() {
  const [email, setEmail] = useState(getBridgeEmail);
  const [draft, setDraft] = useState(getBridgeEmail);
  const [mode, setMode] = useState(null); // unknown until the backend answers
  const [connected, setConnected] = useState(null);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Ask the backend for the mode and, in bridge mode, keep asking whether this email's machine is connected.
  useEffect(() => {
    let stopped = false;
    let timer;
    async function check() {
      let again = false;
      try {
        const status = await getBridgeStatus(email);
        if (stopped) return;
        setMode(status.mode);
        setConnected(status.connected);
        again = status.mode === 'bridge';
      } catch {
        if (stopped) return;
        setConnected(null);
        again = mode === 'bridge' || mode === null;
      }
      if (again && !stopped) timer = setTimeout(check, POLL_MS);
    }
    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
    // `mode` only decides whether to retry after a failed call; it must not restart the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (mode !== 'bridge') return null;

  function save(event) {
    event.preventDefault();
    const next = draft.trim().toLowerCase();
    setBridgeEmail(next);
    setEmail(next);
    setConnected(null);
    setOpen(false);
  }

  const needsEmail = !email;
  const state = needsEmail ? 'add' : connected ? 'on' : 'off';
  const dot = { add: 'bg-error', on: 'bg-success', off: 'bg-warning' }[state];
  const label = { add: 'SAP Bridge: add email', on: 'SAP Bridge connected', off: 'SAP Bridge offline' }[state];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={label}
        className={[
          'flex h-8 items-center gap-2 rounded-full border bg-surface px-3 text-sm font-medium text-ink shadow-card',
          'hover:text-primary',
          needsEmail ? 'border-error' : 'border-line',
        ].join(' ')}
      >
        <i className={['size-2 rounded-full', dot].join(' ')} aria-hidden="true" />
        <Cable size={14} aria-hidden="true" />
        <span className="hidden sm:inline">{label}</span>
      </button>

      {open && (
        <form
          onSubmit={save}
          role="dialog"
          aria-label="SAP Bridge email"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 rounded-md border border-line bg-surface p-3 shadow-dialog"
        >
          <Input
            id="bridge-email"
            label="SAP Bridge email"
            type="email"
            placeholder="you@company.com"
            autoComplete="email"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <p className="mt-2 text-xs text-ink-secondary">
            Sign in to the SAP Bridge app on your VPN laptop with this email. SAP calls for you are made from that machine.
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit">
              Save
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
