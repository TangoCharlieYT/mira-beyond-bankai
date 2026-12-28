import { RotateCcw, ShieldCheck, Loader2 } from 'lucide-react';
import type { HealthResponse } from '../api';

interface HeaderProps {
  health: HealthResponse | null;
  healthError: string | null;
  isResetting: boolean;
  onReset: () => void;
}

export function Header({ health, healthError, isResetting, onReset }: HeaderProps) {
  const isOnline = health?.status === 'ok';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 text-white">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-slate-900">MIRA</h1>
              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-600">
                Advisory
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Memory-Informed Risk Arbiter · The memory before money moves
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : healthError
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
            title={healthError ?? (isOnline ? 'Connected to MIRA API' : 'Checking API status')}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline ? 'bg-emerald-500' : healthError ? 'bg-rose-500' : 'bg-slate-400'
              }`}
            />
            <span className="font-mono text-[11px]">
              {isOnline ? 'API OK' : healthError ? 'API OFFLINE' : 'CONNECTING'}
            </span>
          </div>

          {health && (
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-600 md:inline-flex">
              <span>{health.seeded_incidents} incidents</span>
              <span className="text-slate-300">|</span>
              <span>{health.active_policies} active policies</span>
            </div>
          )}

          <button
            type="button"
            onClick={onReset}
            disabled={isResetting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isResetting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
            )}
            <span>Reset Demo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
