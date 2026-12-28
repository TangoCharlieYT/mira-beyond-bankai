#!/usr/bin/env node
/**
 * MIRA Contract & Scenario Smoke Test Suite (zero dependencies, Node 18+).
 * Validates contracts/api_contract.md and contracts/scenarios_spec.md against a running backend.
 *
 * Usage:
 *   node tests/scenarios/run_scenarios.mjs
 *   node tests/scenarios/run_scenarios.mjs --base-url http://localhost:8080
 */

import assert from 'node:assert/strict';

const baseUrlFlagIdx = process.argv.indexOf('--base-url');
const BASE_URL =
  baseUrlFlagIdx !== -1 && process.argv[baseUrlFlagIdx + 1]
    ? process.argv[baseUrlFlagIdx + 1].replace(/\/$/, '')
    : 'http://localhost:8000';

const VERDICTS = new Set(['APPROVE', 'CONDITIONAL_CANARY', 'HOLD']);
const EVIDENCE_TYPES = new Set(['incident', 'policy']);
const SEVERITIES = new Set(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
const POLICY_ORIGINS = new Set(['seeded', 'hitl_compiled']);

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`${path} returned non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok) {
    throw new Error(`${path} failed (HTTP ${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

function assertAuditShape(data, memoryEnabled, label) {
  for (const key of [
    'audit_run_id',
    'batch_id',
    'gateway_id',
    'memory_enabled',
    'verdict',
    'risk_score',
    'executive_summary',
    'static_checks',
    'recalled_evidence',
    'persona_audit',
    'split_decision',
    'hitl_required',
    'telemetry',
  ]) {
    assert.ok(key in data, `${label}: missing key "${key}"`);
  }
  assert.equal(data.memory_enabled, memoryEnabled, `${label}: memory_enabled mismatch`);
  assert.ok(VERDICTS.has(data.verdict), `${label}: invalid verdict "${data.verdict}"`);
  assert.equal(typeof data.risk_score, 'number', `${label}: risk_score must be number`);
  assert.ok(Array.isArray(data.recalled_evidence), `${label}: recalled_evidence must be array`);
  assert.ok(
    data.split_decision.recommended_clean_gateway === null ||
      typeof data.split_decision.recommended_clean_gateway === 'string',
    `${label}: recommended_clean_gateway must be string or null`,
  );

  for (const ev of data.recalled_evidence) {
    assert.ok(EVIDENCE_TYPES.has(ev.evidence_type), `${label}: invalid evidence_type`);
    assert.ok(SEVERITIES.has(ev.severity), `${label}: invalid severity`);
  }

  if (!memoryEnabled) {
    assert.deepEqual(data.recalled_evidence, [], `${label}: Memory OFF recalled_evidence must be []`);
    assert.equal(data.persona_audit, null, `${label}: Memory OFF persona_audit must be null`);
    assert.equal(data.split_decision.held_count, 0, `${label}: Memory OFF held_count must be 0`);
    assert.equal(data.split_decision.held_total_inr, 0, `${label}: Memory OFF held_total_inr must be 0`);
    assert.deepEqual(data.split_decision.held_merchants, [], `${label}: Memory OFF held_merchants must be []`);
    assert.equal(data.hitl_required, false, `${label}: Memory OFF hitl_required must be false`);
    assert.equal(data.telemetry.escalated, false, `${label}: Memory OFF escalated must be false`);
  }
}

async function step(name, fn) {
  process.stdout.write(`• ${name} ... `);
  await fn();
  console.log('PASS');
}

async function main() {
  console.log(`Running MIRA scenario verification against ${BASE_URL}\n`);

  let scenarios = [];
  let scn01OnAudit = null;

  await step('POST /api/reset (clean starting state)', async () => {
    const res = await api('/api/reset', { method: 'POST', body: '{}' });
    assert.equal(res.status, 'reset_complete');
    assert.equal(typeof res.active_policies_remaining, 'number');
  });

  await step('GET /api/health', async () => {
    const health = await api('/api/health');
    assert.equal(health.status, 'ok');
    assert.equal(typeof health.fast_model, 'string');
    assert.equal(typeof health.escalation_model, 'string');
    assert.equal(typeof health.embedding_model, 'string');
    assert.equal(health.seeded_incidents, 3);
    assert.equal(health.active_policies, 2);
  });

  await step('GET /api/scenarios', async () => {
    const res = await api('/api/scenarios');
    assert.ok(Array.isArray(res.scenarios));
    assert.equal(res.scenarios.length, 4, 'Expected 4 scenarios (SCN-01..SCN-04)');
    scenarios = res.scenarios;
  });

  const byId = (id) => {
    const found = scenarios.find((s) => s.scenario_id === id);
    assert.ok(found, `Missing scenario ${id}`);
    return found;
  };

  await step('SCN-01 Memory OFF -> APPROVE (12/0, null persona_audit)', async () => {
    const scn = byId('SCN-01');
    const data = await api('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ memory_enabled: false, batch: scn.payload }),
    });
    assertAuditShape(data, false, 'SCN-01 OFF');
    assert.equal(data.verdict, 'APPROVE');
    assert.equal(data.split_decision.approved_count, 12);
  });

  await step('SCN-01 Memory ON -> CONDITIONAL_CANARY (8 approved / 4 held)', async () => {
    const scn = byId('SCN-01');
    const data = await api('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ memory_enabled: true, batch: scn.payload }),
    });
    assertAuditShape(data, true, 'SCN-01 ON');
    assert.equal(data.verdict, 'CONDITIONAL_CANARY');
    assert.equal(data.split_decision.approved_count, 8);
    assert.equal(data.split_decision.held_count, 4);
    assert.equal(data.split_decision.approved_total_inr, 1220000);
    assert.equal(data.split_decision.held_total_inr, 620000);
    assert.ok(data.persona_audit !== null, 'Expected dual-persona audit in Memory ON');
    assert.equal(data.hitl_required, true);
    scn01OnAudit = data;
  });

  await step('SCN-02 Clean Control Batch -> APPROVE (both modes)', async () => {
    const scn = byId('SCN-02');
    const off = await api('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ memory_enabled: false, batch: scn.payload }),
    });
    assertAuditShape(off, false, 'SCN-02 OFF');
    assert.equal(off.verdict, 'APPROVE');

    const on = await api('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ memory_enabled: true, batch: scn.payload }),
    });
    assertAuditShape(on, true, 'SCN-02 ON');
    assert.equal(on.verdict, 'APPROVE');
    assert.equal(on.split_decision.held_count, 0);
  });

  let compiledPolicyId = null;
  await step('POST /api/override (DENY_AND_ENFORCE) compiles policy', async () => {
    const res = await api('/api/override', {
      method: 'POST',
      body: JSON.stringify({
        audit_run_id: scn01OnAudit.audit_run_id,
        override_action: 'DENY_AND_ENFORCE',
        rationale: 'Hold Gateway-B payouts when linked merchants change banks <30d.',
        signed_by: 'Risk Officer',
      }),
    });
    assert.equal(res.audit_logged, true);
    assert.ok(res.compiled_policy !== null, 'Expected compiled_policy on DENY_AND_ENFORCE');
    assert.equal(res.compiled_policy.origin, 'hitl_compiled');
    compiledPolicyId = res.compiled_policy.policy_id;
  });

  await step('GET /api/policies includes compiled policy newest first', async () => {
    const res = await api('/api/policies');
    assert.ok(Array.isArray(res.policies));
    for (const p of res.policies) {
      assert.ok(POLICY_ORIGINS.has(p.origin), `Invalid policy origin "${p.origin}"`);
    }
    assert.equal(
      res.policies[0]?.policy_id,
      compiledPolicyId,
      'Expected newly compiled HITL policy at index 0',
    );
  });

  await step('SCN-03 Reworded Repeat Pattern (post-HITL) -> CONDITIONAL_CANARY (3/3)', async () => {
    const scn = byId('SCN-03');
    const data = await api('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ memory_enabled: true, batch: scn.payload }),
    });
    assertAuditShape(data, true, 'SCN-03 ON');
    assert.equal(data.verdict, 'CONDITIONAL_CANARY');
    assert.equal(data.split_decision.approved_count, 3);
    assert.equal(data.split_decision.held_count, 3);
    assert.equal(data.split_decision.approved_total_inr, 370000);
    assert.equal(data.split_decision.held_total_inr, 520000);
    const recalledIds = data.recalled_evidence.map((e) => e.evidence_id);
    assert.ok(
      recalledIds.includes(compiledPolicyId),
      `Expected SCN-03 to recall newly compiled policy ${compiledPolicyId}, got [${recalledIds.join(', ')}]`,
    );
  });

  await step('SCN-04 Concentrated Threshold Clustering -> HOLD (0/4)', async () => {
    const scn = byId('SCN-04');
    const data = await api('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ memory_enabled: true, batch: scn.payload }),
    });
    assertAuditShape(data, true, 'SCN-04 ON');
    assert.equal(data.verdict, 'HOLD');
    assert.equal(data.split_decision.approved_count, 0);
    assert.equal(data.split_decision.held_count, 4);
    assert.equal(data.split_decision.held_total_inr, 791000);
    assert.equal(data.telemetry.escalated, true);
  });

  await step('POST /api/reset restores baseline 2 policies', async () => {
    const res = await api('/api/reset', { method: 'POST', body: '{}' });
    assert.equal(res.status, 'reset_complete');
    assert.ok(res.removed_hitl_policies >= 1);
    assert.equal(res.active_policies_remaining, 2);
  });

  console.log('\nAll scenario checks passed.');
}

main().catch((err) => {
  console.error('\nFAIL:', err.message);
  process.exit(1);
});
