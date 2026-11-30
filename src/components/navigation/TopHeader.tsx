import { ArrowLeft, Settings } from 'lucide-react';
import { useNavigationStore } from '../../store/useNavigationStore';
import { ForgeEmblem } from '../ui/SplashScreen';

export function TopHeader() {
  const currentRoute = useNavigationStore((s) => s.currentRoute);
  const navigate = useNavigationStore((s) => s.navigate);
  const goBackToPrimary = useNavigationStore((s) => s.goBackToPrimary);

  const isSecondaryRoute =
    currentRoute === 'settings' ||
    currentRoute === 'active-workout' ||
    currentRoute === 'workout-detail' ||
    currentRoute === 'exercise-history';

  return (
    <header className="top-header">
      <div className="top-header-inner">
        {isSecondaryRoute ? (
          <button
            type="button"
            className="icon-btn"
            onClick={goBackToPrimary}
            aria-label="Voltar"
          >
            <ArrowLeft size={20} />
          </button>
        ) : (
          <div className="brand-mark" aria-label="FORGE">
            <div className="brand-emblem">
              <ForgeEmblem size={18} />
            </div>
            <span className="brand-name">FORGE</span>
          </div>
        )}

        <div className="header-actions">
          <button
            type="button"
            className={`icon-btn ${currentRoute === 'settings' ? 'is-active' : ''}`}
            onClick={() =>
              currentRoute === 'settings'
                ? goBackToPrimary()
                : navigate('settings')
            }
            aria-label="Abrir configurações"
            title="Configurações"
          >
            <Settings size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}
