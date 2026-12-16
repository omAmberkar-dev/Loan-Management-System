import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
// The app font, as in the reference UI.
import '@fontsource-variable/space-grotesk';
import App from './App';
import AuthProvider from './auth/AuthProvider';
import './index.css';
import { applyTheme, getTheme } from './utils/theme';

// Before the first render, so a night-theme user never sees a flash of the day theme.
applyTheme(getTheme());

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
