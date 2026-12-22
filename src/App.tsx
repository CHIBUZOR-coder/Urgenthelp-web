import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { AuthSetupProvider } from './context/AuthSetupContext';
import { AuthProvider } from './context/AuthContext';
import { BookingRequestProvider } from './context/BookingRequestContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InstallAppBanner } from './components/InstallAppBanner';
import { InstallPromptProvider } from './context/InstallPromptContext';

export default function App() {
  return (
    <ErrorBoundary>
      {/* Outside AuthProvider/BookingRequestProvider deliberately — install
          is a device-level concern, not tied to a logged-in session or a
          booking in progress. Wraps the router too, since the dedicated
          /install-app settings screen reads this same context. */}
      <InstallPromptProvider>
        <AuthProvider>
          <NotificationsProvider>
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
          </NotificationsProvider>
        </AuthProvider>
        <InstallAppBanner />
      </InstallPromptProvider>
    </ErrorBoundary>
  );
}
