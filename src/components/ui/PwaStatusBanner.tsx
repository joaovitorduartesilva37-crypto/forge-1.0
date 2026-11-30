import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePwaStore } from '../../store/usePwaStore';
import { Button } from './Button';

export function PwaStatusBanner() {
  const isOnline = useOnlineStatus();
  const needRefresh = usePwaStore((s) => s.needRefresh);
  const dismissed = usePwaStore((s) => s.dismissed);
  const isUpdating = usePwaStore((s) => s.isUpdating);
  const applyUpdate = usePwaStore((s) => s.applyUpdate);
  const dismissPrompt = usePwaStore((s) => s.dismissPrompt);

  const showUpdate = needRefresh && !dismissed;

  if (isOnline && !showUpdate) {
    return null;
  }

  return (
    <div className="pwa-banner-stack" role="region" aria-label="Status do aplicativo">
      {!isOnline ? (
        <div className="pwa-offline-pill" role="status" aria-live="polite">
          <WifiOff size={14} aria-hidden="true" />
          <span>Modo offline — seus treinos continuam sendo salvos localmente</span>
        </div>
      ) : null}

      {showUpdate ? (
        <div className="pwa-update-card" role="status" aria-live="polite">
          <div className="pwa-update-text">
            <strong>Nova versão do FORGE disponível</strong>
            <span>Atualize quando terminar sua edição ou treino atual.</span>
          </div>
          <div className="pwa-update-actions">
            <Button
              variant="primary"
              onClick={() => void applyUpdate()}
              disabled={isUpdating}
              style={{ minHeight: 40, padding: '0 14px', fontSize: '0.8125rem' }}
            >
              <RefreshCw size={15} />
              {isUpdating ? 'Atualizando...' : 'Atualizar'}
            </Button>
            <button
              type="button"
              className="icon-btn icon-btn--touch"
              onClick={dismissPrompt}
              aria-label="Dispensar aviso de atualização"
            >
              <X size={17} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
