import { Outlet } from 'react-router-dom';

// BookingRequestProvider now lives app-wide (see src/App.tsx) — top-level
// routes outside /request/* (e.g. Bookings.tsx) read this state too, and
// scoping it to only this layout meant leaving and re-entering the wizard
// reset it, and visiting those other routes without going through /request/*
// first crashed outright.
export function RequestWizardLayout() {
  return <Outlet />;
}
