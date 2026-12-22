import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Last line of defence: a rendering error anywhere below shows a recoverable message instead of a blank page, and is logged
 * to the console with its component stack. Reload starts the app again; Go to Home leaves the page that failed.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Bold IDP] Unhandled rendering error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" style={{ maxWidth: 560, margin: '80px auto', padding: 24, border: '1px solid #fecdca', background: '#fef3f2', borderRadius: 12, fontFamily: 'inherit' }}>
        <h1 style={{ fontSize: 20, margin: '0 0 8px' }}>Something went wrong</h1>
        <p style={{ margin: '0 0 16px', color: '#475467' }}>This page could not be shown. Your work that was already saved is safe.</p>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="secondary-button" onClick={() => window.location.reload()}>Reload</button>
          <button type="button" className="secondary-button" onClick={() => { window.location.href = '/'; }}>Go to Home</button>
        </div>
      </div>
    );
  }
}
