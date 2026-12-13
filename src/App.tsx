import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GrownexaProvider } from './context/GrownexaContext';
import { useGrownexa } from './context/grownexaStore';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { AgentWorkspacePage } from './pages/AgentWorkspacePage';
import { OrchestrationPage } from './pages/OrchestrationPage';
import { DatasetsPage } from './pages/DatasetsPage';
import { WorkflowsPage } from './pages/WorkflowsPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { WebStudioPage } from './pages/WebStudioPage';
import { BrandStudioPage } from './pages/BrandStudioPage';
import { WebsiteAnalyticsPage } from './pages/WebsiteAnalyticsPage';
import { LinguaPage } from './pages/LinguaPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SubscriptionPage } from './pages/SubscriptionPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useGrownexa();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

export function App() {
  return (
    <GrownexaProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/register" element={<AuthPage />} />

          <Route
            path="/onboarding"
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="departments" element={<DepartmentsPage />} />
            <Route path="marketplace" element={<MarketplacePage />} />
            <Route path="agents/:agentId" element={<AgentWorkspacePage />} />
            <Route path="orchestration" element={<OrchestrationPage />} />
            <Route path="datasets" element={<DatasetsPage />} />
            <Route path="workflows" element={<WorkflowsPage />} />
            <Route path="approvals" element={<ApprovalsPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="webstudio" element={<WebStudioPage />} />
            <Route path="brand-studio" element={<BrandStudioPage />} />
            <Route path="website-analytics" element={<WebsiteAnalyticsPage />} />
            <Route path="lingua" element={<LinguaPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="billing" element={<SubscriptionPage />} />
            <Route path="admin" element={<AdminDashboardPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </GrownexaProvider>
  );
}

export default App;
