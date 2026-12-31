import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('[UrgentHelp] Unhandled render error', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="font-display font-semibold text-xl text-ink">Something went wrong</h1>
          <p className="text-ink-soft text-sm max-w-sm">
            We hit an unexpected error. Try reloading the page, and let us know if it keeps happening.
          </p>
          <button onClick={() => window.location.reload()} className="btn btn-primary px-6">
            Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
