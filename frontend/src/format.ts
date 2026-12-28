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
        badgeClass: 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]',
        panelClass: 'border-[#CEEAD6] bg-[#E6F4EA]/55',
        barClass: 'bg-[#1E8E3E]',
        dotClass: 'bg-[#137333]',
      };
    case 'CONDITIONAL_CANARY':
      return {
        label: 'CONDITIONAL CANARY',
        badgeClass: 'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]',
        panelClass: 'border-[#FEEFC3] bg-[#FEF7E0]/60',
        barClass: 'bg-[#F9AB00]',
        dotClass: 'bg-[#B06000]',
      };
    case 'HOLD':
      return {
        label: 'HOLD',
        badgeClass: 'bg-[#FCE8E6] text-[#C5221F] border-[#FAD2CF]',
        panelClass: 'border-[#FAD2CF] bg-[#FCE8E6]/55',
        barClass: 'bg-[#D93025]',
        dotClass: 'bg-[#C5221F]',
      };
  }
}

export function getSeverityClass(severity: Severity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-[#FCE8E6] text-[#C5221F] border-[#FAD2CF]';
    case 'HIGH':
      return 'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]';
    case 'MEDIUM':
      return 'bg-[#E8F0FE] text-[#174EA6] border-[#D2E3FC]';
    case 'LOW':
      return 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]';
  }
}

export function getRiskBarClass(score: number): string {
  if (score >= 70) return 'bg-[#D93025]';
  if (score >= 40) return 'bg-[#F9AB00]';
  return 'bg-[#1E8E3E]';
}
