import { useEffect, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { getBridgeStatus, getConnection } from '../../services/sapService';
import { CHANGED_EVENT, getBridgeEmail } from '../../utils/bridge';

const POLL_MS = 10000;

/*
 * A warning for the sign-in page when SAP cannot be reached by the road the backend is set to (direct, relay or bridge).
 * In bridge mode it also warns when this browser has no SAP Bridge email, or when that email's machine is offline.
 * It renders nothing while SAP is reachable or the first check is still running, and clears itself once SAP comes back.
 * The reason comes from the backend and names what to fix (VPN, relay app, SAP Bridge). It never blocks sign-in.
 */
export default function SapStatusNotice() {
  const [problem, setProblem] = useState<string | null>(null);
  const [recheck, setRecheck] = useState(0);

  // Saving a new bridge email in the chip should update the warning at once, not at the next poll.
  useEffect(() => {
    const again = () => setRecheck((n) => n + 1);
    window.addEventListener(CHANGED_EVENT, again);
    return () => window.removeEventListener(CHANGED_EVENT, again);
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function check() {
      try {
        const status = await getConnection();
        let reason = status.reachable ? null : status.reason || 'SAP cannot be reached right now.';
        if (status.mode === 'bridge') {
          const email = getBridgeEmail();
          if (!email) {
            reason = 'Add your SAP Bridge email in the chip at the top, then connect SAP Bridge.';
          } else if (!(await getBridgeStatus(email)).connected) {
            reason = 'Your SAP Bridge is offline. Open SAP Bridge on your VPN laptop and sign in with the same email.';
          }
        }
        if (!stopped) setProblem(reason);
      } catch {
        if (!stopped) setProblem('The LMS server did not answer, so SAP cannot be checked. Make sure the backend is running.');
      }
      if (!stopped) timer = setTimeout(check, POLL_MS);
    }
    void check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [recheck]);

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
