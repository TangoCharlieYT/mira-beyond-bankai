import { AlertTriangle, ArrowRight, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { AuditResponse, Scenario } from '../api';
import {
  countSharedAggregators,
  formatInrCompact,
  formatInrExact,
  getRiskBarClass,
  getVerdictMeta,
  sumPayouts,
} from '../format';

interface BatchOverviewCardProps {
  scenario: Scenario | null;
  audit: AuditResponse | null;
  baselineAudit: AuditResponse | null;
  isAuditing: boolean;
  auditError: string | null;
}

export function BatchOverviewCard({
  scenario,
  audit,
  baselineAudit,
  isAuditing,
  auditError,
}: BatchOverviewCardProps) {
  if (auditError) {
    return (
      <section className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <h2 className="text-sm font-semibold text-rose-900">Audit request failed</h2>
            <p className="mt-0.5 text-xs text-rose-700">{auditError}</p>
          </div>
        </div>
      </section>
    );
  }

  if (audit) {
    const verdictMeta = getVerdictMeta(audit.verdict);
    const { static_checks: checks } = audit;
    const showFlip = baselineAudit !== null && audit.memory_enabled;

    return (
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className={`border-b px-4 py-4 sm:px-5 ${verdictMeta.panelClass}`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${verdictMeta.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${verdictMeta.dotClass}`} />
                  {verdictMeta.label}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                  {audit.memory_enabled ? 'MEMORY ON' : 'MEMORY OFF'}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {audit.batch_id} · {audit.gateway_id}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Run {audit.audit_run_id}
                </span>
              </div>
              <p className="mt-2.5 text-sm font-medium leading-relaxed text-slate-900">
                {audit.executive_summary}
              </p>

              {showFlip && baselineAudit && (
                <div className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs">
                  <span className="font-medium text-slate-500">Live flip:</span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getVerdictMeta(baselineAudit.verdict).badgeClass}`}
                  >
                    OFF: {baselineAudit.verdict}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${verdictMeta.badgeClass}`}
                  >
                    ON: {audit.verdict}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    ({baselineAudit.split_decision.approved_count}/
                    {baselineAudit.split_decision.held_count} →{' '}
                    {audit.split_decision.approved_count}/{audit.split_decision.held_count})
                  </span>
                </div>
              )}
            </div>

            <div className="w-full shrink-0 rounded-lg border border-slate-200 bg-white p-3 sm:w-44">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Risk Score
                </span>
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {audit.risk_score}
                  <span className="text-xs font-normal text-slate-400">/100</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getRiskBarClass(audit.risk_score)}`}
                  style={{ width: `${Math.min(100, Math.max(0, audit.risk_score))}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-slate-500">
                <span>{audit.recalled_evidence.length} signals</span>
                <span>{audit.hitl_required ? 'HITL required' : 'No hold'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4 sm:divide-y-0">
          <StaticMetric
            label="KYC Verified"
            value={checks.all_kyc_verified ? 'All Passed' : 'Flagged'}
            ok={checks.all_kyc_verified}
            sub="Static check"
          />
          <StaticMetric
            label="Batch Cap Check"
            value={checks.all_under_cap ? 'All Under Cap' : 'Exceeded'}
            ok={checks.all_under_cap}
            sub={`Limit ${formatInrCompact(checks.cap_limit_inr)}`}
          />
          <StaticMetric
            label="Total Batch Value"
            value={formatInrCompact(checks.total_batch_inr)}
            sub={formatInrExact(checks.total_batch_inr)}
          />
          <StaticMetric
            label="Shared Aggregator"
            value={
              checks.shared_aggregator_collisions > 0
                ? `${checks.shared_aggregator_collisions} collisions`
                : 'None'
            }
            warn={checks.shared_aggregator_collisions >= 2}
            sub={
              checks.shared_aggregator_collisions >= 2
                ? 'Escalation trigger'
                : 'Independent routing'
            }
          />
        </div>
      </section>
    );
  }

  // Pre-run batch preview sourced directly from GET /api/scenarios payload.
  if (!scenario) {
    return null;
  }

  const totalInr = sumPayouts(scenario.payload.payouts);
  const { collisionCount, sharedIds } = countSharedAggregators(scenario.payload.payouts);

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Batch Preview: {scenario.payload.batch_id}
            </h2>
            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
              {scenario.payload.gateway_id}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {scenario.payload.notes} · Initiated by {scenario.payload.initiated_by}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700">
            {scenario.payload.payouts.length} merchants · {formatInrCompact(totalInr)}
          </span>
          {collisionCount >= 2 && (
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-800">
              {collisionCount} share {sharedIds.join(', ')}
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-2.5 font-semibold sm:px-5">Merchant</th>
              <th className="px-3 py-2.5 font-semibold">Category</th>
              <th className="px-3 py-2.5 font-semibold">Aggregator</th>
              <th className="px-3 py-2.5 font-semibold text-right">Bank Age</th>
              <th className="px-3 py-2.5 font-semibold text-center">KYC</th>
              <th className="px-4 py-2.5 font-semibold text-right sm:px-5">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {scenario.payload.payouts.map((item) => {
              const isShared = sharedIds.includes(item.aggregator_id);
              const recentBankChange = item.bank_changed_days_ago <= 30;
              return (
                <tr key={item.merchant_id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2.5 sm:px-5">
                    <div className="font-medium text-slate-900">{item.merchant_name}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {item.merchant_id}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{item.category}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                        isShared
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {item.aggregator_id}
                    </span>
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono text-[11px] tabular-nums ${
                      recentBankChange ? 'font-semibold text-amber-700' : 'text-slate-600'
                    }`}
                  >
                    {item.bank_changed_days_ago}d
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                        item.kyc_verified
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {item.kyc_verified ? 'OK' : 'FAIL'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs font-medium text-slate-900 tabular-nums sm:px-5">
                    {formatInrExact(item.amount_inr)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-500 sm:px-5">
        <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>
          {isAuditing
            ? 'Running pre-execution audit against MIRA backend…'
            : 'Click Run Audit to execute the pre-execution risk check with the selected Memory mode.'}
        </span>
      </div>
    </section>
  );
}

interface StaticMetricProps {
  label: string;
  value: string;
  sub: string;
  ok?: boolean;
  warn?: boolean;
}

function StaticMetric({ label, value, sub, ok, warn }: StaticMetricProps) {
  return (
    <div className="px-4 py-3 sm:px-5">
      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-1 flex items-center gap-1.5">
        {ok === true && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
        {ok === false && <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-600" />}
        {warn === true && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
          {value}
        </span>
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
