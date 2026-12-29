import { useState } from 'react';
import { BookOpen, RefreshCw } from 'lucide-react';
import type { Policy } from '../api';
import { formatTimestamp } from '../format';

interface PolicyRegistryProps {
  policies: Policy[];
  isLoading: boolean;
  error: string | null;
  highlightedPolicyId: string | null;
  recalledPolicyIds: string[];
  onRefresh: () => void;
}

type PolicyFilter = 'all' | 'hitl_compiled' | 'seeded';

export function PolicyRegistry({
  policies,
  isLoading,
  error,
  highlightedPolicyId,
  recalledPolicyIds,
  onRefresh,
}: PolicyRegistryProps) {
  const [filter, setFilter] = useState<PolicyFilter>('all');

  const compiledCount = policies.filter((p) => p.origin === 'hitl_compiled').length;
  const seededCount = policies.filter((p) => p.origin === 'seeded').length;
  const visiblePolicies =
    filter === 'all' ? policies : policies.filter((p) => p.origin === filter);

  return (
    <section className="g-panel overflow-hidden">
      <div className="g-panel-header flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-4 w-4 text-[#1A73E8]" />
          <h2 className="text-[13px] font-bold tracking-tight text-[#1F1F1F]">
            Policy Registry
          </h2>
          <span className="rounded-full border border-[#E8ECF2] bg-[#F6F8FC] px-2.5 py-0.5 text-[10px] font-semibold text-[#5F6368] tabular-nums">
            {policies.length} active
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E8ECF2] bg-[#F6F8FC] px-3.5 py-1 text-[11px] font-semibold text-[#444746] transition hover:border-[#D2E3FC] hover:bg-[#E8F0FE] hover:text-[#174EA6] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Underline Filter Tabs */}
      <div
        role="tablist"
        aria-label="Policy origin filter"
        className="no-scrollbar flex gap-5 overflow-x-auto border-b border-[#E8ECF2] bg-[#F6F8FC]/60 px-5"
      >
        {(
          [
            { id: 'all', label: `All (${policies.length})` },
            { id: 'hitl_compiled', label: `HITL Compiled (${compiledCount})` },
            { id: 'seeded', label: `Seeded (${seededCount})` },
          ] as const
        ).map((tab) => {
          const isSelected = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setFilter(tab.id)}
              className={`g-tab shrink-0 px-1 py-2.5 text-xs font-semibold focus:outline-none ${
                isSelected ? 'text-[#1A73E8]' : 'text-[#5F6368] hover:text-[#1A73E8]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="p-5">
        {error ? (
          <p className="rounded-lg border border-[#FAD2CF] bg-[#FCE8E6] px-3.5 py-2.5 text-xs text-[#D93025]">
            Unable to load policies from /api/policies: {error}
          </p>
        ) : isLoading && policies.length === 0 ? (
          <div className="space-y-2.5">
            {[0, 1].map((slot) => (
              <div
                key={slot}
                className="h-16 animate-pulse rounded-lg bg-[#F1F3F4]"
              />
            ))}
          </div>
        ) : visiblePolicies.length === 0 ? (
          <p className="rounded-lg border border-[#E8EAED] bg-[#F8F9FA] px-4 py-4 text-center text-xs text-[#5F6368]">
            {filter === 'hitl_compiled'
              ? 'No HITL-compiled policies yet. Click Deny & Enforce on an audit to compile one.'
              : 'No policies currently registered in this view.'}
          </p>
        ) : (
          <div className="divide-y divide-[#E8ECF2] rounded-xl border border-[#E8ECF2]">
            {visiblePolicies.map((policy) => {
              const isCompiled = policy.origin === 'hitl_compiled';
              const isNewestCompiled = isCompiled && policies[0]?.policy_id === policy.policy_id;
              const isRecalled = recalledPolicyIds.includes(policy.policy_id);
              const isNew = highlightedPolicyId === policy.policy_id;
              const showRecallRing = isRecalled || isNewestCompiled;
              return (
                <article
                  key={policy.policy_id}
                  className={`relative p-4 transition-all ${
                    isRecalled
                      ? 'bg-[#E6F4EA]/55 ring-2 ring-inset ring-[#34A853]/40'
                      : isNewestCompiled
                        ? 'bg-[#FEF7E0]/45 ring-2 ring-inset ring-[#FBBC05]/50'
                        : isNew
                          ? 'bg-[#E6F4EA]/55'
                          : 'bg-white hover:bg-[#F6F8FC]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#174EA6]">
                        {policy.policy_id}
                      </span>
                      <h3 className="text-[13px] font-bold text-[#1F1F1F]">
                        {policy.title}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${
                          isCompiled
                            ? 'border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]'
                            : 'border-[#E8ECF2] bg-[#F6F8FC] text-[#5F6368]'
                        } ${showRecallRing ? 'animate-pulse' : ''}`}
                      >
                        {showRecallRing && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isRecalled ? 'bg-[#1E8E3E]' : 'bg-[#F9AB00]'
                            }`}
                          />
                        )}
                        {isCompiled ? 'hitl_compiled' : 'seeded'}
                      </span>
                      {isRecalled && (
                        <span className="rounded-full border border-[#CEEAD6] bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#137333]">
                          Recalled
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[10px] text-[#5F6368] tabular-nums">
                      {formatTimestamp(policy.created_at)}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#444746]">
                    {policy.rule_summary}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-[#5F6368]">
                    <span>
                      gateway:{' '}
                      <span className="font-semibold text-[#444746]">
                        {policy.trigger_gateway}
                      </span>
                    </span>
                    <span>
                      action:{' '}
                      <span className="font-semibold text-[#444746]">
                        {policy.trigger_action}
                      </span>
                    </span>
                    <span>
                      signed_by:{' '}
                      <span className="font-semibold text-[#444746]">
                        {policy.signed_by}
                      </span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
