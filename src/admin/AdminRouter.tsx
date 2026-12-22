import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminAuthProvider } from './AdminAuthContext';
import { AdminLayout } from './AdminLayout';
import { AdminLogin } from './screens/Login';
import { AdminOverview } from './screens/Overview';
import { AdminUsers } from './screens/Users';
import { AdminUserDetail } from './screens/UserDetail';
import { AdminVerifications } from './screens/Verifications';
import { AdminCategories } from './screens/Categories';
import { AdminBookings } from './screens/Bookings';
import { AdminDisputes } from './screens/Disputes';

// Mounted at /admin/* via React.lazy() in the main router (see src/router.tsx)
// so none of this — including AdminAuthProvider — loads into the regular
// customer/helper bundle.
export default function AdminRouter() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLogin />} />
        <Route element={<AdminLayout />}>
          <Route path="overview" element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="users/:userId" element={<AdminUserDetail />} />
          <Route path="verifications" element={<AdminVerifications />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="disputes" element={<AdminDisputes />} />
          <Route index element={<Navigate to="overview" replace />} />
        </Route>
      </Routes>
    </AdminAuthProvider>
  );
}
