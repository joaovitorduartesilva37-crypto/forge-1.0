import type { ReactNode } from 'react';
import { BottomNav } from '../components/navigation/BottomNav';
import { SidebarNav } from '../components/navigation/SidebarNav';
import { TopHeader } from '../components/navigation/TopHeader';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="app-shell">
      <div className="app-body">
        <SidebarNav />
        <div className="app-main-column">
          <TopHeader />
          <main className="page-container">{children}</main>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
