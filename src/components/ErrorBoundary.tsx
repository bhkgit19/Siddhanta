import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Siddhanta ErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg-subtle)] flex items-center justify-center p-8">
          <div className="max-w-lg w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8">
            <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Workbench Recovery
            </h1>
            <p className="mt-3 text-sm text-[var(--text-muted)] leading-relaxed">
              Siddhanta encountered an unexpected issue while rendering this view. Your saved
              vault records remain unaffected.
            </p>
            <p className="mt-4 font-mono text-xs text-[var(--tone-danger)] bg-[var(--bg-elevated)] p-3 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2 text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              Reload Workbench
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
