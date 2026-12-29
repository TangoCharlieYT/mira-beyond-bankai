import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  fetchHealth,
  fetchPolicies,
  fetchScenarios,
  resetDemo,
  runAudit,
  submitOverride,
  type AuditResponse,
  type HealthResponse,
  type OverrideAction,
  type OverrideResponse,
  type PayoutBatch,
  type Policy,
  type Scenario,
} from './api';
import { Header } from './components/Header';
import { UpdatesTicker } from './components/UpdatesTicker';
import { ScenarioBar } from './components/ScenarioBar';
import { AuditProgressStepper } from './components/AuditProgressStepper';
import { BatchOverviewCard } from './components/BatchOverviewCard';
import { EvidenceAndPersonaPanel } from './components/EvidenceAndPersonaPanel';
import { SplitDecisionPanel } from './components/SplitDecisionPanel';
import { HitlActionBar } from './components/HitlActionBar';
import { PolicyRegistry } from './components/PolicyRegistry';
import { TelemetryFooter } from './components/TelemetryFooter';

function toErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return `${err.message} (HTTP ${err.status})`;
  if (err instanceof Error) return err.message;
  return 'Unexpected network error';
}

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [scenariosLoading, setScenariosLoading] = useState(true);
  const [scenariosError, setScenariosError] = useState<string | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);

  // Safe toggle: updates state only; API calls fire exclusively on Run Audit.
  const [memoryEnabled, setMemoryEnabled] = useState(false);

  const [isAuditing, setIsAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [latestAuditByScenario, setLatestAuditByScenario] = useState<
    Record<string, AuditResponse>
  >({});
  const [baselineByScenario, setBaselineByScenario] = useState<
    Record<string, AuditResponse>
  >({});

  const [isOverriding, setIsOverriding] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [lastOverride, setLastOverride] = useState<OverrideResponse | null>(null);

  const [policies, setPolicies] = useState<Policy[]>([]);
  const [policiesLoading, setPoliciesLoading] = useState(true);
  const [policiesError, setPoliciesError] = useState<string | null>(null);
  const [highlightedPolicyId, setHighlightedPolicyId] = useState<string | null>(null);

  const [isResetting, setIsResetting] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetVersion, setResetVersion] = useState(0);

  const [highlightedEvidenceId, setHighlightedEvidenceId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const auditInFlightRef = useRef(false);
  const overrideInFlightRef = useRef(false);
  const resetInFlightRef = useRef(false);

  const loadHealth = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await fetchHealth(signal);
      setHealth(data);
      setHealthError(null);
    } catch (err) {
      if (signal?.aborted) return;
      setHealthError(toErrorMessage(err));
    }
  }, []);

  const loadScenarios = useCallback(async (signal?: AbortSignal) => {
    setScenariosLoading(true);
    try {
      const data = await fetchScenarios(signal);
      setScenarios(data.scenarios);
      setScenariosError(null);
      setSelectedScenarioId((prev) => {
        if (prev && data.scenarios.some((s) => s.scenario_id === prev)) return prev;
        return data.scenarios[0]?.scenario_id ?? null;
      });
    } catch (err) {
      if (signal?.aborted) return;
      setScenariosError(toErrorMessage(err));
    } finally {
      if (!signal?.aborted) setScenariosLoading(false);
    }
  }, []);

  const loadPolicies = useCallback(async (signal?: AbortSignal) => {
    setPoliciesLoading(true);
    try {
      const data = await fetchPolicies(signal);
      setPolicies(data.policies);
      setPoliciesError(null);
    } catch (err) {
      if (signal?.aborted) return;
      setPoliciesError(toErrorMessage(err));
    } finally {
      if (!signal?.aborted) setPoliciesLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHealth(controller.signal);
    void loadScenarios(controller.signal);
    void loadPolicies(controller.signal);

    return () => {
      controller.abort();
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, [loadHealth, loadScenarios, loadPolicies]);

  const selectedScenario =
    scenarios.find((s) => s.scenario_id === selectedScenarioId) ?? null;
  const activeAudit = selectedScenarioId
    ? (latestAuditByScenario[selectedScenarioId] ?? null)
    : null;
  const baselineAudit = selectedScenarioId
    ? (baselineByScenario[selectedScenarioId] ?? null)
    : null;
  const recalledPolicyIds = activeAudit
    ? activeAudit.recalled_evidence
        .filter((ev) => ev.evidence_type === 'policy')
        .map((ev) => ev.evidence_id)
    : [];

  const handleSelectScenario = (scenarioId: string) => {
    setSelectedScenarioId(scenarioId);
    setAuditError(null);
    setOverrideError(null);
    setResetNotice(null);
  };

  const handleRunAudit = async (customBatch?: PayoutBatch) => {
    if (!selectedScenario || auditInFlightRef.current) return;
    auditInFlightRef.current = true;
    setIsAuditing(true);
    setAuditError(null);
    setOverrideError(null);
    setResetNotice(null);

    try {
      const result = await runAudit({
        memory_enabled: memoryEnabled,
        batch: customBatch ?? selectedScenario.payload,
      });

      setLatestAuditByScenario((prev) => ({
        ...prev,
        [selectedScenario.scenario_id]: result,
      }));

      // Pin Memory OFF result as a baseline chip for live flip comparison.
      if (!result.memory_enabled) {
        setBaselineByScenario((prev) => ({
          ...prev,
          [selectedScenario.scenario_id]: result,
        }));
      }
    } catch (err) {
      setAuditError(toErrorMessage(err));
    } finally {
      auditInFlightRef.current = false;
      setIsAuditing(false);
    }
  };

  const handleOverride = async (
    action: OverrideAction,
    rationale: string,
    signedBy: string,
  ) => {
    if (!activeAudit || overrideInFlightRef.current) return;
    overrideInFlightRef.current = true;
    setIsOverriding(true);
    setOverrideError(null);
    setResetNotice(null);

    try {
      const result = await submitOverride({
        audit_run_id: activeAudit.audit_run_id,
        override_action: action,
        rationale,
        signed_by: signedBy,
      });
      setLastOverride(result);

      if (result.compiled_policy) {
        setHighlightedPolicyId(result.compiled_policy.policy_id);
      }

      await Promise.all([loadPolicies(), loadHealth()]);
    } catch (err) {
      setOverrideError(toErrorMessage(err));
    } finally {
      overrideInFlightRef.current = false;
      setIsOverriding(false);
    }
  };

  const handleResetDemo = async () => {
    if (resetInFlightRef.current) return;
    resetInFlightRef.current = true;
    setIsResetting(true);
    setAuditError(null);
    setOverrideError(null);

    try {
      const result = await resetDemo();
      setLatestAuditByScenario({});
      setBaselineByScenario({});
      setLastOverride(null);
      setHighlightedPolicyId(null);
      setHighlightedEvidenceId(null);
      setResetVersion((v) => v + 1);
      setResetNotice(
        `Demo reset: removed ${result.removed_hitl_policies} HITL policies and ${result.removed_audit_runs} audit runs (${result.active_policies_remaining} baseline policies remaining).`,
      );
      await Promise.all([loadPolicies(), loadHealth()]);
    } catch (err) {
      setResetNotice(`Reset failed: ${toErrorMessage(err)}`);
    } finally {
      resetInFlightRef.current = false;
      setIsResetting(false);
    }
  };

  const handleHighlightEvidence = (evidenceId: string) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    // Reset then re-apply on next frame so clicking the same chip replays the 1.2s pulse.
    setHighlightedEvidenceId(null);
    window.requestAnimationFrame(() => {
      setHighlightedEvidenceId(evidenceId);
      const el = document.getElementById(`evidence-${evidenceId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedEvidenceId(null);
    }, 1250);
  };

  return (
    <div className="g-canvas-bg flex min-h-screen flex-col text-[#1F1F1F]">
      <Header
        health={health}
        healthError={healthError}
        isResetting={isResetting}
        onReset={() => void handleResetDemo()}
      />

      <UpdatesTicker />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-6 py-5">
        {resetNotice && (
          <div className="g-panel flex items-center justify-between gap-3 px-4 py-2.5 text-xs font-medium text-[#444746]">
            <span>{resetNotice}</span>
            <button
              type="button"
              onClick={() => setResetNotice(null)}
              className="g-tab text-[10px] font-bold text-[#1A73E8]"
            >
              DISMISS
            </button>
          </div>
        )}

        <ScenarioBar
          scenarios={scenarios}
          selectedScenarioId={selectedScenarioId}
          scenariosLoading={scenariosLoading}
          scenariosError={scenariosError}
          memoryEnabled={memoryEnabled}
          isAuditing={isAuditing}
          baselineAudit={baselineAudit}
          resetVersion={resetVersion}
          onSelectScenario={handleSelectScenario}
          onToggleMemory={setMemoryEnabled}
          onRunAudit={(customBatch) => void handleRunAudit(customBatch)}
          onRetryLoadScenarios={() => void loadScenarios()}
        />

        {isAuditing && <AuditProgressStepper memoryEnabled={memoryEnabled} />}

        <BatchOverviewCard
          scenario={selectedScenario}
          audit={activeAudit}
          baselineAudit={baselineAudit}
          isAuditing={isAuditing}
          auditError={auditError}
        />

        {activeAudit && (
          <>
            <EvidenceAndPersonaPanel
              audit={activeAudit}
              highlightedEvidenceId={highlightedEvidenceId}
              onHighlightEvidence={handleHighlightEvidence}
            />

            <SplitDecisionPanel
              split={activeAudit.split_decision}
              baselineSplit={baselineAudit?.split_decision ?? null}
              memoryEnabled={activeAudit.memory_enabled}
              onHighlightEvidence={handleHighlightEvidence}
            />

            <HitlActionBar
              auditRunId={activeAudit.audit_run_id}
              hitlRequired={activeAudit.hitl_required}
              isSubmitting={isOverriding}
              lastOverride={lastOverride}
              error={overrideError}
              onSubmit={(action, rationale, signedBy) =>
                void handleOverride(action, rationale, signedBy)
              }
            />
          </>
        )}

        <PolicyRegistry
          policies={policies}
          isLoading={policiesLoading}
          error={policiesError}
          highlightedPolicyId={highlightedPolicyId}
          recalledPolicyIds={recalledPolicyIds}
          onRefresh={() => void loadPolicies()}
        />
      </main>

      <TelemetryFooter
        health={health}
        auditTelemetry={activeAudit?.telemetry ?? null}
        overrideTelemetry={lastOverride?.telemetry ?? null}
      />
    </div>
  );
}
