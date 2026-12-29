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
      className={`g-panel overflow-hidden ${hitlRequired ? 'border-[#FBBC05]' : ''}`}
    >
      <div className="g-panel-header-neutral flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {hitlRequired ? (
            <ShieldAlert className="h-4 w-4 text-[#B06000]" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-[#174EA6]" />
          )}
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#1F1F1F]">
            Human-in-the-Loop Risk Officer Decision
          </h2>
          {hitlRequired && (
            <span className="rounded-full border border-[#FEEFC3] bg-[#FEF7E0] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#B06000]">
              Review Required
            </span>
          )}
        </div>
        <span className="rounded-full border border-[#E0E2E7] bg-white px-2.5 py-0.5 text-[10px] text-[#5F6368]">
          Audit run <span className="font-mono">{auditRunId}</span>
        </span>
      </div>

      <div className="p-5">
        <p className="text-xs text-[#5F6368]">
          Choosing <span className="font-semibold text-[#D93025]">Deny &amp; Enforce</span>{' '}
          compiles your rationale into a live policy embedded for future semantic recall.
        </p>

        <div className="mt-3.5 flex flex-col gap-2.5 lg:flex-row lg:items-center">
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
            className="min-w-0 flex-1 rounded-lg border border-[#DADCE0] bg-[#F8F9FA] px-3.5 py-2 text-xs font-medium text-[#202124] placeholder:text-[#80868B] transition focus:border-[#1A73E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/15 disabled:bg-[#F1F3F4] disabled:text-[#5F6368]"
          />

          <input
            type="text"
            value={signedBy}
            onChange={(e) => setSignedBy(e.target.value)}
            disabled={isSubmitting}
            aria-label="Signed by"
            placeholder="Risk Officer"
            className="w-full rounded-lg border border-[#DADCE0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#3C4043] transition focus:border-[#1A73E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/15 disabled:bg-[#F1F3F4] lg:w-40"
          />

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => handleAction('DENY_AND_ENFORCE')}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#C5221F] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#A50E0E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Deny &amp; Enforce</span>
            </button>

            <button
              type="button"
              onClick={() => handleAction('APPROVE_OVERRIDE')}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#CEEAD6] bg-[#E6F4EA] px-4 py-2 text-xs font-semibold text-[#137333] transition hover:bg-[#CEEAD6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Approve</span>
            </button>
          </div>
        </div>

        {(localError ?? error) && (
          <p className="mt-2.5 text-xs font-semibold text-[#D93025]">
            {localError ?? error}
          </p>
        )}

        {lastOverride && lastOverride.audit_run_id === auditRunId && (
          <div
            className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              lastOverride.override_action === 'DENY_AND_ENFORCE'
                ? 'border-[#CEEAD6] bg-[#E6F4EA] text-[#1E8E3E]'
                : 'border-[#E8EAED] bg-[#F8F9FA] text-[#3C4043]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-[#1E8E3E]" />
              <span>
                {lastOverride.compiled_policy ? (
                  <>
                    Policy{' '}
                    <strong className="font-mono">
                      {lastOverride.compiled_policy.policy_id}
                    </strong>{' '}
                    compiled &amp; added to registry:{' '}
                    <span className="font-semibold">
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
            <span className="font-mono text-[10px] text-[#5F6368] tabular-nums">
              {lastOverride.telemetry.latency_ms}ms ·{' '}
              {lastOverride.telemetry.total_tokens.toLocaleString('en-IN')} tok
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
