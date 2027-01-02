import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A1628] text-[#F8FAFC] flex items-center justify-center px-6">
          <div className="max-w-lg w-full border border-white/15 bg-[#1a2847] p-8">
            <h1 className="font-display text-2xl font-semibold text-white mb-3">
              Something interrupted this page
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              We encountered an error while loading this section. You can return to the homepage or reload the page.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-medium hover:bg-[#E879F9] transition-colors cursor-pointer"
              >
                Return Home
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
