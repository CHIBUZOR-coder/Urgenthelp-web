import { Outlet } from 'react-router-dom';
import { HelperJobProvider } from '@/context/HelperJobContext';
import { HelperPendingJobProvider } from '@/context/HelperPendingJobContext';
import { IncomingJobBanner } from '@/components/helper/IncomingJobBanner';

export function HelperLayout() {
  return (
    <HelperJobProvider>
      <HelperPendingJobProvider>
        <IncomingJobBanner />
        <Outlet />
      </HelperPendingJobProvider>
    </HelperJobProvider>
  );
}
