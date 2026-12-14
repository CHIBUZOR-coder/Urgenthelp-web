import { Outlet } from 'react-router-dom';
import { HelperJobProvider } from '@/context/HelperJobContext';
import { HelperPendingJobProvider } from '@/context/HelperPendingJobContext';

export function HelperLayout() {
  return (
    <HelperJobProvider>
      <HelperPendingJobProvider>
        <Outlet />
      </HelperPendingJobProvider>
    </HelperJobProvider>
  );
}
