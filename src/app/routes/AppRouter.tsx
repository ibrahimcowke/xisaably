import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { AppShell } from '../../components/layout/AppShell';
import { hasSeenWelcome, WelcomeScreen } from '../../components/onboarding/WelcomeScreen';
import { NotificationPermissionPrompt } from '../../components/onboarding/NotificationPermissionPrompt';
import { LoadingState } from '../../components/ui/Primitives';
import { AiWorkspacePage } from '../../features/ai/AiWorkspacePage';
import { PrivacyPolicyPage } from '../../features/legal/PrivacyPolicyPage';
import { PersonalFinancePage } from '../../features/personal/PersonalFinancePage';
import { WalletSyncIntegration } from '../../walletSync/WalletSyncIntegration';

export function AppRouter() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [showWelcome, setShowWelcome] = useState(() => !hasSeenWelcome());

  useEffect(() => {
    const onOpenWelcome = () => setShowWelcome(true);
    window.addEventListener('hisaably:open-welcome', onOpenWelcome);
    return () => window.removeEventListener('hisaably:open-welcome', onOpenWelcome);
  }, []);

  // Public Privacy Policy route (accessible without auth or Welcome screen for Google Play)
  if (location.pathname === '/privacy') {
    return <PrivacyPolicyPage />;
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6 max-w-4xl mx-auto flex flex-col justify-center">
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <>
      {showWelcome && <WelcomeScreen onComplete={() => setShowWelcome(false)} />}
      <WalletSyncIntegration />
      <NotificationPermissionPrompt />
      <AppShell>
        <Routes>
          <Route path="/" element={<PersonalFinancePage section="home" />} />
          <Route path="/transactions" element={<PersonalFinancePage section="transactions" />} />
          <Route path="/budgets" element={<PersonalFinancePage section="budgets" />} />
          <Route path="/goals" element={<PersonalFinancePage section="goals" />} />
          <Route path="/analytics" element={<PersonalFinancePage section="analytics" />} />
          <Route path="/ai" element={<AiWorkspacePage />} />
          <Route path="/settings" element={<PersonalFinancePage section="settings" />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </>
  );
}
