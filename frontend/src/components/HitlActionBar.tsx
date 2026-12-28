import { useEffect, useState } from 'react';
import { Check, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { OverrideAction, OverrideResponse } from '../api';

interface HitlActionBarProps {
  auditRunId: string;
  hitlRequired: boolean;
  isSubmitting: boolean;
  lastOverride: OverrideResponse | null;
  error: string | null;
  onSubmit: (action: OverrideAction, rationale: string, signedBy: string) => void;
}

const DEFAULT_RATIONALE =
  'Hold Gateway-B payouts when linked merchants change banks <30d.';

export function HitlActionBar({
  auditRunId,
  hitlRequired,
  isSubmitting,
  lastOverride,
  error,
  onSubmit,
}: HitlActionBarProps) {
  const [rationale, setRationale] = useState(DEFAULT_RATIONALE);
  const [signedBy, setSignedBy] = useState('Risk Officer');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setLocalError(null);
  }, [auditRunId]);

  function handleAction(action: OverrideAction) {
    if (isSubmitting) return;
    const trimmed = rationale.trim();
    if (!trimmed) {
      setLocalError('Enter a 1-line rationale before signing the decision.');
      return;
    }
    setLocalError(null);
    onSubmit(action, trimmed, signedBy.trim() || 'Risk Officer');
  }

  return (
    <section
      className={`rounded-xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5 ${
        hitlRequired ? 'border-amber-300' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hitlRequired ? (
            <ShieldAlert className="h-4 w-4 text-amber-600" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-slate-500" />
          )}
          <h2 className="text-sm font-semibold text-slate-900">
            Human-in-the-Loop Risk Officer Decision
          </h2>
          {hitlRequired && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-amber-800">
              Review Required
            </span>
          )}
        </div>
        <span className="font-mono text-[10px] text-slate-400">
          Audit run {auditRunId}
        </span>
      </div>

      <p className="mt-1 text-xs text-slate-500">
        Choosing <span className="font-medium text-slate-700">Deny &amp; Enforce</span>{' '}
        compiles your rationale into a live policy embedded for future semantic recall.
      </p>

      <div className="mt-3 flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <input
          type="text"
          value={rationale}
          onChange={(e) => {
            setRationale(e.target.value);
            if (localError) setLocalError(null);
          }}
          disabled={isSubmitting}
          placeholder="1-line policy rationale (e.g., Hold Gateway-B payouts when linked merchants change banks <30d.)"
          aria-label="Override rationale"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
        />

        <input
          type="text"
          value={signedBy}
          onChange={(e) => setSignedBy(e.target.value)}
          disabled={isSubmitting}
          aria-label="Signed by"
          placeholder="Risk Officer"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-700 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-50 lg:w-36"
        />

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handleAction('DENY_AND_ENFORCE')}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Deny &amp; Enforce</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('APPROVE_OVERRIDE')}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Approve</span>
          </button>
        </div>
      </div>

      {(localError ?? error) && (
        <p className="mt-2.5 text-xs font-medium text-rose-700">{localError ?? error}</p>
      )}

      {lastOverride && lastOverride.audit_run_id === auditRunId && (
        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            lastOverride.override_action === 'DENY_AND_ENFORCE'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-slate-200 bg-slate-50 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              {lastOverride.compiled_policy ? (
                <>
                  Policy{' '}
                  <strong className="font-mono">
                    {lastOverride.compiled_policy.policy_id}
                  </strong>{' '}
                  compiled &amp; added to registry:{' '}
                  <span className="font-medium">
                    {lastOverride.compiled_policy.title}
                  </span>
                </>
              ) : (
                <>
                  Override logged (
                  <span className="font-mono">{lastOverride.override_action}</span>) signed
                  by {lastOverride.signed_by}.
                </>
              )}
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            {lastOverride.telemetry.latency_ms}ms · {lastOverride.telemetry.total_tokens}{' '}
            tok
          </span>
        </div>
      )}
    </section>
  );
}
