import { useState } from 'react';
import { Pause, Play } from 'lucide-react';

const HIGHLIGHTS =
  '• Pre-execution risk arbiter for autonomous payout agents   • Memory ON recalls past incidents (INC-090) & compiled policies   • Dual-persona audit: Risk Auditor vs Payments Ops   • Human overrides compile live policies into Policy Registry   • Synthetic data only — zero real funds moved';

export function UpdatesTicker() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="mx-auto w-full max-w-7xl px-6 pt-4">
      <div className="flex items-center overflow-hidden rounded-full border border-[#E0E2E7] bg-white shadow-[0_1px_2px_rgba(60,64,67,0.04)]">
        <span className="shrink-0 border-r border-[#E0E2E7] bg-[#E8F0FE] px-4 py-2 font-mono text-[11px] font-semibold tracking-wide text-[#174EA6]">
          Updates
        </span>

        <div className="min-w-0 flex-1 overflow-hidden px-4 py-1.5 text-xs font-medium text-[#3C4043]">
          <div
            className={`mira-marquee-track gap-12 whitespace-nowrap ${
              paused ? 'mira-marquee-paused' : ''
            }`}
          >
            <span>{HIGHLIGHTS}</span>
            <span aria-hidden="true">{HIGHLIGHTS}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          title={paused ? 'Resume Updates' : 'Pause Updates'}
          aria-label={paused ? 'Resume updates ticker' : 'Pause updates ticker'}
          className="flex shrink-0 items-center justify-center border-l border-[#E0E2E7] bg-[#F8F9FA] px-3.5 py-2 text-[#5F6368] transition hover:bg-[#E8F0FE] hover:text-[#174EA6]"
        >
          {paused ? (
            <Play className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Pause className="h-3.5 w-3.5 fill-current" />
          )}
        </button>
      </div>
    </div>
  );
}
