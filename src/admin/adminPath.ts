// Non-guessable base path for the admin console, so it doesn't sit at the
// obvious /admin/* that scanners and bots probe by default. This is layered
// on top of (not a substitute for) the real access control: the login form
// and the backend's role === 'admin' check. Rotate this value if it ever
// leaks, and update the one place it's mounted in src/router.tsx.
export const ADMIN_BASE = '/ops-oksptnrl';
