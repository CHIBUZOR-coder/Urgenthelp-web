import { useNavigate } from 'react-router-dom';
import { Sparkles, Briefcase, ArrowRight } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useAuthSetup } from '@/context/AuthSetupContext';

const ROLES = [
  {
    role: 'customer' as const,
    icon: Sparkles,
    title: 'I need help',
    desc: 'Book trusted cleaners, plumbers and electricians near you.',
    to: '/onboarding',
    demoTo: '/home',
    demoLabel: 'Demo customer account',
  },
  {
    role: 'helper' as const,
    icon: Briefcase,
    title: 'I want to earn',
    desc: 'Pick up jobs near you and get paid fast, on your schedule.',
    to: '/helper/onboarding',
    demoTo: '/helper/home',
    demoLabel: 'Demo helper account',
  },
];

export function ChooseRole() {
  const navigate = useNavigate();
  const { setRole } = useAuthSetup();

  return (
    <FlowScreenShell title="One app, two ways in" subtitle="Get help when you need it, or earn money giving it.">
      <div className="px-5 md:px-8 pt-8 flex-1 flex flex-col">
        <div className="w-[52px] h-[52px] rounded-2xl bg-brand flex items-center justify-center text-white font-black font-display text-lg">
          UH
        </div>
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink mt-6">
          How do you want to use Urgent Help?
        </h1>
        <p className="text-ink-soft text-base mt-2">You can switch anytime from your account settings.</p>

        <div className="flex flex-col gap-3 mt-6">
          {ROLES.map((r) => (
            <button
              key={r.title}
              type="button"
              onClick={() => {
                setRole(r.role);
                navigate(r.to);
              }}
              className="flex items-center gap-4 p-4 rounded-card-lg border border-line bg-panel text-left"
            >
              <span className="w-12 h-12 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
                <r.icon className="w-6 h-6 text-brand" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-ink text-base">{r.title}</span>
                <span className="block text-ink-soft text-sm mt-0.5">{r.desc}</span>
              </span>
              <ArrowRight className="w-5 h-5 text-ink-faint shrink-0" />
            </button>
          ))}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <p className="text-center text-xs text-ink-faint mb-3">Just exploring? Jump straight into a demo account</p>
          <div className="flex gap-2.5">
            {ROLES.map((r) => (
              <button key={r.demoTo} type="button" onClick={() => navigate(r.demoTo)} className="btn btn-ghost flex-1 text-sm px-2">
                {r.demoLabel}
              </button>
            ))}
          </div>
        </div>
      </div>
    </FlowScreenShell>
  );
}
