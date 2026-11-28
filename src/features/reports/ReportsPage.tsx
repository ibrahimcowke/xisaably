import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { StatementPreview } from '../../components/financial/StatementPreview';
import { Button, FinancialCard, MetricCard, PageHeader, StatusBadge } from '../../components/ui/Primitives';
import { getFinancialPosition } from '../../lib/accounting/balance-sheet';
import { calculateCashFlow } from '../../lib/accounting/cashflow';
import {
  getBestSellingProducts,
  getInventoryValuationList,
  getLowStockProducts,
} from '../../lib/accounting/inventory';
import { getVendorStatement, getVendorSummary } from '../../lib/accounting/payables';
import { getProfitAndLossComparison } from '../../lib/accounting/profit';
import { getCustomerStatement, getCustomerSummary } from '../../lib/accounting/receivables';
import { formatDisplayDate, getPresetDateRange } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits } from '../../lib/formatting/money';
import { exportToCSV, exportToExcel, triggerPrintPDF } from '../../services/exports/exportService';

type ReportTab = 'pnl' | 'cashflow' | 'position' | 'customers' | 'vendors' | 'products' | 'ledger';

export function ReportsPage() {
  const { activeBusiness } = useAuth();
  const { t } = useI18n();
  const { accounts, customers, vendors, products, stockMovements, transactions, journalEntries } =
    useWorkspace();

  const [tab, setTab] = useState<ReportTab>('pnl');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [selectedVendorId, setSelectedVendorId] = useState<string>('');

  const currency = activeBusiness?.currency || 'USD';
  const monthRange = getPresetDateRange('this_month');
  const allRange = getPresetDateRange('all');

  const pnl = useMemo(() => getProfitAndLossComparison(transactions), [transactions]);
  const cashFlow = useMemo(
    () => calculateCashFlow(accounts, transactions, monthRange.from, monthRange.to),
    [accounts, transactions, monthRange.from, monthRange.to]
  );
  const position = useMemo(
    () =>
      getFinancialPosition({
        accounts,
        customers,
        vendors,
        products,
        movements: stockMovements,
        transactions,
      }),
    [accounts, customers, vendors, products, stockMovements, transactions]
  );
  const bestSelling = useMemo(() => getBestSellingProducts(products, transactions), [products, transactions]);
  const lowStock = useMemo(() => getLowStockProducts(products, stockMovements), [products, stockMovements]);
  const inventoryList = useMemo(
    () => getInventoryValuationList(products, stockMovements),
    [products, stockMovements]
  );

  const customerSummaries = useMemo(
    () =>
      customers
        .map((c) => getCustomerSummary(c, transactions))
        .sort((a, b) => b.outstanding - a.outstanding),
    [customers, transactions]
  );

  const vendorSummaries = useMemo(
    () =>
      vendors
        .map((v) => getVendorSummary(v, transactions))
        .sort((a, b) => b.outstanding - a.outstanding),
    [vendors, transactions]
  );

  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || customers[0] || null,
    [customers, selectedCustomerId]
  );

  const activeVendor = useMemo(
    () => vendors.find((v) => v.id === selectedVendorId) || vendors[0] || null,
    [vendors, selectedVendorId]
  );

  const customerStmt = useMemo(
    () =>
      activeCustomer
        ? getCustomerStatement(activeCustomer, transactions, allRange.from, allRange.to)
        : null,
    [activeCustomer, transactions, allRange.from, allRange.to]
  );

  const vendorStmt = useMemo(
    () =>
      activeVendor
        ? getVendorStatement(activeVendor, transactions, allRange.from, allRange.to)
        : null,
    [activeVendor, transactions, allRange.from, allRange.to]
  );

  const expenseBreakdown = useMemo(() => {
    const entries = Object.entries(pnl.current.expensesByCategory).filter(([, amt]) => amt > 0);
    entries.sort((a, b) => b[1] - a[1]);
    return entries;
  }, [pnl.current.expensesByCategory]);

  if (!activeBusiness) return null;

  const handleExport = (kind: 'csv' | 'excel') => {
    if (tab === 'customers') {
      const headers = ['Code', 'Customer', 'Phone', 'Purchases', 'Paid', 'Returns', 'Outstanding'];
      const rows = customerSummaries.map((s) => [
        s.customer.code,
        s.customer.name,
        s.customer.phone,
        fromMinorUnits(s.totalPurchases, currency),
        fromMinorUnits(s.totalPaid, currency),
        fromMinorUnits(s.totalReturns, currency),
        fromMinorUnits(s.outstanding, currency),
      ]);
      if (kind === 'csv') exportToCSV('Hisaably_Customers_Report', headers, rows);
      else exportToExcel('Hisaably_Customers_Report', 'Customers', headers, rows);
      return;
    }

    if (tab === 'vendors') {
      const headers = ['Vendor', 'Company', 'Phone', 'Purchases', 'Paid', 'Returns', 'Payable'];
      const rows = vendorSummaries.map((s) => [
        s.vendor.name,
        s.vendor.company || '',
        s.vendor.phone,
        fromMinorUnits(s.totalPurchases, currency),
        fromMinorUnits(s.totalPaid, currency),
        fromMinorUnits(s.totalReturns, currency),
        fromMinorUnits(s.outstanding, currency),
      ]);
      if (kind === 'csv') exportToCSV('Hisaably_Vendors_Report', headers, rows);
      else exportToExcel('Hisaably_Vendors_Report', 'Vendors', headers, rows);
      return;
    }

    const rows = [
      ['Revenue (This Month)', fromMinorUnits(pnl.current.netRevenue, currency)],
      ['COGS (This Month)', fromMinorUnits(pnl.current.cogs, currency)],
      ['Gross Profit (This Month)', fromMinorUnits(pnl.current.grossProfit, currency)],
      ['Operating Expenses (This Month)', fromMinorUnits(pnl.current.expenses, currency)],
      ['Net Profit (This Month)', fromMinorUnits(pnl.current.netProfit, currency)],
      ['Closing Cash', fromMinorUnits(cashFlow.closingCash, currency)],
      ['Total Assets', fromMinorUnits(position.totalAssets, currency)],
      ['Total Liabilities', fromMinorUnits(position.totalLiabilities, currency)],
      ['Total Equity', fromMinorUnits(position.totalEquity, currency)],
    ];
    if (kind === 'csv') exportToCSV('Hisaably_Financial_Report', ['Metric', 'Amount'], rows);
    else exportToExcel('Hisaably_Financial_Report', 'Financials', ['Metric', 'Amount'], rows);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.reports')}
        subtitle="All reports computed from one centralized accounting & transaction engine"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={triggerPrintPDF}>
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
              <Download className="w-3.5 h-3.5" />
              CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('excel')}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2 no-print">
        {(
          [
            ['pnl', 'Profit & Loss'],
            ['cashflow', 'Cash Flow'],
            ['position', 'Balance Sheet & Capital'],
            ['customers', 'Customers (List & Details)'],
            ['vendors', 'Vendors (List & Details)'],
            ['products', 'Inventory, Sales & Expenses'],
            ['ledger', 'General Ledger & Journal'],
          ] as Array<[ReportTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              tab === key
                ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'pnl' && (
        <FinancialCard title="Profit & Loss Statement" subtitle="Current Month vs Previous Month">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                  <th className="py-2.5 text-start font-medium">Line Item</th>
                  <th className="py-2.5 text-end font-medium">Current Month</th>
                  <th className="py-2.5 text-end font-medium">Previous Month</th>
                  <th className="py-2.5 text-end font-medium">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                <tr>
                  <td className="py-3 font-medium">Net Revenue</td>
                  <td className="py-3 text-end tabular-nums font-semibold">
                    {formatMoney(pnl.current.netRevenue, currency)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-[var(--text-secondary)]">
                    {formatMoney(pnl.previous.netRevenue, currency)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-xs">
                    {pnl.revenueChangePct !== null ? `${pnl.revenueChangePct}%` : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 text-[var(--text-secondary)]">- Cost of Goods Sold (COGS)</td>
                  <td className="py-3 text-end tabular-nums">
                    {formatMoney(pnl.current.cogs, currency)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-[var(--text-secondary)]">
                    {formatMoney(pnl.previous.cogs, currency)}
                  </td>
                  <td className="py-3 text-end">—</td>
                </tr>
                <tr className="bg-[var(--surface-elevated)] font-semibold">
                  <td className="py-3">Gross Profit</td>
                  <td className="py-3 text-end tabular-nums text-[var(--primary)]">
                    {formatMoney(pnl.current.grossProfit, currency)}
                  </td>
                  <td className="py-3 text-end tabular-nums">
                    {formatMoney(pnl.previous.grossProfit, currency)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-xs">
                    {pnl.grossProfitChangePct !== null ? `${pnl.grossProfitChangePct}%` : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 text-[var(--text-secondary)]">- Operating Expenses</td>
                  <td className="py-3 text-end tabular-nums text-[var(--danger)]">
                    {formatMoney(pnl.current.expenses, currency)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-[var(--text-secondary)]">
                    {formatMoney(pnl.previous.expenses, currency)}
                  </td>
                  <td className="py-3 text-end tabular-nums text-xs">
                    {pnl.expensesChangePct !== null ? `${pnl.expensesChangePct}%` : '—'}
                  </td>
                </tr>
                <tr className="bg-[var(--primary-soft)] font-bold text-base">
                  <td className="py-3.5 text-[var(--primary)]">Net Profit</td>
                  <td className="py-3.5 text-end tabular-nums text-[var(--primary)]">
                    {formatMoney(pnl.current.netProfit, currency)}
                  </td>
                  <td className="py-3.5 text-end tabular-nums">
                    {formatMoney(pnl.previous.netProfit, currency)}
                  </td>
                  <td className="py-3.5 text-end tabular-nums text-xs">
                    {pnl.netProfitChangePct !== null ? `${pnl.netProfitChangePct}%` : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </FinancialCard>
      )}

      {tab === 'cashflow' && (
        <FinancialCard
          title="Cash Flow Statement (This Month)"
          subtitle="Tracks actual cash movement (distinct from accrual profit)"
        >
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between py-2 border-b border-[var(--border)]">
              <span className="font-semibold">Opening Cash</span>
              <span className="font-bold tabular-nums">{formatMoney(cashFlow.openingCash, currency)}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-[var(--text-secondary)]">+ Cash from Sales</span>
              <span className="tabular-nums text-[var(--success)]">
                +{formatMoney(cashFlow.cashFromSales, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-[var(--text-secondary)]">+ Customer Payments</span>
              <span className="tabular-nums text-[var(--success)]">
                +{formatMoney(cashFlow.customerPayments, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-[var(--text-secondary)]">+ Capital Inflows</span>
              <span className="tabular-nums text-[var(--success)]">
                +{formatMoney(cashFlow.capitalInflows, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-[var(--text-secondary)]">- Cash Purchases & Vendor Payments</span>
              <span className="tabular-nums text-[var(--danger)]">
                -{formatMoney(cashFlow.cashPurchases + cashFlow.vendorPayments, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-[var(--text-secondary)]">- Operating Expenses</span>
              <span className="tabular-nums text-[var(--danger)]">
                -{formatMoney(cashFlow.expensesPaid, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-[var(--text-secondary)]">- Owner Withdrawals</span>
              <span className="tabular-nums text-[var(--warning)]">
                -{formatMoney(cashFlow.ownerWithdrawals, currency)}
              </span>
            </div>
            <div className="flex justify-between py-3 border-t border-[var(--border)] font-bold text-base text-[var(--primary)]">
              <span>Closing Cash</span>
              <span className="tabular-nums">{formatMoney(cashFlow.closingCash, currency)}</span>
            </div>
          </div>
        </FinancialCard>
      )}

      {tab === 'position' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FinancialCard title="Assets & Liabilities (Balance Sheet)">
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span>Cash & Bank</span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(position.cashAndBank, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Accounts Receivable</span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(position.receivables, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Inventory Valuation</span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(position.inventory, currency)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--border)] font-bold">
                <span>Total Assets</span>
                <span className="tabular-nums text-[var(--primary)]">
                  {formatMoney(position.totalAssets, currency)}
                </span>
              </div>
              <div className="flex justify-between pt-3">
                <span>Accounts Payable (Liabilities)</span>
                <span className="font-semibold tabular-nums text-[var(--danger)]">
                  {formatMoney(position.payables, currency)}
                </span>
              </div>
            </div>
          </FinancialCard>

          <FinancialCard title="Capital & Equity">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <MetricCard
                label="Current Capital"
                value={formatMoney(position.capital.currentCapital, currency)}
              />
              <MetricCard
                label="Retained Net Profit"
                value={formatMoney(position.retainedEarnings, currency)}
                tone="success"
              />
            </div>
            <div className="flex justify-between pt-3 border-t border-[var(--border)] font-bold text-base">
              <span>Total Equity</span>
              <span className="tabular-nums text-[var(--primary)]">
                {formatMoney(position.totalEquity, currency)}
              </span>
            </div>
          </FinancialCard>
        </div>
      )}

      {tab === 'customers' && (
        <div className="space-y-5">
          <FinancialCard
            title="All Customers Summary List"
            subtitle="Click any customer row to inspect their detailed statement below"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                    <th className="py-2 text-start font-medium">Customer</th>
                    <th className="py-2 text-start font-medium">Phone</th>
                    <th className="py-2 text-end font-medium">Purchases</th>
                    <th className="py-2 text-end font-medium">Paid</th>
                    <th className="py-2 text-end font-medium">Returns</th>
                    <th className="py-2 text-end font-medium">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {customerSummaries.map((s) => (
                    <tr
                      key={s.customer.id}
                      onClick={() => setSelectedCustomerId(s.customer.id)}
                      className={`cursor-pointer hover:bg-[var(--surface-elevated)] ${
                        activeCustomer?.id === s.customer.id ? 'bg-[var(--primary-soft)]/50' : ''
                      }`}
                    >
                      <td className="py-2.5 font-medium">
                        {s.customer.name}{' '}
                        <span className="text-xs font-mono-num text-[var(--text-muted)]">
                          ({s.customer.code})
                        </span>
                      </td>
                      <td className="py-2.5 text-xs text-[var(--text-secondary)]">{s.customer.phone}</td>
                      <td className="py-2.5 text-end tabular-nums">
                        {formatMoney(s.totalPurchases, currency)}
                      </td>
                      <td className="py-2.5 text-end tabular-nums text-[var(--success)]">
                        {formatMoney(s.totalPaid, currency)}
                      </td>
                      <td className="py-2.5 text-end tabular-nums">
                        {formatMoney(s.totalReturns, currency)}
                      </td>
                      <td className="py-2.5 text-end font-bold tabular-nums text-[var(--warning)]">
                        {formatMoney(s.outstanding, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FinancialCard>

          {activeCustomer && customerStmt && (
            <StatementPreview
              title="CUSTOMER DETAILED REPORT"
              entityName={activeCustomer.name}
              entitySub={`${activeCustomer.code} • ${activeCustomer.phone}`}
              entityPhone={activeCustomer.phone}
              business={activeBusiness}
              from={allRange.from}
              to={allRange.to}
              openingBalance={customerStmt.openingBalance}
              totalDebitLabel="Total Sales"
              totalDebit={customerStmt.totalSales}
              totalCreditLabel="Payments"
              totalCredit={customerStmt.totalPayments + customerStmt.totalReturns}
              closingBalance={customerStmt.closingBalance}
              lines={customerStmt.lines}
            />
          )}
        </div>
      )}

      {tab === 'vendors' && (
        <div className="space-y-5">
          <FinancialCard
            title="All Vendors Summary List"
            subtitle="Click any vendor row to inspect their detailed statement below"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                    <th className="py-2 text-start font-medium">Vendor</th>
                    <th className="py-2 text-start font-medium">Phone</th>
                    <th className="py-2 text-end font-medium">Purchases</th>
                    <th className="py-2 text-end font-medium">Paid</th>
                    <th className="py-2 text-end font-medium">Returns</th>
                    <th className="py-2 text-end font-medium">Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {vendorSummaries.map((s) => (
                    <tr
                      key={s.vendor.id}
                      onClick={() => setSelectedVendorId(s.vendor.id)}
                      className={`cursor-pointer hover:bg-[var(--surface-elevated)] ${
                        activeVendor?.id === s.vendor.id ? 'bg-[var(--primary-soft)]/50' : ''
                      }`}
                    >
                      <td className="py-2.5 font-medium">
                        {s.vendor.name}
                        {s.vendor.company && (
                          <span className="text-xs text-[var(--text-muted)] ms-1">
                            ({s.vendor.company})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-xs text-[var(--text-secondary)]">{s.vendor.phone}</td>
                      <td className="py-2.5 text-end tabular-nums">
                        {formatMoney(s.totalPurchases, currency)}
                      </td>
                      <td className="py-2.5 text-end tabular-nums text-[var(--success)]">
                        {formatMoney(s.totalPaid, currency)}
                      </td>
                      <td className="py-2.5 text-end tabular-nums">
                        {formatMoney(s.totalReturns, currency)}
                      </td>
                      <td className="py-2.5 text-end font-bold tabular-nums text-[var(--danger)]">
                        {formatMoney(s.outstanding, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FinancialCard>

          {activeVendor && vendorStmt && (
            <StatementPreview
              title="VENDOR DETAILED REPORT"
              entityName={activeVendor.name}
              entitySub={`${activeVendor.company || ''} • ${activeVendor.phone}`}
              entityPhone={activeVendor.phone}
              business={activeBusiness}
              from={allRange.from}
              to={allRange.to}
              openingBalance={vendorStmt.openingBalance}
              totalDebitLabel="Total Purchases"
              totalDebit={vendorStmt.totalPurchases}
              totalCreditLabel="Payments"
              totalCredit={vendorStmt.totalPayments + vendorStmt.totalReturns}
              closingBalance={vendorStmt.closingBalance}
              lines={vendorStmt.lines}
            />
          )}
        </div>
      )}

      {tab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <FinancialCard title="Best-Selling Products">
            {bestSelling.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No product sales yet.</p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {bestSelling.map((row) => (
                  <div key={row.productId} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-semibold">{row.productName}</div>
                      <div className="text-xs text-[var(--text-muted)]">Sold: {row.quantitySold}</div>
                    </div>
                    <div className="text-end">
                      <div className="font-bold tabular-nums">{formatMoney(row.revenue, currency)}</div>
                      <div className="text-xs text-[var(--success)] tabular-nums">
                        Profit: {formatMoney(row.grossProfit, currency)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </FinancialCard>

          <FinancialCard title="Expenses by Category (This Month)">
            {expenseBreakdown.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No operating expenses this month.</p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {expenseBreakdown.map(([cat, amt]) => (
                  <div key={cat} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="capitalize font-medium">{cat}</span>
                    <span className="font-bold tabular-nums text-[var(--danger)]">
                      {formatMoney(amt, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </FinancialCard>

          <FinancialCard title="Inventory Valuation Summary">
            <div className="divide-y divide-[var(--border)]">
              {inventoryList.map((v) => (
                <div key={v.product.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium">{v.product.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {v.currentStock} × {formatMoney(v.averageCost, currency)}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="font-bold tabular-nums">{formatMoney(v.inventoryValue, currency)}</div>
                    <div className="text-xs text-[var(--success)] tabular-nums">
                      Pot. Profit: {formatMoney(v.potentialGrossProfit, currency)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </FinancialCard>

          <FinancialCard title="Low Stock Report">
            {lowStock.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">All products are sufficiently stocked.</p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {lowStock.map((v) => (
                  <div key={v.product.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-semibold">{v.product.name}</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Current: {v.currentStock} • Min: {v.product.minStock}
                      </div>
                    </div>
                    <StatusBadge status="low_stock" />
                  </div>
                ))}
              </div>
            )}
          </FinancialCard>
        </div>
      )}

      {tab === 'ledger' && (
        <FinancialCard
          title="General Ledger & Double-Entry Journal"
          subtitle="Every transaction automatically posts balanced debits and credits"
        >
          {journalEntries.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6 text-center">No journal entries yet.</p>
          ) : (
            <div className="space-y-3">
              {journalEntries.slice(0, 30).map((je) => (
                <div
                  key={je.id}
                  className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]"
                >
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold capitalize text-[var(--text)]">
                      {je.description}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {formatDisplayDate(je.date)} • {je.referenceNumber}
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    {je.lines.map((line, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <span className="capitalize text-[var(--text-secondary)]">
                          {line.accountCode.replace(/_/g, ' ')}
                        </span>
                        <div className="flex gap-6 tabular-nums">
                          <span className="w-20 text-end">
                            {line.debit > 0 ? `DR ${formatMoney(line.debit, currency)}` : ''}
                          </span>
                          <span className="w-20 text-end text-[var(--text-secondary)]">
                            {line.credit > 0 ? `CR ${formatMoney(line.credit, currency)}` : ''}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </FinancialCard>
      )}
    </div>
  );
}
