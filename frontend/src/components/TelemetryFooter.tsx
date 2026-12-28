import type { AuditTelemetry, HealthResponse, OverrideTelemetry } from '../api';
import { formatLatency } from '../format';

interface TelemetryFooterProps {
  health: HealthResponse | null;
  auditTelemetry: AuditTelemetry | null;
  overrideTelemetry: OverrideTelemetry | null;
}

const DHRUV_LINKEDIN = 'https://www.linkedin.com/in/dhruvbhola/';
const YASH_LINKEDIN = 'https://www.linkedin.com/in/thakare/';

function LinkedInIcon() {
  return (
    <svg
      className="inline h-3 w-3 shrink-0 opacity-85"
      fill="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
    </svg>
  );
}

export function TelemetryFooter({
  health,
  auditTelemetry,
  overrideTelemetry,
}: TelemetryFooterProps) {
  return (
    <footer className="mt-8 border-t border-[#E0E2E7] bg-white text-xs text-[#5F6368]">
      {/* Telemetry row */}
      <div className="mx-auto max-w-7xl border-b border-[#E8EAED] px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="border-l-2 border-[#1A73E8] pl-2 font-sans font-bold uppercase tracking-wider text-[#1F1F1F]">
              Models
            </span>
            <span>
              fast: <strong className="text-[#174EA6]">{health?.fast_model ?? '—'}</strong>
            </span>
            <span className="text-[#DADCE0]">|</span>
            <span>
              escalation:{' '}
              <strong className="text-[#174EA6]">{health?.escalation_model ?? '—'}</strong>
            </span>
            <span className="text-[#DADCE0]">|</span>
            <span>
              embedding:{' '}
              <strong className="text-[#174EA6]">{health?.embedding_model ?? '—'}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span className="border-l-2 border-[#137333] pl-2 font-sans font-bold uppercase tracking-wider text-[#1F1F1F]">
              Last Audit
            </span>
            {auditTelemetry ? (
              <>
                <span>
                  latency:{' '}
                  <strong className="text-[#1F1F1F]">
                    {formatLatency(auditTelemetry.latency_ms)}
                  </strong>
                </span>
                <span className="text-[#DADCE0]">|</span>
                <span>
                  tokens:{' '}
                  <strong className="text-[#1F1F1F]">
                    {auditTelemetry.total_tokens.toLocaleString('en-IN')}
                  </strong>{' '}
                  <span className="text-[#80868B]">
                    ({auditTelemetry.prompt_tokens}p/{auditTelemetry.output_tokens}o)
                  </span>
                </span>
                <span className="text-[#DADCE0]">|</span>
                <span>
                  used:{' '}
                  <strong className="text-[#1F1F1F]">
                    {auditTelemetry.models_used.join(', ') || '—'}
                  </strong>
                </span>
              </>
            ) : (
              <span className="text-[#80868B]">No audit executed yet</span>
            )}

            {overrideTelemetry && (
              <>
                <span className="text-[#DADCE0]">|</span>
                <span>
                  override:{' '}
                  <strong className="text-[#1F1F1F]">
                    {formatLatency(overrideTelemetry.latency_ms)} ·{' '}
                    {overrideTelemetry.total_tokens.toLocaleString('en-IN')} tok
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Compliance notice */}
      <div className="border-b border-[#E8EAED] bg-white px-6 py-2.5 text-[11px] text-[#5F6368]">
        <p className="mx-auto max-w-7xl text-center font-medium">
          MIRA advises; it never moves money. Advisory prototype running on synthetic data
          — zero real funds or PII.
        </p>
      </div>

      {/* Calm institutional copyright & LinkedIn attribution bar */}
      <div className="bg-[#F1F3F4] px-6 py-3 text-[11px] text-[#5F6368]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <span>© Copyright 2026 Dhruv Bhola &amp; Yash Thakare. All Rights Reserved.</span>

          <span className="flex flex-wrap items-center gap-1.5">
            <span>Built by</span>
            <a
              href={DHRUV_LINKEDIN}
              target="_blank"
              rel="noopener noreferrer"
              title="Connect with Dhruv Bhola on LinkedIn"
              className="inline-flex items-center gap-1 font-semibold text-[#174EA6] underline decoration-[#AECBFA] underline-offset-4 transition hover:text-[#1A73E8] hover:decoration-[#1A73E8]"
            >
              Dhruv Bhola
              <LinkedInIcon />
            </a>
            <span className="text-[#80868B]">&amp;</span>
            <a
              href={YASH_LINKEDIN}
              target="_blank"
              rel="noopener noreferrer"
              title="Connect with Yash Thakare on LinkedIn"
              className="inline-flex items-center gap-1 font-semibold text-[#174EA6] underline decoration-[#AECBFA] underline-offset-4 transition hover:text-[#1A73E8] hover:decoration-[#1A73E8]"
            >
              Yash Thakare
              <LinkedInIcon />
            </a>
          </span>

          <span className="text-[#5F6368]">
            Works best on Chrome, Edge, Firefox, and Safari
          </span>
        </div>
      </div>
    </footer>
  );
}
