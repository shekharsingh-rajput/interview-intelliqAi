import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import App from './App';

// Recover automatically if a lazy-loaded chunk hash changed after a new deploy
window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#F4EFE6',
            color: '#201B16',
            fontFamily: 'system-ui, sans-serif',
            textAlign: 'center'
          }}
        >
          <div>
            <h1 style={{ fontSize: '24px', marginBottom: '8px' }}>IntelliqAI updated</h1>
            <p style={{ color: '#5B5249', marginBottom: '16px' }}>
              Please refresh the page to load the latest version.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                background: '#B5573B',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '9999px',
                padding: '10px 22px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
