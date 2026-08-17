
// Intercept QuotaExceededError on localStorage
const originalSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function(key, value) {
  try {
    originalSetItem.apply(this, [key, value]);
  } catch (e: any) {
    if (e.name === 'QuotaExceededError' || e.message?.includes('quota') || e.message?.includes('Quota')) {
      console.error('LocalStorage Quota Exceeded when setting key:', key);
      window.dispatchEvent(new CustomEvent('storage-quota-exceeded', { detail: { key } }));
    } else {
      throw e;
    }
  }
};

window.onerror = function(msg, src, line, col, error) { 
  console.error("Global Error:", msg, error); 
  console.log("suppressed"); //(()=>console.log(msg)); 
}; 

window.onunhandledrejection = function(e) { 
  const reasonStr = e.reason ? (e.reason.message || String(e.reason)) : "Unknown";
  if (reasonStr.includes("WebSocket closed without opened")) return; // suppress benign Vite HMR error
  console.error("Unhandled Promise Rejection:", e.reason); 
  console.log("suppressed"); //(console.error); 
};

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';

try {
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.startsWith('emr_patient_') || key.startsWith('clinic_backup_mr_'))) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach(key => localStorage.removeItem(key));
  console.log('Cleaned up ' + keysToRemove.length + ' stale EMR records from localStorage.');
} catch (e) {
  console.error('Error cleaning up localStorage', e);
}

import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>,
);
