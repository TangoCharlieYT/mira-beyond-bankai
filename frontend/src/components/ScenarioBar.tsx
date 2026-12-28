import { useEffect, useState } from 'react';
import {
  ArrowRight,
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
    item.amount_inr <= 0
  ) {
    return `payouts[${index}].amount_inr must be a positive number.`;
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
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Payout Batch Scenarios
            </span>
            {scenarios.length > 0 && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                {scenarios.length} loaded
              </span>
            )}
          </div>
          {selectedScenario && (
            <p className="mt-1 text-xs text-slate-600">{selectedScenario.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Safe toggle: updates React state only, never triggers /api/audit */}
          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            role="group"
            aria-label="Memory mode toggle"
          >
            <button
              type="button"
              onClick={() => onToggleMemory(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                !memoryEnabled
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
              aria-pressed={!memoryEnabled}
            >
              Memory OFF
            </button>
            <button
              type="button"
              onClick={() => onToggleMemory(true)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                memoryEnabled
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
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

      {/* Scenario Cards */}
      <div className="mt-4">
        {scenariosLoading ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-20 animate-pulse rounded-lg border border-slate-200 bg-slate-50"
              />
            ))}
          </div>
        ) : scenariosError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            <span>Unable to load scenarios from /api/scenarios: {scenariosError}</span>
            <button
              type="button"
              onClick={onRetryLoadScenarios}
              className="rounded border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700 transition hover:bg-rose-50"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {scenarios.map((scenario) => {
              const isSelected = scenario.scenario_id === selectedScenarioId;
              const totalInr = sumPayouts(scenario.payload.payouts);
              return (
                <button
                  key={scenario.scenario_id}
                  type="button"
                  onClick={() => onSelectScenario(scenario.scenario_id)}
                  className={`flex flex-col rounded-lg border p-3 text-left transition ${
                    isSelected
                      ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-slate-600">
                      {scenario.scenario_id}
                    </span>
                    <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                      {scenario.payload.gateway_id}
                    </span>
                  </div>
                  <div className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-slate-900">
                    {scenario.label}
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-2 font-mono text-[11px] text-slate-500 tabular-nums">
                    <span>{scenario.payload.payouts.length} merchants</span>
                    <span className="font-medium text-slate-700">
                      {formatInrCompact(totalInr)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hint, Custom JSON Toggle & Pinned Baseline Chip */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            {selectedScenario ? (
              <>
                <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
                <span className="font-medium text-slate-600">Expected:</span>
                <span>{selectedScenario.expected_demo_behavior}</span>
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
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                isDirty
                  ? jsonError || liveValidation?.ok === false
                    ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Code2 className="h-3 w-3" />
              <span>Custom JSON</span>
              {isDirty && (
                <span className="rounded bg-white/80 px-1 py-0.2 font-mono text-[9px] font-semibold uppercase">
                  {liveValidation?.ok === false ? 'invalid' : 'edited'}
                </span>
              )}
              {editorOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          )}
        </div>

        {baselineAudit ? (
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700">
            <Pin className="h-3 w-3 text-slate-500" />
            <span className="font-medium text-slate-600">Baseline (Memory OFF):</span>
            <span
              className={`rounded border px-1.5 py-0.2 font-mono text-[10px] font-semibold ${getVerdictMeta(baselineAudit.verdict).badgeClass}`}
            >
              {baselineAudit.verdict}
            </span>
            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
              {baselineAudit.split_decision.approved_count} approved ·{' '}
              {baselineAudit.split_decision.held_count} held ·{' '}
              {baselineAudit.recalled_evidence.length} evidence
            </span>
          </div>
        ) : (
          <span className="font-mono text-[10px] text-slate-400">
            Tip: Run Memory OFF first to pin the stateless baseline chip
          </span>
        )}
      </div>

      {/* Collapsible Custom JSON Payload Editor */}
      {editorOpen && selectedScenario && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                PayoutBatch JSON Payload
              </span>
              {jsonError ? (
                <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-rose-700">
                  <ShieldAlert className="h-3 w-3" />
                  Invalid
                </span>
              ) : liveValidation?.ok ? (
                <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Valid ({liveValidation.batch.payouts.length} merchants)
                </span>
              ) : liveValidation && !liveValidation.ok ? (
                <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-rose-700">
                  <ShieldAlert className="h-3 w-3" />
                  Invalid
                </span>
              ) : (
                <span className="font-mono text-[10px] text-slate-400">
                  Matches {selectedScenario.scenario_id}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleFormatJson}
                disabled={isAuditing}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
              >
                Format
              </button>
              <button
                type="button"
                onClick={handleResetJson}
                disabled={isAuditing || !isDirty}
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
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
            className={`mt-2 w-full rounded-lg border bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-800 focus:outline-none focus:ring-1 disabled:bg-slate-100 ${
              jsonError || liveValidation?.ok === false
                ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 focus:border-slate-900 focus:ring-slate-900'
            }`}
          />

          {(jsonError ?? (liveValidation && !liveValidation.ok ? liveValidation.error : null)) && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-rose-700">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                {jsonError ?? (liveValidation && !liveValidation.ok ? liveValidation.error : '')}
              </span>
            </p>
          )}

          <p className="mt-1.5 text-[11px] text-slate-500">
            Edit any merchant, gateway, or INR amount above. JSON syntax and{' '}
            <code className="rounded bg-slate-200/60 px-1 font-mono text-[10px]">
              PayoutBatch
            </code>{' '}
            fields are validated before submitting via <strong>Run Audit</strong>.
          </p>
        </div>
      )}
    </section>
  );
}
