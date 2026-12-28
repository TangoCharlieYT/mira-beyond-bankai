import type { AuditTelemetry, HealthResponse, OverrideTelemetry } from '../api';
import { formatLatency } from '../format';

interface TelemetryFooterProps {
  health: HealthResponse | null;
  auditTelemetry: AuditTelemetry | null;
  overrideTelemetry: OverrideTelemetry | null;
}

export function TelemetryFooter({
  health,
  auditTelemetry,
  overrideTelemetry,
}: TelemetryFooterProps) {
  return (
    <footer className="mt-8 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl space-y-2.5 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 font-mono text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold uppercase tracking-wider text-slate-400">
              Models
            </span>
            <span>
              fast: <strong className="text-slate-800">{health?.fast_model ?? '—'}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              escalation:{' '}
              <strong className="text-slate-800">{health?.escalation_model ?? '—'}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              embedding:{' '}
              <strong className="text-slate-800">{health?.embedding_model ?? '—'}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span className="font-semibold uppercase tracking-wider text-slate-400">
              Last Audit
            </span>
            {auditTelemetry ? (
              <>
                <span>
                  latency:{' '}
                  <strong className="text-slate-800">
                    {formatLatency(auditTelemetry.latency_ms)}
                  </strong>
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  tokens:{' '}
                  <strong className="text-slate-800">
                    {auditTelemetry.total_tokens.toLocaleString('en-IN')}
                  </strong>{' '}
                  <span className="text-slate-400">
                    ({auditTelemetry.prompt_tokens}p/{auditTelemetry.output_tokens}o)
                  </span>
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  used:{' '}
                  <strong className="text-slate-800">
                    {auditTelemetry.models_used.join(', ') || '—'}
                  </strong>
                </span>
              </>
            ) : (
              <span className="text-slate-400">No audit executed yet</span>
            )}

            {overrideTelemetry && (
              <>
                <span className="text-slate-300">|</span>
                <span>
                  override:{' '}
                  <strong className="text-slate-800">
                    {formatLatency(overrideTelemetry.latency_ms)} ·{' '}
                    {overrideTelemetry.total_tokens} tok
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        <p className="border-t border-slate-100 pt-2.5 text-center text-[11px] text-slate-500">
          MIRA advises; it never moves money. Advisory prototype running on synthetic data
          — zero real funds or PII.
        </p>
      </div>
    </footer>
  );
}
