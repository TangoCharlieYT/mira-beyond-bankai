import { useEffect, useState } from 'react';
import { Activity, Scale, ShieldAlert, Sparkles } from 'lucide-react';
import type { AuditResponse, PersonaOpinion } from '../api';
import { getSeverityClass } from '../format';

interface EvidenceAndPersonaPanelProps {
  audit: AuditResponse;
  highlightedEvidenceId: string | null;
  onHighlightEvidence: (evidenceId: string) => void;
}

type InsightsTab = 'all' | 'debate' | 'evidence';

export function EvidenceAndPersonaPanel({
  audit,
  highlightedEvidenceId,
  onHighlightEvidence,
}: EvidenceAndPersonaPanelProps) {
  const [activeTab, setActiveTab] = useState<InsightsTab>('all');

  useEffect(() => {
    if (!highlightedEvidenceId) return;
    if (activeTab === 'debate') {
      setActiveTab('all');
    }
    const frameId = window.requestAnimationFrame(() => {
      const el = document.getElementById(`evidence-${highlightedEvidenceId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [highlightedEvidenceId, activeTab]);

  // Mandatory Memory OFF state when persona_audit is null
  if (audit.persona_audit === null) {
    return (
      <section className="rounded-xl border border-dashed border-[#DADCE0] bg-white px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[#1A73E8]">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-[#202124]">
                Single stateless check executed — Memory OFF
              </h2>
              <p className="mt-0.5 text-xs text-[#5F6368]">
                No historical incident recall or dual-persona arbiter debate ran for this
                audit. Switch to{' '}
                <span className="font-semibold text-[#1E8E3E]">Memory ON</span> and click{' '}
                <span className="font-semibold text-[#1A73E8]">Run Audit</span> to
                compare.
              </p>
            </div>
          </div>
          <span className="rounded-md border border-[#E8EAED] bg-[#F8F9FA] px-2.5 py-1 text-[10px] font-bold text-[#5F6368] tabular-nums">
            0 evidence recalled
          </span>
        </div>
      </section>
    );
  }

  const { persona_audit: persona, recalled_evidence: evidence } = audit;

  const handleCiteClick = (evidenceId: string) => {
    if (activeTab === 'debate') {
      setActiveTab('all');
      window.setTimeout(() => onHighlightEvidence(evidenceId), 40);
      return;
    }
    onHighlightEvidence(evidenceId);
  };

  return (
    <section className="g-panel overflow-hidden">
      {/* Soft Tonal Google Blue Header Strip */}
      <div className="g-panel-header flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#174EA6]">
            Memory Recall &amp; Dual-Persona Debate
          </h2>
          <p className="mt-0.5 text-[11px] text-[#3C4043]">
            Time-separated signals retrieved via SQL pre-filter + embeddings, evaluated by
            Risk Auditor &amp; Payments Ops
          </p>
        </div>
        {audit.telemetry.escalated && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#FEEFC3] bg-[#FEF7E0] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#B06000]">
            <Sparkles className="h-3 w-3" />
            Arbiter Escalated
          </span>
        )}
      </div>

      {/* Underline View Tabs */}
      <div
        role="tablist"
        aria-label="Analysis view tabs"
        className="no-scrollbar flex gap-5 overflow-x-auto border-b border-[#E8EAED] bg-[#F8F9FA] px-5"
      >
        {(
          [
            { id: 'all', label: 'All Insights' },
            { id: 'evidence', label: `Memory Evidence (${evidence.length})` },
            { id: 'debate', label: 'Persona Debate' },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`g-tab shrink-0 px-1 py-2.5 text-xs font-semibold focus:outline-none ${
                isSelected ? 'text-[#1A73E8]' : 'text-[#5F6368] hover:text-[#1A73E8]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-5 p-5">
        {/* Recalled Memory Timeline */}
        {(activeTab === 'all' || activeTab === 'evidence') && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                Recalled Evidence
              </h3>
              <span className="text-[11px] font-semibold text-[#80868B] tabular-nums">
                {evidence.length} matched
              </span>
            </div>

            {evidence.length === 0 ? (
              <p className="mt-2.5 rounded-lg border border-[#E8EAED] bg-[#F8F9FA] px-4 py-3 text-xs text-[#5F6368]">
                No historical incidents or compiled policies matched this batch.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3.5 md:grid-cols-3">
                {evidence.map((item) => {
                  const isHighlighted = highlightedEvidenceId === item.evidence_id;
                  return (
                    <article
                      key={item.evidence_id}
                      id={`evidence-${item.evidence_id}`}
                      className={`g-card flex flex-col rounded-xl p-4 ${
                        isHighlighted ? 'evidence-spotlight bg-[#E8F0FE]/40' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#1A73E8]">
                            {item.evidence_id}
                          </span>
                          <span className="rounded border border-[#E8EAED] bg-[#F8F9FA] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#5F6368]">
                            {item.evidence_type}
                          </span>
                        </div>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getSeverityClass(item.severity)}`}
                        >
                          {item.severity}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] font-medium text-[#5F6368] tabular-nums">
                        <span>{item.date_label}</span>
                        <span>{Math.round(item.relevance_score * 100)}% relevance</span>
                      </div>

                      <h4 className="mt-1.5 text-[13px] font-bold text-[#202124]">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#5F6368]">
                        {item.summary}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Dual-Persona Audit + Arbiter Synthesis */}
        {(activeTab === 'all' || activeTab === 'debate') && (
          <div className="space-y-3.5">
            {activeTab === 'all' && (
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368]">
                Dual-Persona Assessment
              </h3>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <PersonaCard
                title="Risk Auditor"
                accent="red"
                opinion={persona.risk_auditor}
                onHighlightEvidence={handleCiteClick}
              />
              <PersonaCard
                title="Payments Ops"
                accent="amber"
                opinion={persona.payments_ops}
                onHighlightEvidence={handleCiteClick}
              />
            </div>

            <div className="rounded-xl border border-[#D2E3FC] bg-[#E8F0FE]/55 p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1A73E8]">
                <Scale className="h-3.5 w-3.5" />
                <span>Arbiter Synthesis</span>
              </div>
              <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-[#202124]">
                {persona.arbiter_synthesis}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

interface PersonaCardProps {
  title: string;
  accent: 'red' | 'amber';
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
    accent === 'red' ? 'border-l-[#EA4335]' : 'border-l-[#FBBC05]';
  const badgeStyle =
    accent === 'red'
      ? 'border-[#FAD2CF] bg-[#FCE8E6] text-[#C5221F]'
      : 'border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]';

  return (
    <article
      className={`flex flex-col rounded-xl border border-[#DADCE0] border-l-4 ${accentBorder} bg-white p-4 transition hover:border-[#AECBFA]`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {accent === 'red' ? (
            <ShieldAlert className="h-3.5 w-3.5 text-[#D93025]" />
          ) : (
            <Activity className="h-3.5 w-3.5 text-[#B06000]" />
          )}
          <h4 className="text-xs font-bold uppercase tracking-wide text-[#3C4043]">
            {title}
          </h4>
        </div>
        <span
          className={`rounded border px-2 py-0.5 text-[10px] font-bold ${badgeStyle}`}
        >
          {opinion.stance}
        </span>
      </div>

      <h5 className="mt-2.5 text-[14px] font-bold leading-snug text-[#202124]">
        {opinion.headline}
      </h5>
      <p className="mt-1.5 text-xs leading-relaxed text-[#5F6368]">
        {opinion.rationale}
      </p>

      {opinion.cited_evidence_ids.length > 0 && (
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3.5">
          <span className="text-[10px] text-[#80868B]">Citations:</span>
          {opinion.cited_evidence_ids.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onHighlightEvidence(id)}
              className="rounded border border-[#D2E3FC] bg-[#E8F0FE] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1A73E8] transition hover:border-[#1A73E8]"
            >
              {id}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
