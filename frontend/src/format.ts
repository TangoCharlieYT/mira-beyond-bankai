import type { PayoutItem, Severity, Verdict } from './api';

const INR_EXACT_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** Format plain INR number as compact Lakh/Crore display (e.g., 1840000 -> "₹18.4L"). */
export function formatInrCompact(amountInr: number): string {
  const abs = Math.abs(amountInr);
  const sign = amountInr < 0 ? '-' : '';
  if (abs >= 10_000_000) {
    const cr = abs / 10_000_000;
    return `${sign}₹${trimTrailingZero(cr, 2)}Cr`;
  }
  if (abs >= 100_000) {
    const lakh = abs / 100_000;
    const decimals = lakh >= 10 ? 1 : 2;
    return `${sign}₹${trimTrailingZero(lakh, decimals)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${Math.round(abs / 1_000)}K`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

/** Format plain INR number using Indian grouping (e.g., 155000 -> "₹1,55,000"). */
export function formatInrExact(amountInr: number): string {
  return INR_EXACT_FORMATTER.format(amountInr);
}

function trimTrailingZero(value: number, maxDecimals: number): string {
  return value.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

export function formatLatency(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${Math.round(ms)}ms`;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function sumPayouts(payouts: PayoutItem[]): number {
  return payouts.reduce((acc, item) => acc + item.amount_inr, 0);
}

export function countSharedAggregators(payouts: PayoutItem[]): {
  collisionCount: number;
  sharedIds: string[];
} {
  const counts = new Map<string, number>();
  for (const p of payouts) {
    counts.set(p.aggregator_id, (counts.get(p.aggregator_id) ?? 0) + 1);
  }
  const sharedIds: string[] = [];
  let collisionCount = 0;
  for (const [id, count] of counts.entries()) {
    if (count >= 2) {
      sharedIds.push(id);
      collisionCount += count;
    }
  }
  return { collisionCount, sharedIds };
}

export interface VerdictMeta {
  label: string;
  badgeClass: string;
  panelClass: string;
  barClass: string;
  dotClass: string;
}

export function getVerdictMeta(verdict: Verdict): VerdictMeta {
  switch (verdict) {
    case 'APPROVE':
      return {
        label: 'APPROVE',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        panelClass: 'border-emerald-200 bg-emerald-50/40',
        barClass: 'bg-emerald-500',
        dotClass: 'bg-emerald-500',
      };
    case 'CONDITIONAL_CANARY':
      return {
        label: 'CONDITIONAL CANARY',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        panelClass: 'border-amber-200 bg-amber-50/40',
        barClass: 'bg-amber-500',
        dotClass: 'bg-amber-500',
      };
    case 'HOLD':
      return {
        label: 'HOLD',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        panelClass: 'border-rose-200 bg-rose-50/40',
        barClass: 'bg-rose-600',
        dotClass: 'bg-rose-600',
      };
  }
}

export function getSeverityClass(severity: Severity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'HIGH':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'MEDIUM':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    case 'LOW':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export function getRiskBarClass(score: number): string {
  if (score >= 70) return 'bg-rose-600';
  if (score >= 40) return 'bg-amber-500';
  return 'bg-emerald-500';
}
