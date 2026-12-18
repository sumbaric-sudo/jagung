import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary.tsx';
import { GoogleMapsProvider } from './components/GoogleMapsProvider.tsx';
import { FirebaseProvider } from './firebase/FirebaseContext.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({ immediate: true });
  } else {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      void caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  }
}

// Tier 1 Google Maps Platform quota/auth failure listener
declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

function notifyGmpQuotaExceeded() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    notifyGmpQuotaExceeded();
  }
};

window.gm_authFailure = () => {
  notifyGmpQuotaExceeded();
};

createRoot(document.getElementById('root')!).render(
  <FirebaseErrorBoundary>
    <FirebaseProvider>
      <GoogleMapsProvider>
        <App />
      </GoogleMapsProvider>
    </FirebaseProvider>
  </FirebaseErrorBoundary>
);
