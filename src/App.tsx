import { lazy, Suspense } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './components/ui/Button';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { PwaStatusBanner } from './components/ui/PwaStatusBanner';
import { SplashScreen } from './components/ui/SplashScreen';
import { useAppInit } from './hooks/useAppInit';
import { AppShell } from './layouts/AppShell';
import { ActiveWorkoutPage } from './pages/ActiveWorkoutPage';
import { ExerciseHistoryPage } from './pages/ExerciseHistoryPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { RoutinesPage } from './pages/RoutinesPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkoutDetailPage } from './pages/WorkoutDetailPage';
import { WorkoutPage } from './pages/WorkoutPage';
import { useNavigationStore } from './store/useNavigationStore';

const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((mod) => ({
    default: mod.AnalyticsPage,
  }))
);

function RouteView() {
  const currentRoute = useNavigationStore((s) => s.currentRoute);

  switch (currentRoute) {
    case 'home':
      return <HomePage />;
    case 'workout':
      return <WorkoutPage />;
    case 'routines':
      return <RoutinesPage />;
    case 'history':
      return <HistoryPage />;
    case 'workout-detail':
      return <WorkoutDetailPage />;
    case 'exercise-history':
      return <ExerciseHistoryPage />;
    case 'analytics':
      return (
        <Suspense
          fallback={
            <div className="loading-state" role="status" aria-live="polite">
              Carregando análises...
            </div>
          }
        >
          <AnalyticsPage />
        </Suspense>
      );
    case 'settings':
      return <SettingsPage />;
    case 'active-workout':
      return <ActiveWorkoutPage />;
    default:
      return <HomePage />;
  }
}

export function App() {
  const { ready, dbReady, error, retry } = useAppInit();

  if (!ready) {
    return <SplashScreen />;
  }

  if (!dbReady && error) {
    return (
      <div className="splash-screen" role="alert">
        <div className="empty-state-icon" aria-hidden="true">
          <AlertTriangle size={24} color="#f87171" />
        </div>
        <h1 className="page-title" style={{ textAlign: 'center' }}>
          Erro no armazenamento local
        </h1>
        <p className="empty-state-description">{error}</p>
        <Button variant="primary" onClick={retry}>
          <RotateCcw size={17} />
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <AppShell>
        <PwaStatusBanner />
        <RouteView />
      </AppShell>
    </ErrorBoundary>
  );
}

export default App;
