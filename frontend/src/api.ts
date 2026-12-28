/**
 * Strict TypeScript API client matching contracts/api_contract.md 1-for-1.
 * All endpoints use relative /api/... paths (Vite proxies to localhost:8000 in dev).
 */

export type Verdict = 'APPROVE' | 'CONDITIONAL_CANARY' | 'HOLD';
export type OverrideAction = 'DENY_AND_ENFORCE' | 'APPROVE_OVERRIDE';
export type EvidenceType = 'incident' | 'policy';
export type PolicyOrigin = 'seeded' | 'hitl_compiled';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface HealthResponse {
  status: string;
  fast_model: string;
  escalation_model: string;
  embedding_model: string;
  seeded_incidents: number;
  active_policies: number;
}

export interface PayoutItem {
  merchant_id: string;
  merchant_name: string;
  category: string;
  amount_inr: number;
  kyc_verified: boolean;
  aggregator_id: string;
  bank_changed_days_ago: number;
}

export interface PayoutBatch {
  batch_id: string;
  gateway_id: string;
  initiated_by: string;
  notes: string;
  payouts: PayoutItem[];
}

export interface Scenario {
  scenario_id: string;
  label: string;
  description: string;
  expected_demo_behavior: string;
  payload: PayoutBatch;
}

export interface ScenariosResponse {
  scenarios: Scenario[];
}

export interface AuditRequest {
  memory_enabled: boolean;
  batch: PayoutBatch;
}

export interface StaticChecks {
  all_kyc_verified: boolean;
  all_under_cap: boolean;
  cap_limit_inr: number;
  total_batch_inr: number;
  shared_aggregator_collisions: number;
}

export interface RecalledEvidence {
  evidence_id: string;
  evidence_type: EvidenceType;
  date_label: string;
  title: string;
  summary: string;
  severity: Severity;
  relevance_score: number;
}

export interface PersonaOpinion {
  stance: string;
  headline: string;
  rationale: string;
  cited_evidence_ids: string[];
}

export interface PersonaAudit {
  risk_auditor: PersonaOpinion;
  payments_ops: PersonaOpinion;
  arbiter_synthesis: string;
}

export interface SplitMerchantDecision {
  merchant_id: string;
  merchant_name: string;
  amount_inr: number;
  aggregator_id: string;
  reason: string;
  cited_evidence_ids: string[];
}

export interface SplitDecision {
  recommended_clean_gateway: string | null;
  approved_count: number;
  held_count: number;
  approved_total_inr: number;
  held_total_inr: number;
  approved_merchants: SplitMerchantDecision[];
  held_merchants: SplitMerchantDecision[];
}

export interface AuditTelemetry {
  models_used: string[];
  escalated: boolean;
  latency_ms: number;
  prompt_tokens: number;
  output_tokens: number;
  total_tokens: number;
}

export interface AuditResponse {
  audit_run_id: string;
  batch_id: string;
  gateway_id: string;
  memory_enabled: boolean;
  verdict: Verdict;
  risk_score: number;
  executive_summary: string;
  static_checks: StaticChecks;
  recalled_evidence: RecalledEvidence[];
  persona_audit: PersonaAudit | null;
  split_decision: SplitDecision;
  hitl_required: boolean;
  telemetry: AuditTelemetry;
}

export interface OverrideRequest {
  audit_run_id: string;
  override_action: OverrideAction;
  rationale: string;
  signed_by: string;
}

export interface Policy {
  policy_id: string;
  title: string;
  rule_summary: string;
  trigger_gateway: string;
  trigger_action: string;
  origin: PolicyOrigin;
  signed_by: string;
  created_at: string;
}

export interface OverrideTelemetry {
  models_used: string[];
  latency_ms: number;
  total_tokens: number;
}

export interface OverrideResponse {
  audit_run_id: string;
  override_action: OverrideAction;
  audit_logged: boolean;
  signed_by: string;
  compiled_policy: Policy | null;
  telemetry: OverrideTelemetry;
}

export interface PoliciesResponse {
  policies: Policy[];
}

export interface ResetResponse {
  status: string;
  removed_hitl_policies: number;
  removed_audit_runs: number;
  active_policies_remaining: number;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function parseErrorDetail(res: Response): Promise<string> {
  try {
    const body: unknown = await res.json();
    if (
      typeof body === 'object' &&
      body !== null &&
      'detail' in body &&
      typeof (body as { detail: unknown }).detail === 'string'
    ) {
      return (body as { detail: string }).detail;
    }
  } catch {
    // Non-JSON error response; fall through to status text.
  }
  return res.statusText || `HTTP ${res.status}`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!res.ok) {
    const detail = await parseErrorDetail(res);
    throw new ApiError(res.status, detail);
  }

  return (await res.json()) as T;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health', { signal });
}

export function fetchScenarios(signal?: AbortSignal): Promise<ScenariosResponse> {
  return requestJson<ScenariosResponse>('/api/scenarios', { signal });
}

export function runAudit(payload: AuditRequest, signal?: AbortSignal): Promise<AuditResponse> {
  return requestJson<AuditResponse>('/api/audit', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  });
}

export function submitOverride(
  payload: OverrideRequest,
  signal?: AbortSignal,
): Promise<OverrideResponse> {
  return requestJson<OverrideResponse>('/api/override', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  });
}

export function fetchPolicies(signal?: AbortSignal): Promise<PoliciesResponse> {
  return requestJson<PoliciesResponse>('/api/policies', { signal });
}

export function resetDemo(signal?: AbortSignal): Promise<ResetResponse> {
  return requestJson<ResetResponse>('/api/reset', {
    method: 'POST',
    body: JSON.stringify({}),
    signal,
  });
}
