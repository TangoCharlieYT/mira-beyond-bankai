import { Loader2, Radio, RotateCcw } from 'lucide-react';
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
    <header className="sticky top-0 z-30 border-b border-[#E0E2E7] bg-white/95 shadow-[0_1px_2px_rgba(60,64,67,0.04)] backdrop-blur">
      {/* Subtle 3px Google 4-color accent strip */}
      <div
        className="h-[3px] w-full"
        style={{
          background:
            'linear-gradient(90deg, #4285F4 0% 25%, #EA4335 25% 50%, #FBBC05 50% 75%, #34A853 75% 100%)',
        }}
        aria-hidden="true"
      />

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
        {/* Free-standing logo + BHU-DARPAN 3-line bilingual lockup */}
        <div className="group flex min-w-0 items-center gap-4">
          <img
            src="/favicon.png"
            alt="MIRA emblem"
            className="h-12 w-auto shrink-0 object-contain transition-transform duration-200 group-hover:scale-105 sm:h-14"
          />

          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5F6368] sm:text-[11px]">
              PRE-EXECUTION RISK ARBITER • ADVISORY PROTOTYPE
            </div>
            <h1 className="mira-brand my-0.5 leading-none">
              <span className="flex items-center gap-2.5 leading-none">
                <span className="text-lg font-bold leading-none text-[#202124] sm:text-xl">
                  मीरा
                </span>
                <span
                  className="h-6 w-[2px] shrink-0 rounded-full bg-[#DADCE0] sm:h-7"
                  aria-hidden="true"
                />
                <span className="text-2xl font-extrabold leading-none tracking-tight sm:text-3xl">
                  <span className="text-[#4285F4]">M</span>
                  <span className="text-[#EA4335]">I</span>
                  <span className="text-[#F9AB00]">R</span>
                  <span className="text-[#34A853]">A</span>
                </span>
              </span>
            </h1>
            <p className="truncate text-xs font-medium text-[#5F6368]">
              Memory-Informed Risk Arbiter · The memory before money moves
            </p>
          </div>
        </div>

        {/* Right-aligned status pills & Reset Demo */}
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              isOnline
                ? 'border-[#CEEAD6] bg-[#E6F4EA] text-[#137333]'
                : healthError
                  ? 'border-[#FAD2CF] bg-[#FCE8E6] text-[#C5221F]'
                  : 'border-[#FEEFC3] bg-[#FEF7E0] text-[#B06000]'
            }`}
            title={healthError ?? (isOnline ? 'Connected to MIRA API' : 'Checking API status')}
          >
            <Radio
              className={`h-3 w-3 ${isOnline ? 'animate-pulse text-[#137333]' : ''}`}
            />
            <span className="font-mono text-[10px] font-bold tracking-tight">
              {isOnline ? 'API OK' : healthError ? 'OFFLINE' : 'CONNECTING'}
            </span>
          </div>

          {health && (
            <div className="hidden items-center gap-2 rounded-full border border-[#E0E2E7] bg-[#F8F9FA] px-3 py-1 font-mono text-[10px] font-semibold text-[#5F6368] tabular-nums md:inline-flex">
              <span>{health.seeded_incidents} incidents</span>
              <span className="text-[#DADCE0]">|</span>
              <span>{health.active_policies} policies</span>
            </div>
          )}

          <button
            type="button"
            onClick={onReset}
            disabled={isResetting}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E0E2E7] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#3C4043] transition hover:border-[#D2E3FC] hover:bg-[#E8F0FE] hover:text-[#174EA6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isResetting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1A73E8]" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            <span>Reset Demo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
