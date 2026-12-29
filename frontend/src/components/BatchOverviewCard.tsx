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
      <section className="rounded-xl border border-[#FAD2CF] bg-[#FCE8E6] p-5 shadow-xs">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D93025]" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#D93025]">Audit request failed</h2>
            <p className="mt-1 break-words text-xs text-[#3C4043]">{auditError}</p>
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
      <section className="g-panel overflow-hidden">
        <div className={`border-b px-5 py-4 ${verdictMeta.panelClass}`}>
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${verdictMeta.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${verdictMeta.dotClass}`} />
                  {verdictMeta.label}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    audit.memory_enabled
                      ? 'border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]'
                      : 'border-[#E0E2E7] bg-white text-[#5F6368]'
                  }`}
                >
                  {audit.memory_enabled ? 'MEMORY ON' : 'MEMORY OFF'}
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#5F6368]">
                  {audit.batch_id} · {audit.gateway_id}
                </span>
                <span className="font-mono text-[10px] text-[#80868B]">
                  Run {audit.audit_run_id}
                </span>
              </div>

              <p className="mt-2.5 max-w-4xl text-[14px] font-semibold leading-relaxed text-[#202124]">
                {audit.executive_summary}
              </p>

              {showFlip && baselineAudit && (
                <div className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-lg border border-[#DADCE0] bg-white px-3 py-1.5 text-xs">
                  <span className="font-bold text-[#1A73E8]">Live flip:</span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getVerdictMeta(baselineAudit.verdict).badgeClass}`}
                  >
                    OFF: {baselineAudit.verdict}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#5F6368]" />
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${verdictMeta.badgeClass}`}
                  >
                    ON: {audit.verdict}
                  </span>
                  <span className="font-mono text-[10px] text-[#5F6368] tabular-nums">
                    ({baselineAudit.split_decision.approved_count}/
                    {baselineAudit.split_decision.held_count} →{' '}
                    {audit.split_decision.approved_count}/{audit.split_decision.held_count})
                  </span>
                </div>
              )}
            </div>

            <div className="w-full shrink-0 rounded-xl border border-[#DADCE0] bg-white p-3.5 sm:w-48">
              <div className="flex items-baseline justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F6368]">
                  Risk Score
                </span>
                <span className="font-mono text-2xl font-extrabold text-[#202124] tabular-nums">
                  {audit.risk_score}
                  <span className="text-xs font-normal text-[#80868B]">/100</span>
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8EAED]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getRiskBarClass(audit.risk_score)}`}
                  style={{ width: `${Math.min(100, Math.max(0, audit.risk_score))}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-[#5F6368] tabular-nums">
                <span>{audit.recalled_evidence.length} signals</span>
                <span className={audit.hitl_required ? 'font-bold text-[#B06000]' : ''}>
                  {audit.hitl_required ? 'HITL required' : 'No hold'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-[#E8ECF2] bg-white sm:grid-cols-4 sm:divide-y-0">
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
            mono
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

  if (!scenario) {
    return null;
  }

  const totalInr = sumPayouts(scenario.payload.payouts);
  const { collisionCount, sharedIds } = countSharedAggregators(scenario.payload.payouts);

  return (
    <section className="g-panel overflow-hidden">
      <div className="g-panel-header-neutral flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[13px] font-bold tracking-tight text-[#1F1F1F]">
              Batch Preview: {scenario.payload.batch_id}
            </h2>
            <span className="rounded-full border border-[#D2E3FC] bg-[#E8F0FE] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#174EA6]">
              {scenario.payload.gateway_id}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#5F6368]">
            {scenario.payload.notes} · Initiated by {scenario.payload.initiated_by}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
          <span className="rounded-full border border-[#E8ECF2] bg-[#F6F8FC] px-3 py-1 font-medium text-[#444746]">
            {scenario.payload.payouts.length} merchants ·{' '}
            <span className="font-mono font-semibold">{formatInrCompact(totalInr)}</span>
          </span>
          {collisionCount >= 2 && (
            <span className="rounded-full border border-[#FEEFC3] bg-[#FEF7E0] px-3 py-1 font-semibold text-[#B06000]">
              {collisionCount} share{' '}
              <span className="font-mono">{sharedIds.join(', ')}</span>
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E8ECF2] bg-[#F6F8FC]/70 text-[10px] uppercase tracking-wider text-[#5F6368]">
              <th className="px-5 py-2 font-bold">Merchant</th>
              <th className="px-3 py-2 font-bold">Category</th>
              <th className="px-3 py-2 font-bold">Aggregator</th>
              <th className="px-3 py-2 text-right font-bold">Bank Age</th>
              <th className="px-3 py-2 text-center font-bold">KYC</th>
              <th className="px-5 py-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8ECF2]">
            {scenario.payload.payouts.map((item) => {
              const isShared = sharedIds.includes(item.aggregator_id);
              const recentBankChange = item.bank_changed_days_ago <= 30;
              return (
                <tr
                  key={item.merchant_id}
                  className="transition-colors duration-100 hover:bg-[#F6F8FC]"
                >
                  <td className="px-5 py-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-[#444746]">
                        {item.merchant_name}
                      </span>
                      <span className="font-mono text-[10px] text-[#5F6368]">
                        {item.merchant_id}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-[#5F6368]">{item.category}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                        isShared
                          ? 'border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]'
                          : 'border-[#E8ECF2] bg-[#F6F8FC] text-[#5F6368]'
                      }`}
                    >
                      {item.aggregator_id}
                    </span>
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono text-[11px] tabular-nums ${
                      recentBankChange ? 'font-bold text-[#B06000]' : 'text-[#5F6368]'
                    }`}
                  >
                    {item.bank_changed_days_ago}d
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                        item.kyc_verified
                          ? 'border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]'
                          : 'border-[#FAD2CF] bg-[#FCE8E6] text-[#C5221F]'
                      }`}
                    >
                      {item.kyc_verified ? 'OK' : 'FAIL'}
                    </span>
                  </td>
                  <td className="px-5 py-2 text-right font-mono text-xs font-semibold text-[#444746] tabular-nums">
                    {formatInrExact(item.amount_inr)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 border-t border-[#E8ECF2] bg-[#F6F8FC]/60 px-5 py-2.5 text-xs font-medium text-[#5F6368]">
        <Info className="h-3.5 w-3.5 shrink-0 text-[#1A73E8]" />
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
  mono?: boolean;
}

function StaticMetric({ label, value, sub, ok, warn, mono }: StaticMetricProps) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-[#5F6368]">
        {label}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5">
        {ok === true && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1E8E3E]" />}
        {ok === false && <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#D93025]" />}
        {warn === true && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B06000]" />}
        <span
          className={`text-sm font-bold text-[#202124] tabular-nums ${
            mono ? 'font-mono' : ''
          }`}
        >
          {value}
        </span>
      </div>
      <div className="mt-0.5 text-[11px] text-[#5F6368] tabular-nums">{sub}</div>
    </div>
  );
}
