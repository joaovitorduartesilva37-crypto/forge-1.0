import { useNavigationStore } from '../../store/useNavigationStore';
import { PRIMARY_NAV_ITEMS } from './navItems';

export function BottomNav() {
  const currentRoute = useNavigationStore((s) => s.currentRoute);
  const lastPrimaryTab = useNavigationStore((s) => s.lastPrimaryTab);
  const navigate = useNavigationStore((s) => s.navigate);

  const activeTab =
    currentRoute === 'active-workout'
      ? 'workout'
      : currentRoute === 'workout-detail' ||
          currentRoute === 'exercise-history'
        ? 'history'
        : currentRoute === 'settings'
          ? lastPrimaryTab
          : currentRoute;

  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {PRIMARY_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            className={`bottom-nav-item ${isActive ? 'is-active' : ''}`}
            onClick={() => navigate(id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={21} strokeWidth={isActive ? 2.25 : 1.85} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
