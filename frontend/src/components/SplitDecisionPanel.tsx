import { CheckCircle2, PauseCircle } from 'lucide-react';
import type { SplitDecision, SplitMerchantDecision } from '../api';
import { formatInrCompact, formatInrExact, formatPercent } from '../format';

interface SplitDecisionPanelProps {
  split: SplitDecision;
  onHighlightEvidence: (evidenceId: string) => void;
}

export function SplitDecisionPanel({
  split,
  onHighlightEvidence,
}: SplitDecisionPanelProps) {
  const totalInr = split.approved_total_inr + split.held_total_inr;
  const approvedRatio = totalInr > 0 ? (split.approved_total_inr / totalInr) * 100 : 0;
  const heldRatio = totalInr > 0 ? (split.held_total_inr / totalInr) * 100 : 0;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Split Settlement Decision
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Clean payouts recommended via{' '}
            <span className="font-mono font-medium text-slate-700">
              {split.recommended_clean_gateway}
            </span>
            ; linked payouts isolated for officer review
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <strong>{split.approved_count}</strong> Approved (
            {formatInrCompact(split.approved_total_inr)},{' '}
            {formatPercent(split.approved_total_inr, totalInr)})
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-700">
            <span className="h-2 w-2 rounded-full bg-rose-600" />
            <strong>{split.held_count}</strong> Held (
            {formatInrCompact(split.held_total_inr)},{' '}
            {formatPercent(split.held_total_inr, totalInr)})
          </span>
        </div>
      </div>

      {/* Stacked proportional bar */}
      <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        {approvedRatio > 0 && (
          <div
            className="h-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${approvedRatio}%` }}
            title={`Approved: ${formatInrExact(split.approved_total_inr)}`}
          />
        )}
        {heldRatio > 0 && (
          <div
            className="h-full bg-rose-600 transition-all duration-500"
            style={{ width: `${heldRatio}%` }}
            title={`Held: ${formatInrExact(split.held_total_inr)}`}
          />
        )}
      </div>

      {/* Side-by-side merchant lists */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MerchantGroup
          title="Approved to Settle"
          count={split.approved_count}
          totalInr={split.approved_total_inr}
          share={formatPercent(split.approved_total_inr, totalInr)}
          merchants={split.approved_merchants}
          variant="approved"
          gatewayLabel={split.recommended_clean_gateway}
          emptyMessage="No merchants approved for immediate release in this batch."
          onHighlightEvidence={onHighlightEvidence}
        />
        <MerchantGroup
          title="Held for Review"
          count={split.held_count}
          totalInr={split.held_total_inr}
          share={formatPercent(split.held_total_inr, totalInr)}
          merchants={split.held_merchants}
          variant="held"
          emptyMessage="Zero merchants held — all payouts cleared this evaluation."
          onHighlightEvidence={onHighlightEvidence}
        />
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
      className={`flex flex-col overflow-hidden rounded-lg border ${
        isApproved ? 'border-emerald-200/80' : 'border-rose-200/80'
      }`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5 ${
          isApproved
            ? 'border-emerald-200/80 bg-emerald-50/50'
            : 'border-rose-200/80 bg-rose-50/50'
        }`}
      >
        <div className="flex items-center gap-1.5">
          {isApproved ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : (
            <PauseCircle className="h-4 w-4 text-rose-600" />
          )}
          <h3
            className={`text-xs font-semibold ${
              isApproved ? 'text-emerald-900' : 'text-rose-900'
            }`}
          >
            {title}
          </h3>
          {gatewayLabel && (
            <span className="rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
              via {gatewayLabel}
            </span>
          )}
        </div>
        <span
          className={`font-mono text-[11px] font-semibold tabular-nums ${
            isApproved ? 'text-emerald-800' : 'text-rose-800'
          }`}
        >
          {count} · {formatInrCompact(totalInr)} ({share})
        </span>
      </div>

      {merchants.length === 0 ? (
        <div className="px-3.5 py-5 text-center text-xs text-slate-500">
          {emptyMessage}
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {merchants.map((merchant) => (
            <div key={merchant.merchant_id} className="px-3.5 py-2.5 hover:bg-slate-50/60">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900">
                      {merchant.merchant_name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {merchant.merchant_id}
                    </span>
                    <span className="rounded border border-slate-200 bg-slate-50 px-1 py-0.2 font-mono text-[10px] text-slate-600">
                      {merchant.aggregator_id}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600">
                    {merchant.reason}
                  </p>
                  {merchant.cited_evidence_ids.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {merchant.cited_evidence_ids.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onHighlightEvidence(id)}
                          className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.2 font-mono text-[10px] font-medium text-rose-700 transition hover:bg-rose-100"
                        >
                          {id}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <span className="shrink-0 font-mono text-xs font-semibold text-slate-900 tabular-nums">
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
