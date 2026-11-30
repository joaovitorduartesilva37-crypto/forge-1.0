import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { usePwaStore } from './store/usePwaStore';
import './styles/tokens.css';
import './styles/global.css';
import './styles/layout.css';
import './styles/components.css';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    usePwaStore.getState().setUpdateAvailable(updateSW);
  },
  onOfflineReady() {
    usePwaStore.getState().setOfflineReady(true);
  },
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento #root não encontrado no documento.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
