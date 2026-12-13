import React from 'react';
import ReactDOM from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Toaster } from 'sonner';
import './styles/tokens.css';
import './styles/global.css';
import { FinanceStoreProvider } from './hooks/useFinanceStore.tsx';
import { App } from './App.tsx';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider delayDuration={350} skipDelayDuration={250}>
          <FinanceStoreProvider>
            <App />
            <Toaster richColors closeButton position="bottom-right" />
          </FinanceStoreProvider>
        </Tooltip.Provider>
      </MotionConfig>
    </ErrorBoundary>
  </React.StrictMode>
);
