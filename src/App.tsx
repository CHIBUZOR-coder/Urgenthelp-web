import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { AuthSetupProvider } from './context/AuthSetupContext';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AuthSetupProvider>
          <RouterProvider router={router} />
        </AuthSetupProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
