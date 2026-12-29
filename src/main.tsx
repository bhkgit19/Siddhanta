import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ExperienceModeProvider } from './utils/experienceMode.tsx';
import { I18nProvider } from './i18n/I18nContext.tsx';
import './index.css';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <I18nProvider>
      <ExperienceModeProvider>
        <App />
      </ExperienceModeProvider>
    </I18nProvider>
  </ErrorBoundary>,
);
