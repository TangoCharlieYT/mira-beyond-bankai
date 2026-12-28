import { Activity, Scale, ShieldAlert, Sparkles } from 'lucide-react';
import type { AuditResponse, PersonaOpinion } from '../api';
import { getSeverityClass } from '../format';

interface EvidenceAndPersonaPanelProps {
  audit: AuditResponse;
  highlightedEvidenceId: string | null;
  onHighlightEvidence: (evidenceId: string) => void;
}

export function EvidenceAndPersonaPanel({
  audit,
  highlightedEvidenceId,
  onHighlightEvidence,
}: EvidenceAndPersonaPanelProps) {
  // Mandatory Memory OFF state when persona_audit is null
  if (audit.persona_audit === null) {
    return (
      <section className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Single stateless check executed — Memory OFF
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                No historical incident recall or dual-persona arbiter debate ran for this
                audit. Switch to <span className="font-medium text-slate-700">Memory ON</span>{' '}
                and click <span className="font-medium text-slate-700">Run Audit</span> to
                compare.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[10px] font-medium text-slate-500">
            0 evidence recalled
          </span>
        </div>
      </section>
    );
  }

  const { persona_audit: persona, recalled_evidence: evidence } = audit;

  return (
    <div className="space-y-4">
      {/* Recalled Memory Timeline */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Recalled Memory Evidence
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Time-separated incidents and policies retrieved via SQL pre-filter + semantic
              embeddings
            </p>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600">
            {evidence.length} matched
          </span>
        </div>

        {evidence.length === 0 ? (
          <p className="mt-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-3 text-xs text-slate-500">
            No historical incidents or compiled policies matched this batch.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {evidence.map((item) => {
              const isHighlighted = highlightedEvidenceId === item.evidence_id;
              return (
                <article
                  key={item.evidence_id}
                  id={`evidence-${item.evidence_id}`}
                  className={`flex flex-col rounded-lg border p-3.5 transition ${
                    isHighlighted
                      ? 'evidence-pulse border-rose-400 bg-rose-50/40 ring-1 ring-rose-300'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-slate-900">
                        {item.evidence_id}
                      </span>
                      <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-500">
                        {item.evidence_type}
                      </span>
                    </div>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getSeverityClass(item.severity)}`}
                    >
                      {item.severity}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-slate-500">
                    <span>{item.date_label}</span>
                    <span className="tabular-nums">
                      {Math.round(item.relevance_score * 100)}% relevance
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-xs font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {item.summary}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Dual-Persona Audit + Arbiter Synthesis */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Dual-Persona Risk Debate
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Independent Risk Auditor and Payments Ops evaluations synthesized by the
              Final Arbiter
            </p>
          </div>
          {audit.telemetry.escalated && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-amber-800">
              <Sparkles className="h-3 w-3" />
              Arbiter Escalated
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <PersonaCard
            title="Risk Auditor"
            accent="crimson"
            opinion={persona.risk_auditor}
            onHighlightEvidence={onHighlightEvidence}
          />
          <PersonaCard
            title="Payments Ops"
            accent="amber"
            opinion={persona.payments_ops}
            onHighlightEvidence={onHighlightEvidence}
          />
        </div>

        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
            <Scale className="h-3.5 w-3.5 text-slate-700" />
            <span>Arbiter Synthesis</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
            {persona.arbiter_synthesis}
          </p>
        </div>
      </section>
    </div>
  );
}

interface PersonaCardProps {
  title: string;
  accent: 'crimson' | 'amber';
  opinion: PersonaOpinion;
  onHighlightEvidence: (evidenceId: string) => void;
}

function PersonaCard({
  title,
  accent,
  opinion,
  onHighlightEvidence,
}: PersonaCardProps) {
  const accentBorder =
    accent === 'crimson' ? 'border-l-rose-500' : 'border-l-amber-500';
  const badgeStyle =
    accent === 'crimson'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : 'border-amber-200 bg-amber-50 text-amber-800';

  return (
    <article
      className={`flex flex-col rounded-lg border border-slate-200 border-l-4 ${accentBorder} bg-white p-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {accent === 'crimson' ? (
            <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
          ) : (
            <Activity className="h-3.5 w-3.5 text-amber-600" />
          )}
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            {title}
          </h3>
        </div>
        <span
          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeStyle}`}
        >
          {opinion.stance}
        </span>
      </div>

      <h4 className="mt-2.5 text-sm font-semibold leading-snug text-slate-900">
        {opinion.headline}
      </h4>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
        {opinion.rationale}
      </p>

      {opinion.cited_evidence_ids.length > 0 && (
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
          <span className="font-mono text-[10px] text-slate-400">Citations:</span>
          {opinion.cited_evidence_ids.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onHighlightEvidence(id)}
              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-100"
            >
              {id}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
