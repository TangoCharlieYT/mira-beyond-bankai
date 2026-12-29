import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, PauseCircle } from 'lucide-react';
import type { SplitDecision, SplitMerchantDecision } from '../api';
import { formatInrCompact, formatInrExact, formatPercent } from '../format';

interface SplitDecisionPanelProps {
  split: SplitDecision;
  baselineSplit?: SplitDecision | null;
  memoryEnabled?: boolean;
  onHighlightEvidence: (evidenceId: string) => void;
}

function useCountUp(target: number, durationMs = 600): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        setValue(target);
      }
    };

    setValue(0);
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [target, durationMs]);

  return value;
}

export function SplitDecisionPanel({
  split,
  baselineSplit = null,
  memoryEnabled = false,
  onHighlightEvidence,
}: SplitDecisionPanelProps) {
  const totalInr = split.approved_total_inr + split.held_total_inr;
  const approvedRatio = totalInr > 0 ? (split.approved_total_inr / totalInr) * 100 : 0;
  const heldRatio = totalInr > 0 ? (split.held_total_inr / totalInr) * 100 : 0;

  const animatedApprovedInr = useCountUp(split.approved_total_inr, 600);
  const animatedHeldInr = useCountUp(split.held_total_inr, 600);

  const [barWidths, setBarWidths] = useState({ approved: 0, held: 0 });

  useEffect(() => {
    setBarWidths({ approved: 0, held: 0 });
    const frameId = window.requestAnimationFrame(() => {
      setBarWidths({ approved: approvedRatio, held: heldRatio });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [approvedRatio, heldRatio, split.approved_count, split.held_count]);

  const showDeltaStrip = baselineSplit !== null && memoryEnabled;
  const deltaOnClass =
    split.held_count === 0
      ? 'border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]'
      : split.approved_count === 0
        ? 'border-[#FAD2CF] bg-[#FCE8E6] text-[#C5221F]'
        : 'border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]';

  return (
    <section className="g-panel overflow-hidden">
      <div className="g-panel-header-neutral flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#1F1F1F]">
            Split Settlement Decision
          </h2>
          <p className="mt-0.5 text-[11px] text-[#5F6368]">
            {split.recommended_clean_gateway ? (
              <>
                Clean payouts recommended via{' '}
                <span className="font-mono font-bold text-[#174EA6]">
                  {split.recommended_clean_gateway}
                </span>
                ; linked payouts isolated for officer review
              </>
            ) : (
              'No clean gateway route recommended; payouts held for Risk Officer review'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CEEAD6] bg-[#E6F4EA] px-3 py-0.5 font-semibold text-[#137333]">
            <span className="h-2 w-2 rounded-full bg-[#137333]" />
            <strong>{split.approved_count}</strong> Approved (
            <span className="font-mono">{formatInrCompact(animatedApprovedInr)}</span>,{' '}
            <span className="font-mono">
              {formatPercent(split.approved_total_inr, totalInr)}
            </span>
            )
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FAD2CF] bg-[#FCE8E6] px-3 py-0.5 font-semibold text-[#C5221F]">
            <span className="h-2 w-2 rounded-full bg-[#C5221F]" />
            <strong>{split.held_count}</strong> Held (
            <span className="font-mono">{formatInrCompact(animatedHeldInr)}</span>,{' '}
            <span className="font-mono">
              {formatPercent(split.held_total_inr, totalInr)}
            </span>
            )
          </span>
        </div>
      </div>

      <div className="p-5">
        {showDeltaStrip && baselineSplit && (
          <div className="held-row-enter mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8ECF2] bg-[#F6F8FC] px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span className="inline-flex items-center rounded-full border border-[#CEEAD6] bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]">
                Memory OFF: {baselineSplit.approved_count} Approved ·{' '}
                {baselineSplit.held_count} Held
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5F6368]" />
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${deltaOnClass}`}
              >
                Memory ON: {split.approved_count} Approved · {split.held_count} Held
                {split.held_total_inr > 0 ? (
                  <>
                    {' '}
                    (
                    <span className="font-mono">
                      {formatInrCompact(split.held_total_inr)}
                    </span>{' '}
                    protected)
                  </>
                ) : null}
              </span>
            </div>
          </div>
        )}

        {/* Stacked proportional bar */}
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E8EAED]">
          {approvedRatio > 0 && (
            <div
              className="h-full bg-[#34A853] transition-all duration-700 ease-out"
              style={{ width: `${barWidths.approved}%` }}
              title={`Approved: ${formatInrExact(split.approved_total_inr)}`}
            />
          )}
          {heldRatio > 0 && (
            <div
              className="h-full bg-[#EA4335] transition-all duration-700 ease-out"
              style={{ width: `${barWidths.held}%` }}
              title={`Held: ${formatInrExact(split.held_total_inr)}`}
            />
          )}
        </div>

        {/* Side-by-side merchant lists */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MerchantGroup
            title="Approved to Settle"
            count={split.approved_count}
            totalInr={animatedApprovedInr}
            share={formatPercent(split.approved_total_inr, totalInr)}
            merchants={split.approved_merchants}
            variant="approved"
            gatewayLabel={split.recommended_clean_gateway ?? undefined}
            emptyMessage="No merchants approved for immediate release in this batch."
            onHighlightEvidence={onHighlightEvidence}
          />
          <MerchantGroup
            title="Held for Review"
            count={split.held_count}
            totalInr={animatedHeldInr}
            share={formatPercent(split.held_total_inr, totalInr)}
            merchants={split.held_merchants}
            variant="held"
            emptyMessage="Zero merchants held — all payouts cleared this evaluation."
            onHighlightEvidence={onHighlightEvidence}
          />
        </div>
      </div>
    </section>
  );
}

interface MerchantGroupProps {
  title: string;
  count: number;
  totalInr: number;
  share: string;
  merchants: SplitMerchantDecision[];
  variant: 'approved' | 'held';
  gatewayLabel?: string;
  emptyMessage: string;
  onHighlightEvidence: (evidenceId: string) => void;
}

function MerchantGroup({
  title,
  count,
  totalInr,
  share,
  merchants,
  variant,
  gatewayLabel,
  emptyMessage,
  onHighlightEvidence,
}: MerchantGroupProps) {
  const isApproved = variant === 'approved';

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border ${
        isApproved ? 'border-[#CEEAD6]' : 'border-[#FAD2CF]'
      }`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 ${
          isApproved
            ? 'border-[#CEEAD6] bg-[#E6F4EA]'
            : 'border-[#FAD2CF] bg-[#FCE8E6]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {isApproved ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#137333]" />
          ) : (
            <PauseCircle className="h-4 w-4 shrink-0 text-[#C5221F]" />
          )}
          <h3
            className={`text-xs font-bold ${
              isApproved ? 'text-[#137333]' : 'text-[#C5221F]'
            }`}
          >
            {title}
          </h3>
          {gatewayLabel && (
            <span className="rounded-full border border-[#CEEAD6] bg-white px-2 py-0.5 text-[10px] font-bold text-[#137333]">
              via <span className="font-mono">{gatewayLabel}</span>
            </span>
          )}
        </div>
        <span
          className={`font-mono text-[11px] font-bold tabular-nums ${
            isApproved ? 'text-[#137333]' : 'text-[#C5221F]'
          }`}
        >
          {count} · {formatInrCompact(totalInr)} ({share})
        </span>
      </div>

      {merchants.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-[#5F6368]">
          {emptyMessage}
        </div>
      ) : (
        <div className="divide-y divide-[#E8EAED] bg-white">
          {merchants.map((merchant, idx) => (
            <div
              key={`${merchant.merchant_id}-${count}`}
              className={`px-4 py-2.5 transition-colors hover:bg-[#F8F9FA] ${
                isApproved ? '' : 'held-row-enter'
              }`}
              style={isApproved ? undefined : { animationDelay: `${Math.min(idx * 65, 390)}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#202124]">
                      {merchant.merchant_name}
                    </span>
                    <span className="font-mono text-[10px] text-[#80868B]">
                      {merchant.merchant_id}
                    </span>
                    <span className="rounded border border-[#E8EAED] bg-[#F8F9FA] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#5F6368]">
                      {merchant.aggregator_id}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#5F6368]">
                    {merchant.reason}
                  </p>
                  {merchant.cited_evidence_ids.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {merchant.cited_evidence_ids.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onHighlightEvidence(id)}
                          className="rounded border border-[#FAD2CF] bg-[#FCE8E6] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D93025] transition hover:bg-[#FAD2CF]/70"
                        >
                          {id}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <span className="shrink-0 font-mono text-xs font-semibold text-[#202124] tabular-nums">
                  {formatInrExact(merchant.amount_inr)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
