import { BookOpen, RefreshCw } from 'lucide-react';
import type { Policy } from '../api';
import { formatTimestamp } from '../format';

interface PolicyRegistryProps {
  policies: Policy[];
  isLoading: boolean;
  error: string | null;
  highlightedPolicyId: string | null;
  onRefresh: () => void;
}

export function PolicyRegistry({
  policies,
  isLoading,
  error,
  highlightedPolicyId,
  onRefresh,
}: PolicyRegistryProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-slate-600" />
          <h2 className="text-sm font-semibold text-slate-900">Policy Registry</h2>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
            {policies.length} active
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          Unable to load policies from /api/policies: {error}
        </p>
      ) : isLoading && policies.length === 0 ? (
        <div className="mt-3 space-y-2">
          {[0, 1].map((slot) => (
            <div
              key={slot}
              className="h-16 animate-pulse rounded-lg border border-slate-200 bg-slate-50"
            />
          ))}
        </div>
      ) : policies.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">No policies currently registered.</p>
      ) : (
        <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {policies.map((policy) => {
            const isCompiled = policy.origin === 'hitl_compiled';
            const isNew = highlightedPolicyId === policy.policy_id;
            return (
              <article
                key={policy.policy_id}
                className={`p-3.5 transition ${isNew ? 'bg-emerald-50/50' : 'bg-white'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {policy.policy_id}
                    </span>
                    <h3 className="text-xs font-semibold text-slate-900">
                      {policy.title}
                    </h3>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                        isCompiled
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {isCompiled ? 'hitl_compiled' : 'seeded'}
                    </span>
                  </div>

                  <span className="font-mono text-[10px] text-slate-400">
                    {formatTimestamp(policy.created_at)}
                  </span>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {policy.rule_summary}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-slate-500">
                  <span>
                    gateway:{' '}
                    <span className="text-slate-700">{policy.trigger_gateway}</span>
                  </span>
                  <span>
                    action:{' '}
                    <span className="text-slate-700">{policy.trigger_action}</span>
                  </span>
                  <span>
                    signed_by:{' '}
                    <span className="text-slate-700">{policy.signed_by}</span>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
