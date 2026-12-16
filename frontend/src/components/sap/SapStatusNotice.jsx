import { useEffect, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { getConnection } from '../../services/sapService.js';

const POLL_MS = 15000;

/*
 * A warning for the sign-in page when SAP cannot be reached by the road the backend is set to (direct, relay or bridge).
 * It renders nothing while SAP is reachable or the first check is still running, and clears itself once SAP comes back.
 * The reason comes from the backend and names what to fix (VPN, relay app, SAP Bridge). It never blocks sign-in.
 */
export default function SapStatusNotice() {
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    let stopped = false;
    let timer;
    async function check() {
      try {
        const status = await getConnection();
        if (!stopped) setProblem(status.reachable ? null : status.reason || 'SAP cannot be reached right now.');
      } catch {
        if (!stopped) setProblem('The LMS server did not answer, so SAP cannot be checked. Make sure the backend is running.');
      }
      if (!stopped) timer = setTimeout(check, POLL_MS);
    }
    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  if (!problem) return null;

  return (
    <div
      role="alert"
      className="flex w-full max-w-sm items-start gap-2 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-ink"
    >
      <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
      <div>
        <p className="font-semibold">SAP is not accessible</p>
        <p className="text-ink-secondary">{problem}</p>
      </div>
    </div>
  );
}
