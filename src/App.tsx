import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { AuthSetupProvider } from './context/AuthSetupContext';
import { AuthProvider } from './context/AuthContext';
import { BookingRequestProvider } from './context/BookingRequestContext';
import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AuthSetupProvider>
          {/* App-wide, not just /request/* — top-level routes like
              src/screens/account/Bookings.tsx also read booking-request
              state (e.g. to open a booking's tracking screen), and need the
              provider mounted even when they're reached without ever
              entering the request wizard. */}
          <BookingRequestProvider>
            <RouterProvider router={router} />
          </BookingRequestProvider>
        </AuthSetupProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
