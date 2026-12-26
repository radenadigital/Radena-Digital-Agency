import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let msg = 'Terjadi kesalahan pada tampilan aplikasi.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        msg = parsed.error.includes('Missing or insufficient permissions')
          ? 'Akses data dibatasi. Silakan masuk dengan akun yang memiliki izin.'
          : parsed.error;
      }
    } catch {
      if (error.message) msg = error.message;
    }
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#D9E1EC] p-8 text-center">
            <div className="triad-rule w-20 mx-auto mb-5" aria-hidden="true" />
            <h1 className="font-serif text-2xl text-[#0F2242] mb-3">Tampilan Perlu Dimuat Ulang</h1>
            <p className="text-sm text-[#334155] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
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
