import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { AppShell } from '../../components/layout/AppShell';
import { LoadingState } from '../../components/ui/Primitives';
import { PersonalFinancePage } from '../../features/personal/PersonalFinancePage';

export function AppRouter() {
  const { user, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6 max-w-4xl mx-auto flex flex-col justify-center">
        <LoadingState rows={5} />
      </div>
    );
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<PersonalFinancePage section="home" />} />
        <Route path="/transactions" element={<PersonalFinancePage section="transactions" />} />
        <Route path="/budgets" element={<PersonalFinancePage section="budgets" />} />
        <Route path="/goals" element={<PersonalFinancePage section="goals" />} />
        <Route path="/analytics" element={<PersonalFinancePage section="analytics" />} />
        <Route path="/settings" element={<PersonalFinancePage section="settings" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
