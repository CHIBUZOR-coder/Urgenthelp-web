import { useNavigate } from 'react-router-dom';
import { MapPin, ChevronRight, MessageCircle, ArrowRight } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { CURRENT_JOB } from '@/mocks/helperJobs';
import { THIS_WEEK_TOTAL } from '@/mocks/helperEarnings';

export function HelperHome() {
  const navigate = useNavigate();
  const { online, setOnline, primaryArea, displayName } = useHelperJob();
  const { fullName, profilePhotoUrl } = useAuth();
  const helperFirst = (fullName || displayName || 'Adaeze Okafor').split(' ')[0];

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-6 max-w-5xl">
        <div className="flex items-center gap-3">
          <img
            src={profilePhotoUrl || '/figma/helper-adaeze-square.png'}
            alt=""
            className="w-11 h-11 rounded-full object-cover shrink-0"
          />
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-lg text-ink truncate">Good morning, {helperFirst}</h1>
            <button className="flex items-center gap-1 text-ink-soft text-sm mt-0.5">
              <MapPin className="w-3.5 h-3.5" />
              {primaryArea}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            onClick={() => navigate('/helper/messages')}
            aria-label="Messages"
            className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 flex items-center justify-between mt-6">
          <div>
            <div className="font-semibold text-ink text-base">{online ? "You're online" : "You're offline"}</div>
            <div className="text-ink-soft text-sm mt-0.5">{online ? 'Receiving job offers nearby' : 'Go online to start receiving jobs'}</div>
          </div>
          <button
            type="button"
            onClick={() => setOnline(!online)}
            className={`w-[52px] h-8 rounded-full flex items-center px-[3px] shrink-0 transition ${
              online ? 'bg-brand justify-end' : 'bg-line justify-start'
            }`}
          >
            <span className="w-[26px] h-[26px] rounded-full bg-white" />
          </button>
        </div>

        <div className="mt-4 bg-brand rounded-card-lg p-5">
          <span className="text-white/80 text-sm">This week's earnings</span>
          <div className="font-display font-semibold text-[32px] text-white mt-1">₦{THIS_WEEK_TOTAL.toLocaleString()}</div>
          <button onClick={() => navigate('/helper/earnings')} className="mt-3 text-white font-semibold text-sm flex items-center gap-1">
            View earnings
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between mt-7">
          <h2 className="font-display font-semibold text-lg text-ink">New job nearby</h2>
        </div>
        <button
          onClick={() => navigate('/helper/job-request')}
          className="mt-3 bg-panel border-2 border-brand rounded-card-lg p-4 flex items-center gap-3 w-full text-left max-w-md"
        >
          <img src={CURRENT_JOB.customerAvatar} alt="" className="w-14 h-14 rounded-full object-cover shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-ink text-base truncate">{CURRENT_JOB.serviceName}</div>
            <div className="text-ink-soft text-sm">{CURRENT_JOB.distanceKm} km · {CURRENT_JOB.when}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display font-semibold text-base text-ink">{CURRENT_JOB.priceRangeLabel}</div>
            <div className="text-brand text-xs font-bold">View</div>
          </div>
        </button>
      </div>
    </AppShell>
  );
}
