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
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8FB] px-6">
          <div className="max-w-lg w-full bg-white border border-neutral-200 rounded-2xl p-8">
            <h2 className="font-display text-2xl font-semibold text-[#1A1421]">
              Terjadi Kendala Aplikasi
            </h2>
            <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
              Sistem menangkap kesalahan saat memproses data. Silakan muat ulang halaman untuk melanjutkan.
            </p>
            <pre className="mt-4 p-3 rounded-lg bg-neutral-100 text-xs font-mono text-neutral-700 overflow-x-auto">
              {this.state.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] transition-colors cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
