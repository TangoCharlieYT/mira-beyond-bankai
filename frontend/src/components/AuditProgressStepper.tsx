import { useEffect, useState } from 'react';
import { Brain, Check, Scale, Split } from 'lucide-react';

interface AuditProgressStepperProps {
  memoryEnabled: boolean;
}

const STEPS = [
  { label: 'Recalling Memory', Icon: Brain },
  { label: 'Risk Auditor vs Payments Ops', Icon: Scale },
  { label: 'Computing Split Decision', Icon: Split },
] as const;

export function AuditProgressStepper({ memoryEnabled }: AuditProgressStepperProps) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    setActiveStep(0);
    const id = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % STEPS.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section
      className="g-panel px-5 py-3.5"
      aria-live="polite"
      aria-label="Audit progress"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E8ECF2]">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F]">
          <span className="h-2 w-2 rounded-full bg-[#1A73E8] animate-pulse" />
          <span>Running {memoryEnabled ? 'Memory ON' : 'stateless Memory OFF'} audit…</span>
        </div>
        <span className="text-[10px] font-medium text-[#5F6368] tabular-nums">
          Step {activeStep + 1} of {STEPS.length}
        </span>
      </div>

      <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        {STEPS.map(({ label, Icon }, idx) => {
          const isActive = idx === activeStep;
          const isDone = idx < activeStep;
          return (
            <li
              key={label}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-all duration-300 ${
                isActive
                  ? 'border-[#D2E3FC] bg-[#E8F0FE]/70 font-semibold text-[#174EA6]'
                  : isDone
                    ? 'border-[#CEEAD6] bg-[#E6F4EA]/60 font-medium text-[#137333]'
                    : 'border-[#E8ECF2] bg-[#F6F8FC] font-medium text-[#5F6368]'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] transition-colors duration-300 ${
                  isActive
                    ? 'bg-[#1A73E8] text-white animate-pulse'
                    : isDone
                      ? 'bg-[#1E8E3E] text-white'
                      : 'bg-white text-[#5F6368] border border-[#DADCE0]'
                }`}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Icon className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="truncate">{label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
