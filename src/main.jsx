import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '@/app/App';
import { ConfirmProvider } from '@/app/ConfirmContext';
import { LangProvider } from '@/app/LangContext';
import { PreferencesProvider } from '@/app/PreferencesContext';
import { ToastProvider } from '@/app/ToastContext';
import { AuthProvider } from '@/features/auth/AuthContext';
import { loadPublicAssets } from '@/lib/assets';
import './index.css';

loadPublicAssets();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <LangProvider>
        <PreferencesProvider>
          <ToastProvider>
            <ConfirmProvider>
              <AuthProvider>
                <App />
              </AuthProvider>
            </ConfirmProvider>
          </ToastProvider>
        </PreferencesProvider>
      </LangProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
