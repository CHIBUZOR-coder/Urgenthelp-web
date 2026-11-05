import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { CURRENT_JOB } from '@/mocks/helperJobs';

export function HelperOfferSent() {
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => navigate('/helper/job-won'), 2600);
    return () => clearTimeout(t);
  }, [navigate]);

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
        <motion.div
          className="w-24 h-24 rounded-full bg-[#EDF2FC] flex items-center justify-center"
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Send className="w-10 h-10 text-brand" />
        </motion.div>
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink mt-5">
          Waiting for {CURRENT_JOB.customerName.split(' ')[0]}
        </h1>
        <p className="text-ink-soft text-base mt-2 max-w-xs">
          We've sent your offer. You'll be notified the moment they respond.
        </p>

        <button onClick={() => navigate('/helper/not-chosen')} className="text-ink-soft font-semibold text-sm mt-auto pb-8 pt-8">
          See what happens if they go another way
        </button>
      </div>
    </FlowScreenShell>
  );
}
