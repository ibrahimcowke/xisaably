import { Download, FileSpreadsheet, MessageCircle, Printer, Share2 } from 'lucide-react';
import { useState } from 'react';
import type { StatementLine } from '../../lib/accounting/receivables';
import { formatDisplayDate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits } from '../../lib/formatting/money';
import { exportToCSV, exportToExcel, openWhatsAppMessage, shareDocument, triggerPrintPDF } from '../../services/exports/exportService';
import type { Business } from '../../types/domain';
import { Button } from '../ui/Primitives';

export function StatementPreview({
  title,
  entityName,
  entitySub,
  entityPhone,
  business,
  from,
  to,
  openingBalance,
  totalDebitLabel,
  totalDebit,
  totalCreditLabel,
  totalCredit,
  closingBalance,
  lines,
}: {
  title: string;
  entityName: string;
  entitySub?: string;
  entityPhone?: string;
  business: Business;
  from: string;
  to: string;
  openingBalance: number;
  totalDebitLabel: string;
  totalDebit: number;
  totalCreditLabel: string;
  totalCredit: number;
  closingBalance: number;
  lines: StatementLine[];
}) {
  const [sharedMsg, setSharedMsg] = useState<string | null>(null);

  const handleExportCsv = () => {
    exportToCSV(
      `${entityName.replace(/\s+/g, '_')}_Statement`,
      ['Date', 'Reference', 'Description', 'Debit', 'Credit', 'Balance'],
      lines.map((l) => [
        l.date,
        l.referenceNumber,
        l.description,
        fromMinorUnits(l.debit, business.currency),
        fromMinorUnits(l.credit, business.currency),
        fromMinorUnits(l.balance, business.currency),
      ])
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      `${entityName.replace(/\s+/g, '_')}_Statement`,
      'Statement',
      ['Date', 'Reference', 'Description', 'Debit', 'Credit', 'Balance'],
      lines.map((l) => [
        l.date,
        l.referenceNumber,
        l.description,
        fromMinorUnits(l.debit, business.currency),
        fromMinorUnits(l.credit, business.currency),
        fromMinorUnits(l.balance, business.currency),
      ])
    );
  };

  const handleShare = async () => {
    const text = [
      `${title} — ${entityName}`,
      `Business: ${business.name}`,
      `Period: ${formatDisplayDate(from)} – ${formatDisplayDate(to)}`,
      `Opening Balance: ${formatMoney(openingBalance, business.currency)}`,
      `${totalDebitLabel}: ${formatMoney(totalDebit, business.currency)}`,
      `${totalCreditLabel}: ${formatMoney(totalCredit, business.currency)}`,
      `Closing Balance: ${formatMoney(closingBalance, business.currency)}`,
    ].join('\n');
    const res = await shareDocument(`${title} - ${entityName}`, text);
    setSharedMsg(res === 'shared' ? 'Shared' : 'Copied');
    setTimeout(() => setSharedMsg(null), 2500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2 no-print">
        <Button variant="secondary" size="sm" onClick={triggerPrintPDF}>
          <Printer className="w-3.5 h-3.5" />
          Print / PDF
        </Button>
        <Button variant="secondary" size="sm" onClick={handleExportCsv}>
          <Download className="w-3.5 h-3.5" />
          CSV
        </Button>
        <Button variant="secondary" size="sm" onClick={handleExportExcel}>
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Excel
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            openWhatsAppMessage(
              entityPhone || '',
              `${title} — ${entityName}\nBusiness: ${business.name}\nClosing Balance: ${formatMoney(
                closingBalance,
                business.currency
              )}`
            )
          }
        >
          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
          WhatsApp
        </Button>
        <Button variant="secondary" size="sm" onClick={handleShare}>
          <Share2 className="w-3.5 h-3.5" />
          {sharedMsg || 'Share'}
        </Button>
      </div>

      <div className="print-container rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border)] pb-5 mb-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[var(--primary)]">
              {title}
            </div>
            <h2 className="text-xl font-bold text-[var(--text)] mt-1">{entityName}</h2>
            {entitySub && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{entitySub}</p>}
            <p className="text-xs text-[var(--text-muted)] mt-2">
              {formatDisplayDate(from)} – {formatDisplayDate(to)}
            </p>
          </div>
          <div className="sm:text-end">
            <div className="text-sm font-semibold text-[var(--text)]">{business.name}</div>
            <div className="text-xs text-[var(--text-secondary)]">{business.phone}</div>
            <div className="text-xs text-[var(--text-secondary)]">{business.address}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3">
            <div className="text-xs text-[var(--text-muted)]">Opening Balance</div>
            <div className="text-base font-bold tabular-nums mt-0.5">
              {formatMoney(openingBalance, business.currency)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3">
            <div className="text-xs text-[var(--text-muted)]">{totalDebitLabel}</div>
            <div className="text-base font-bold tabular-nums mt-0.5">
              {formatMoney(totalDebit, business.currency)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3">
            <div className="text-xs text-[var(--text-muted)]">{totalCreditLabel}</div>
            <div className="text-base font-bold tabular-nums text-[var(--success)] mt-0.5">
              -{formatMoney(totalCredit, business.currency)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--primary-soft)] border border-[var(--primary)]/20 p-3">
            <div className="text-xs text-[var(--primary)] font-medium">Closing Balance</div>
            <div className="text-base font-bold tabular-nums text-[var(--primary)] mt-0.5">
              {formatMoney(closingBalance, business.currency)}
            </div>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                <th className="py-2.5 text-start font-medium">Date</th>
                <th className="py-2.5 text-start font-medium">Reference</th>
                <th className="py-2.5 text-start font-medium">Description</th>
                <th className="py-2.5 text-end font-medium">Debit</th>
                <th className="py-2.5 text-end font-medium">Credit</th>
                <th className="py-2.5 text-end font-medium">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                    No activity in this date range.
                  </td>
                </tr>
              ) : (
                lines.map((l) => (
                  <tr key={l.transactionId} className="hover:bg-[var(--surface-elevated)]">
                    <td className="py-2.5 whitespace-nowrap">{formatDisplayDate(l.date)}</td>
                    <td className="py-2.5 font-mono-num text-xs text-[var(--text-secondary)]">
                      {l.referenceNumber}
                    </td>
                    <td className="py-2.5">{l.description}</td>
                    <td className="py-2.5 text-end tabular-nums">
                      {l.debit > 0 ? formatMoney(l.debit, business.currency) : '—'}
                    </td>
                    <td className="py-2.5 text-end tabular-nums text-[var(--success)]">
                      {l.credit > 0 ? formatMoney(l.credit, business.currency) : '—'}
                    </td>
                    <td className="py-2.5 text-end font-semibold tabular-nums">
                      {formatMoney(l.balance, business.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards (Zero Horizontal Scroll) */}
        <div className="md:hidden divide-y divide-[var(--border)]">
          {lines.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              No activity in this date range.
            </p>
          ) : (
            lines.map((l) => (
              <div key={l.transactionId} className="py-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-num text-[var(--text-muted)]">
                    {formatDisplayDate(l.date)} • {l.referenceNumber}
                  </span>
                  <span className="text-sm font-bold tabular-nums">
                    {formatMoney(l.balance, business.currency)}
                  </span>
                </div>
                <div className="text-sm font-medium text-[var(--text)]">{l.description}</div>
                <div className="flex items-center gap-3 text-xs tabular-nums">
                  {l.debit > 0 && (
                    <span className="text-[var(--text-secondary)]">
                      Debit: {formatMoney(l.debit, business.currency)}
                    </span>
                  )}
                  {l.credit > 0 && (
                    <span className="text-[var(--success)]">
                      Credit: {formatMoney(l.credit, business.currency)}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
