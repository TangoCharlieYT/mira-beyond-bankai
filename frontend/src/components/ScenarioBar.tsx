import { useEffect, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Loader2,
  Pin,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { AuditResponse, PayoutBatch, PayoutItem, Scenario } from '../api';
import { formatInrCompact, getVerdictMeta, sumPayouts } from '../format';

interface ScenarioBarProps {
  scenarios: Scenario[];
  selectedScenarioId: string | null;
  scenariosLoading: boolean;
  scenariosError: string | null;
  memoryEnabled: boolean;
  isAuditing: boolean;
  baselineAudit: AuditResponse | null;
  resetVersion: number;
  onSelectScenario: (scenarioId: string) => void;
  onToggleMemory: (enabled: boolean) => void;
  onRunAudit: (customBatch?: PayoutBatch) => void;
  onRetryLoadScenarios: () => void;
}

type ValidationResult =
  | { ok: true; batch: PayoutBatch }
  | { ok: false; error: string };

const SCENARIO_TOP_BARS = [
  'border-t-[#4285F4]',
  'border-t-[#34A853]',
  'border-t-[#FBBC05]',
  'border-t-[#EA4335]',
] as const;

const SCENARIO_BADGE_TINTS = [
  'border-[#D2E3FC] bg-[#E8F0FE] text-[#174EA6]',
  'border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]',
  'border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]',
  'border-[#FAD2CF] bg-[#FCE8E6] text-[#C5221F]',
] as const;

interface ExpectedPill {
  text: string;
  className: string;
}

function parseExpectedPills(raw: string): ExpectedPill[] {
  const segments = raw
    .split('|')
    .map((part) => part.replace(/->/g, '→').trim())
    .filter((part) => part.length > 0);

  return segments.map((text) => {
    const upper = text.toUpperCase();
    if (upper.includes('CONDITIONAL_CANARY')) {
      return {
        text,
        className: 'border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]',
      };
    }
    if (upper.includes('HOLD')) {
      return {
        text,
        className: 'border-[#FAD2CF] bg-[#FCE8E6] text-[#C5221F]',
      };
    }
    if (upper.includes('APPROVE')) {
      return {
        text,
        className: 'border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]',
      };
    }
    return {
      text,
      className: 'border-[#D2E3FC] bg-[#E8F0FE] text-[#174EA6]',
    };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validatePayoutItem(item: unknown, index: number): PayoutItem | string {
  if (!isRecord(item)) {
    return `payouts[${index}] must be an object.`;
  }
  const stringFields = [
    'merchant_id',
    'merchant_name',
    'category',
    'aggregator_id',
  ] as const;
  for (const field of stringFields) {
    if (typeof item[field] !== 'string' || item[field].trim().length === 0) {
      return `payouts[${index}].${field} must be a non-empty string.`;
    }
  }
  if (
    typeof item.amount_inr !== 'number' ||
    !Number.isFinite(item.amount_inr) ||
    item.amount_inr < 0
  ) {
    return `payouts[${index}].amount_inr must be a non-negative number.`;
  }
  if (typeof item.kyc_verified !== 'boolean') {
    return `payouts[${index}].kyc_verified must be a boolean.`;
  }
  if (
    typeof item.bank_changed_days_ago !== 'number' ||
    !Number.isFinite(item.bank_changed_days_ago) ||
    item.bank_changed_days_ago < 0
  ) {
    return `payouts[${index}].bank_changed_days_ago must be a non-negative number.`;
  }

  return {
    merchant_id: item.merchant_id as string,
    merchant_name: item.merchant_name as string,
    category: item.category as string,
    amount_inr: item.amount_inr,
    kyc_verified: item.kyc_verified,
    aggregator_id: item.aggregator_id as string,
    bank_changed_days_ago: item.bank_changed_days_ago,
  };
}

function parseAndValidateBatch(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Custom JSON payload cannot be empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'parse failed'}`,
    };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Payload root must be a JSON object.' };
  }

  for (const field of ['batch_id', 'gateway_id', 'initiated_by'] as const) {
    if (typeof parsed[field] !== 'string' || parsed[field].trim().length === 0) {
      return { ok: false, error: `"${field}" must be a non-empty string.` };
    }
  }
  if (typeof parsed.notes !== 'string') {
    return { ok: false, error: '"notes" must be a string.' };
  }
  if (!Array.isArray(parsed.payouts) || parsed.payouts.length === 0) {
    return { ok: false, error: '"payouts" must be a non-empty array.' };
  }

  const payouts: PayoutItem[] = [];
  for (let i = 0; i < parsed.payouts.length; i += 1) {
    const validated = validatePayoutItem(parsed.payouts[i], i);
    if (typeof validated === 'string') {
      return { ok: false, error: validated };
    }
    payouts.push(validated);
  }

  return {
    ok: true,
    batch: {
      batch_id: parsed.batch_id as string,
      gateway_id: parsed.gateway_id as string,
      initiated_by: parsed.initiated_by as string,
      notes: parsed.notes,
      payouts,
    },
  };
}

export function ScenarioBar({
  scenarios,
  selectedScenarioId,
  scenariosLoading,
  scenariosError,
  memoryEnabled,
  isAuditing,
  baselineAudit,
  resetVersion,
  onSelectScenario,
  onToggleMemory,
  onRunAudit,
  onRetryLoadScenarios,
}: ScenarioBarProps) {
  const selectedScenario =
    scenarios.find((item) => item.scenario_id === selectedScenarioId) ?? null;

  const [editorOpen, setEditorOpen] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Sync editor contents when scenario changes or demo resets.
  useEffect(() => {
    if (selectedScenario) {
      setJsonText(JSON.stringify(selectedScenario.payload, null, 2));
    } else {
      setJsonText('');
    }
    setIsDirty(false);
    setJsonError(null);
  }, [selectedScenario?.scenario_id, resetVersion]);

  const handleToggleEditor = () => {
    if (!editorOpen && !isDirty && selectedScenario) {
      setJsonText(JSON.stringify(selectedScenario.payload, null, 2));
      setJsonError(null);
    }
    setEditorOpen((prev) => !prev);
  };

  const handleJsonChange = (value: string) => {
    setJsonText(value);
    setIsDirty(true);
    if (jsonError) {
      const check = parseAndValidateBatch(value);
      setJsonError(check.ok ? null : check.error);
    }
  };

  const handleResetJson = () => {
    if (!selectedScenario) return;
    setJsonText(JSON.stringify(selectedScenario.payload, null, 2));
    setIsDirty(false);
    setJsonError(null);
  };

  const handleFormatJson = () => {
    const check = parseAndValidateBatch(jsonText);
    if (!check.ok) {
      setJsonError(check.error);
      return;
    }
    setJsonText(JSON.stringify(check.batch, null, 2));
    setJsonError(null);
  };

  const handleRunClick = () => {
    if (!selectedScenario || isAuditing) return;

    if (isDirty) {
      const check = parseAndValidateBatch(jsonText);
      if (!check.ok) {
        setEditorOpen(true);
        setJsonError(check.error);
        return;
      }
      setJsonError(null);
      onRunAudit(check.batch);
      return;
    }

    onRunAudit();
  };

  const liveValidation = isDirty ? parseAndValidateBatch(jsonText) : null;

  return (
    <section className="g-panel overflow-hidden">
      {/* Crisp White Header Strip (Google News style) */}
      <div className="g-panel-header flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-[13px] font-bold tracking-tight text-[#1F1F1F]">
          <span>Payout Batch Scenarios</span>
          {scenarios.length > 0 && (
            <span className="rounded-full border border-[#E8ECF2] bg-[#F6F8FC] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#5F6368] tabular-nums">
              {scenarios.length} loaded
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Safe toggle: updates React state only, never triggers /api/audit */}
          <div
            className="inline-flex items-center rounded-full border border-[#E8ECF2] bg-[#F6F8FC] p-0.5"
            role="group"
            aria-label="Memory mode toggle"
          >
            <button
              type="button"
              onClick={() => onToggleMemory(false)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                !memoryEnabled
                  ? 'bg-white text-[#1F1F1F] shadow-[0_1px_2px_rgba(60,64,67,0.08)]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
              aria-pressed={!memoryEnabled}
            >
              Memory OFF
            </button>
            <button
              type="button"
              onClick={() => onToggleMemory(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                memoryEnabled
                  ? 'bg-[#E6F4EA] text-[#137333]'
                  : 'text-[#5F6368] hover:text-[#137333]'
              }`}
              aria-pressed={memoryEnabled}
            >
              <Brain className="h-3.5 w-3.5" />
              <span>Memory ON</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleRunClick}
            disabled={isAuditing || !selectedScenario}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1A73E8] px-5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(26,115,232,0.28)] transition hover:bg-[#1765CC] disabled:cursor-not-allowed disabled:bg-[#DADCE0] disabled:text-[#5F6368] disabled:shadow-none"
          >
            {isAuditing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Auditing…</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{isDirty ? 'Run Custom Audit' : 'Run Audit'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Selected Scenario Description */}
      {selectedScenario && (
        <div className="border-b border-[#E8ECF2] bg-[#F6F8FC]/60 px-5 py-2.5 text-xs font-medium text-[#444746]">
          {selectedScenario.description}
        </div>
      )}

      {/* 4 Scenario Cards with Google 4-color top accent bars */}
      <div className="p-5">
        {scenariosLoading ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-24 animate-pulse rounded-xl border border-[#E8EAED] bg-[#F1F3F4]"
              />
            ))}
          </div>
        ) : scenariosError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FAD2CF] bg-[#FCE8E6] px-3.5 py-2.5 text-xs text-[#D93025]">
            <span>Unable to load scenarios from /api/scenarios: {scenariosError}</span>
            <button
              type="button"
              onClick={onRetryLoadScenarios}
              className="rounded border border-[#FAD2CF] bg-white px-2.5 py-1 font-semibold text-[#D93025] transition hover:bg-[#FCE8E6]"
            >
              Retry
            </button>
          </div>
        ) : (
          <div
            role="tablist"
            aria-label="Scenario selector"
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {scenarios.map((scenario, idx) => {
              const isSelected = scenario.scenario_id === selectedScenarioId;
              const totalInr = sumPayouts(scenario.payload.payouts);
              const topBarClass =
                SCENARIO_TOP_BARS[idx % SCENARIO_TOP_BARS.length] ?? 'border-t-[#4285F4]';
              const badgeTint =
                SCENARIO_BADGE_TINTS[idx % SCENARIO_BADGE_TINTS.length] ??
                'border-[#D2E3FC] bg-[#E8F0FE] text-[#1A73E8]';
              return (
                <button
                  key={scenario.scenario_id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectScenario(scenario.scenario_id)}
                  className={`g-card flex flex-col rounded-xl border-t-4 ${topBarClass} p-4 text-left focus:outline-none ${
                    isSelected ? 'g-card-active' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${badgeTint}`}
                    >
                      {scenario.scenario_id}
                    </span>
                    <span className="rounded border border-[#E8EAED] bg-[#F8F9FA] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5F6368]">
                      {scenario.payload.gateway_id}
                    </span>
                  </div>
                  <div className="mt-2 line-clamp-2 text-[13px] font-bold leading-snug text-[#202124]">
                    {scenario.label}
                  </div>
                  <div className="mt-auto flex items-center justify-between border-t border-[#E8EAED] pt-2.5 font-mono text-[11px] text-[#5F6368] tabular-nums">
                    <span>{scenario.payload.payouts.length} merchants</span>
                    <span className="font-bold text-[#202124]">
                      {formatInrCompact(totalInr)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Expected Pill Strip, Custom JSON Toggle & Pinned Baseline Chip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8ECF2] bg-[#F6F8FC]/60 px-5 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-[#5F6368]">
            {selectedScenario ? (
              <>
                <span className="mr-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F6368]">
                  EXPECTED
                </span>
                {parseExpectedPills(selectedScenario.expected_demo_behavior).map(
                  (pill, idx) => (
                    <span
                      key={`${selectedScenario.scenario_id}-exp-${idx}`}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pill.className}`}
                    >
                      {pill.text}
                    </span>
                  ),
                )}
              </>
            ) : (
              <span>
                Toggle switches mode only; API call fires when you click Run Audit.
              </span>
            )}
          </div>

          {selectedScenario && (
            <button
              type="button"
              onClick={handleToggleEditor}
              aria-expanded={editorOpen}
              data-active={editorOpen}
              className={`g-tab inline-flex shrink-0 items-center gap-1.5 px-1.5 py-1 text-xs font-semibold focus:outline-none ${
                isDirty
                  ? jsonError || liveValidation?.ok === false
                    ? 'text-[#D93025]'
                    : 'text-[#B06000]'
                  : editorOpen
                    ? 'text-[#1A73E8]'
                    : 'text-[#5F6368] hover:text-[#1A73E8]'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Custom JSON</span>
              {isDirty && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                    liveValidation?.ok === false
                      ? 'bg-[#FCE8E6] text-[#D93025]'
                      : 'bg-[#FEF7E0] text-[#B06000]'
                  }`}
                >
                  {liveValidation?.ok === false ? 'invalid' : 'edited'}
                </span>
              )}
              {editorOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {baselineAudit ? (
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#DADCE0] bg-white px-3 py-1 text-[11px] text-[#3C4043]">
            <Pin className="h-3 w-3 text-[#1A73E8]" />
            <span className="font-semibold text-[#202124]">Baseline (OFF):</span>
            <span
              className={`rounded border px-1.5 py-0.2 font-mono text-[10px] font-bold ${getVerdictMeta(baselineAudit.verdict).badgeClass}`}
            >
              {baselineAudit.verdict}
            </span>
            <span className="font-mono text-[10px] text-[#5F6368] tabular-nums">
              {baselineAudit.split_decision.approved_count} approved ·{' '}
              {baselineAudit.split_decision.held_count} held ·{' '}
              {baselineAudit.recalled_evidence.length} evidence
            </span>
          </div>
        ) : (
          <span className="font-mono text-[10px] font-medium text-[#5F6368]">
            Run Memory OFF first to pin the stateless baseline
          </span>
        )}
      </div>

      {/* Collapsible Custom JSON Payload Editor */}
      {editorOpen && selectedScenario && (
        <div className="border-t border-[#E8EAED] bg-[#F8F9FA] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5F6368]">
                PayoutBatch JSON Payload
              </span>
              {jsonError ? (
                <span className="inline-flex items-center gap-1 rounded border border-[#FAD2CF] bg-[#FCE8E6] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D93025]">
                  <ShieldAlert className="h-3 w-3" />
                  Invalid
                </span>
              ) : liveValidation?.ok ? (
                <span className="inline-flex items-center gap-1 rounded border border-[#CEEAD6] bg-[#E6F4EA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1E8E3E]">
                  <CheckCircle2 className="h-3 w-3" />
                  Valid ({liveValidation.batch.payouts.length} merchants)
                </span>
              ) : liveValidation && !liveValidation.ok ? (
                <span className="inline-flex items-center gap-1 rounded border border-[#FAD2CF] bg-[#FCE8E6] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D93025]">
                  <ShieldAlert className="h-3 w-3" />
                  Invalid
                </span>
              ) : (
                <span className="font-mono text-[10px] text-[#5F6368]">
                  Matches {selectedScenario.scenario_id}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFormatJson}
                disabled={isAuditing}
                className="rounded-lg border border-[#DADCE0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3C4043] transition hover:border-[#1A73E8] hover:text-[#1A73E8] disabled:opacity-50"
              >
                Format
              </button>
              <button
                type="button"
                onClick={handleResetJson}
                disabled={isAuditing || !isDirty}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DADCE0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3C4043] transition hover:border-[#1A73E8] hover:bg-[#E8F0FE] hover:text-[#1A73E8] disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset to Scenario</span>
              </button>
            </div>
          </div>

          <textarea
            value={jsonText}
            onChange={(e) => handleJsonChange(e.target.value)}
            disabled={isAuditing}
            spellCheck={false}
            rows={12}
            aria-label="Custom PayoutBatch JSON payload"
            className={`mt-2.5 w-full rounded-lg border bg-white p-3.5 font-mono text-[11px] leading-relaxed text-[#202124] transition focus:outline-none focus:ring-2 disabled:bg-[#F1F3F4] ${
              jsonError || liveValidation?.ok === false
                ? 'border-[#D93025] focus:border-[#D93025] focus:ring-[#D93025]/15'
                : 'border-[#DADCE0] focus:border-[#1A73E8] focus:ring-[#1A73E8]/15'
            }`}
          />

          {(jsonError ??
            (liveValidation && !liveValidation.ok ? liveValidation.error : null)) && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#D93025]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                {jsonError ??
                  (liveValidation && !liveValidation.ok ? liveValidation.error : '')}
              </span>
            </p>
          )}

          <p className="mt-2 text-[11px] text-[#5F6368]">
            Edit any merchant, gateway, or INR amount above. JSON syntax and{' '}
            <code className="rounded border border-[#E8EAED] bg-white px-1 py-0.5 font-mono text-[10px] text-[#1A73E8]">
              PayoutBatch
            </code>{' '}
            fields are validated before submitting via <strong>Run Audit</strong>.
          </p>
        </div>
      )}
    </section>
  );
}
