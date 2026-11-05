import { Outlet } from 'react-router-dom';
import { HelperJobProvider } from '@/context/HelperJobContext';

export function HelperLayout() {
  return (
    <HelperJobProvider>
      <Outlet />
    </HelperJobProvider>
  );
}
