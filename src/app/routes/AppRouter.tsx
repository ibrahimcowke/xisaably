import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { AppShell } from '../../components/layout/AppShell';
import { LoadingState } from '../../components/ui/Primitives';
import { CashbookAccountsPage } from '../../features/accounts/CashbookAccountsPage';
import { ChecksDepositsPage } from '../../features/accounts/ChecksDepositsPage';
import { CapitalPage } from '../../features/capital/CapitalPage';
import { CustomersPage } from '../../features/customers/CustomersPage';
import { DashboardPage } from '../../features/dashboard/DashboardPage';
import { ExpensesPage } from '../../features/expenses/ExpensesPage';
import { InventoryPage } from '../../features/inventory/InventoryPage';
import { CustomerPortalPage } from '../../features/portal/CustomerPortalPage';
import { PurchasesPage } from '../../features/purchases/PurchasesPage';
import { ReceivablesPayablesPage } from '../../features/reports/ReceivablesPayablesPage';
import { ReportsPage } from '../../features/reports/ReportsPage';
import { SalesPage } from '../../features/sales/SalesPage';
import { AuditLogPage, MorePage, SettingsPage } from '../../features/settings/AuditMoreSettingsPage';
import { VendorsPage } from '../../features/vendors/VendorsPage';

export function AppRouter() {
  const { user, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6 max-w-4xl mx-auto flex flex-col justify-center">
        <LoadingState rows={5} />
      </div>
    );
  }

  if (user.role === 'customer') {
    return (
      <AppShell>
        <Routes>
          <Route path="/portal" element={<CustomerPortalPage section="home" />} />
          <Route path="/portal/purchases" element={<CustomerPortalPage section="purchases" />} />
          <Route path="/portal/payments" element={<CustomerPortalPage section="payments" />} />
          <Route path="/portal/statement" element={<CustomerPortalPage section="statement" />} />
          <Route path="/portal/profile" element={<CustomerPortalPage section="profile" />} />
          <Route path="*" element={<Navigate to="/portal" replace />} />
        </Routes>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/sales" element={<SalesPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/more" element={<MorePage />} />
        <Route path="/purchases" element={<PurchasesPage />} />
        <Route path="/vendors" element={<VendorsPage />} />
        <Route path="/expenses" element={<ExpensesPage />} />
        <Route path="/cashbook" element={<CashbookAccountsPage mode="cashbook" />} />
        <Route path="/accounts" element={<CashbookAccountsPage mode="accounts" />} />
        <Route path="/checks" element={<ChecksDepositsPage />} />
        <Route path="/receivables" element={<ReceivablesPayablesPage mode="receivables" />} />
        <Route path="/payables" element={<ReceivablesPayablesPage mode="payables" />} />
        <Route path="/capital" element={<CapitalPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/audit" element={<AuditLogPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
