import { Settings } from 'lucide-react';
import { useNavigationStore } from '../../store/useNavigationStore';
import { ForgeEmblem } from '../ui/SplashScreen';
import { PRIMARY_NAV_ITEMS } from './navItems';

export function SidebarNav() {
  const currentRoute = useNavigationStore((s) => s.currentRoute);
  const navigate = useNavigationStore((s) => s.navigate);

  return (
    <aside className="sidebar-nav" aria-label="Navegação lateral">
      <div>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <div className="brand-emblem">
              <ForgeEmblem size={18} />
            </div>
            <span className="brand-name">FORGE</span>
          </div>
        </div>

        <nav className="sidebar-list">
          {PRIMARY_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive =
              currentRoute === id ||
              (currentRoute === 'active-workout' && id === 'workout') ||
              ((currentRoute === 'workout-detail' ||
                currentRoute === 'exercise-history') &&
                id === 'history');
            return (
              <button
                key={id}
                type="button"
                className={`sidebar-item ${isActive ? 'is-active' : ''}`}
                onClick={() => navigate(id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={19} strokeWidth={isActive ? 2.2 : 1.85} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          className={`sidebar-item ${currentRoute === 'settings' ? 'is-active' : ''}`}
          onClick={() => navigate('settings')}
          aria-current={currentRoute === 'settings' ? 'page' : undefined}
        >
          <Settings size={19} />
          <span>Configurações</span>
        </button>
      </div>
    </aside>
  );
}
