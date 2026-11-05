import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Calendar, MapPin } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { CURRENT_JOB } from '@/mocks/helperJobs';

export function HelperJobWon() {
  const navigate = useNavigate();

  return (
    <FlowScreenShell>
      <div className="flex-1 flex flex-col bg-brand px-5 md:px-8 pt-6">
        <div className="flex flex-col items-center text-center pt-6">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="w-[88px] h-[88px] rounded-full bg-white flex items-center justify-center"
          >
            <Check className="w-11 h-11 text-brand" />
          </motion.div>
          <h1 className="font-display font-semibold text-[36px] leading-[40px] tracking-[-0.0375em] text-white mt-4">
            {CURRENT_JOB.customerName.split(' ')[0]} chose you
          </h1>
          <p className="text-white/85 text-base mt-2 max-w-xs">Head over when you're ready.</p>
        </div>

        <div className="bg-white rounded-card-lg p-4 mt-6">
          <div className="flex items-center gap-3 py-3 border-b border-line">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-brand" />
            </span>
            <div>
              <div className="font-semibold text-ink text-sm">{CURRENT_JOB.when}</div>
              <div className="text-ink-soft text-sm">{CURRENT_JOB.serviceName}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-brand" />
            </span>
            <div>
              <div className="font-semibold text-ink text-sm">{CURRENT_JOB.address}</div>
              <div className="text-ink-soft text-sm">₦{CURRENT_JOB.priceOffered.toLocaleString()} for this job</div>
            </div>
          </div>
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={() => navigate('/helper/navigate')} className="btn btn-primary w-full !bg-white !text-brand">
            Navigate there
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
