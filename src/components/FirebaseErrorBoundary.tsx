import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { formatUserFacingFirestoreError } from '../utils/firestoreErrorFormat';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const message = formatUserFacingFirestoreError(error, 'Terjadi kesalahan aplikasi.');
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-tp-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-tp-surface rounded-2xl border border-tp-danger-border p-6 space-y-4">
            <div className="flex items-center gap-3 text-tp-danger-text">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="font-display text-lg font-extrabold">Gangguan Koneksi / Izin Data</h1>
            </div>
            <p className="text-sm text-tp-muted leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Muat Ulang Tampilan</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
