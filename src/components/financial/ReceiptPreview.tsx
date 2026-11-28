import { Ban, CheckCircle2, FileDown, MessageCircle, Printer, RotateCcw, Share2 } from 'lucide-react';
import { useState } from 'react';
import { formatDisplayDate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../lib/formatting/money';
import { openWhatsAppMessage, shareDocument, triggerPrintPDF } from '../../services/exports/exportService';
import type { Business, Transaction } from '../../types/domain';
import { Button, StatusBadge } from '../ui/Primitives';

export function ReceiptPreview({
  business,
  transaction,
  customerPhone,
  customerAddress,
  canManage,
  onReturn,
  onCancel,
  onConvertQuote,
}: {
  business: Business;
  transaction: Transaction;
  customerPhone?: string;
  customerAddress?: string;
  canManage?: boolean;
  onReturn?: (tx: Transaction) => void;
  onCancel?: (tx: Transaction) => void;
  onConvertQuote?: (tx: Transaction) => void;
}) {
  const [sharedMsg, setSharedMsg] = useState<string | null>(null);
  const [thermalMode, setThermalMode] = useState(false);

  const isReturn = transaction.type === 'customer_return';
  const isQuote = transaction.status === 'draft';
  const docTitle = isReturn
    ? 'CREDIT NOTE / RETURN'
    : isQuote
    ? 'QUOTE / ESTIMATE'
    : transaction.type === 'sale'
    ? 'INVOICE'
    : transaction.type.replace(/_/g, ' ').toUpperCase();

  const buildSummaryText = () =>
    [
      `${business.name} — ${docTitle} #${transaction.referenceNumber}`,
      `Date: ${formatDisplayDate(transaction.date)}`,
      transaction.dueDate ? `Due Date: ${formatDisplayDate(transaction.dueDate)}` : '',
      transaction.customerName ? `Customer: ${transaction.customerName}` : '',
      ...(transaction.items?.map(
        (i) => `• ${i.productName} × ${i.quantity} = ${formatMoney(i.total, business.currency)}`
      ) || []),
      `Total: ${formatMoney(transaction.total, business.currency)}`,
      `Paid: ${formatMoney(transaction.paidAmount, business.currency)}`,
      `Balance Due: ${formatMoney(transaction.remainingAmount, business.currency)}`,
    ]
      .filter(Boolean)
      .join('\n');

  const handleShare = async () => {
    const res = await shareDocument(`Hisaably ${docTitle} ${transaction.referenceNumber}`, buildSummaryText());
    setSharedMsg(res === 'shared' ? 'Shared' : 'Copied');
    setTimeout(() => setSharedMsg(null), 2500);
  };

  const secondaryTotal =
    business.secondaryCurrency && business.exchangeRate
      ? formatMoney(
          toMinorUnits(
            fromMinorUnits(transaction.total, business.currency) * business.exchangeRate,
            business.secondaryCurrency
          ),
          business.secondaryCurrency
        )
      : null;

  return (
    <div className="space-y-4">
      {/* Format Switcher */}
      <div className="flex items-center justify-between gap-2 no-print">
        <div className="inline-flex rounded-xl border border-[var(--border)] p-0.5 bg-[var(--surface-elevated)] text-xs">
          <button
            type="button"
            onClick={() => setThermalMode(false)}
            className={`px-3 py-1.5 rounded-lg font-medium ${
              !thermalMode
                ? 'bg-[var(--surface)] shadow-xs text-[var(--text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Pretty Invoice (A4)
          </button>
          <button
            type="button"
            onClick={() => setThermalMode(true)}
            className={`px-3 py-1.5 rounded-lg font-medium ${
              thermalMode
                ? 'bg-[var(--surface)] shadow-xs text-[var(--text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Thermal 80mm
          </button>
        </div>
      </div>

      {/* Printable Document */}
      <div
        className={`print-container rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden ${
          thermalMode ? 'max-w-[320px] mx-auto p-4 font-mono text-xs' : ''
        }`}
      >
        {!thermalMode && (
          <div
            className={`h-2 w-full ${
              isReturn ? 'bg-amber-500' : isQuote ? 'bg-sky-500' : 'bg-[var(--primary)]'
            }`}
          />
        )}

        <div className={thermalMode ? '' : 'p-6 sm:p-7'}>
          {/* Header */}
          <div
            className={`flex items-start justify-between border-b border-[var(--border)] pb-4 mb-5 ${
              thermalMode ? 'flex-col items-center text-center gap-1' : 'gap-4'
            }`}
          >
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[var(--primary)]">
                <span className="w-2 h-2 rounded-full bg-[var(--primary)]" />
                Hisaably
              </div>
              <h3 className={`${thermalMode ? 'text-sm' : 'text-xl'} font-bold text-[var(--text)] mt-1`}>
                {business.name}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">{business.phone}</p>
              {business.email && <p className="text-xs text-[var(--text-secondary)]">{business.email}</p>}
              <p className="text-xs text-[var(--text-secondary)]">{business.address}</p>
            </div>

            <div className={thermalMode ? 'text-center mt-2' : 'text-end'}>
              <div
                className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg inline-block ${
                  isReturn
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                    : isQuote
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                    : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                }`}
              >
                {docTitle}
              </div>
              <div className="text-lg font-bold font-mono-num text-[var(--text)] mt-1.5">
                #{transaction.referenceNumber}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                Issued: {formatDisplayDate(transaction.date)}
              </div>
              {transaction.dueDate && (
                <div className="text-xs text-[var(--text-muted)]">
                  Due: {formatDisplayDate(transaction.dueDate)}
                </div>
              )}
              <div className="mt-2">
                <StatusBadge status={transaction.status} />
              </div>
            </div>
          </div>

          {/* Bill To */}
          {(transaction.customerName || transaction.vendorName) && !thermalMode && (
            <div className="mb-5 p-3.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                  {transaction.customerName ? (isReturn ? 'Credit To' : 'Bill To') : 'Vendor'}
                </span>
                <span className="text-sm font-bold text-[var(--text)]">
                  {transaction.customerName || transaction.vendorName}
                </span>
                {(customerPhone || customerAddress) && (
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {[customerPhone, customerAddress].filter(Boolean).join(' • ')}
                  </div>
                )}
              </div>
              {transaction.accountName && (
                <div className="sm:text-end">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                    Payment Method
                  </span>
                  <span className="text-xs font-medium text-[var(--text)]">{transaction.accountName}</span>
                </div>
              )}
            </div>
          )}

          {/* Items */}
          {transaction.items && transaction.items.length > 0 && (
            <div className="mb-5">
              {thermalMode ? (
                <div className="border-t border-b border-[var(--border)] py-2 space-y-1.5">
                  {transaction.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <div>
                        <div className="font-medium">{item.productName}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {item.quantity} × {formatMoney(item.unitPrice, business.currency)}
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatMoney(item.total, business.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <table className="w-full text-sm border border-[var(--border)] rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[11px] uppercase text-[var(--text-muted)]">
                      <th className="py-2.5 px-3 text-start font-semibold">#</th>
                      <th className="py-2.5 px-3 text-start font-semibold">Item</th>
                      <th className="py-2.5 px-3 text-end font-semibold">Qty</th>
                      <th className="py-2.5 px-3 text-end font-semibold">Rate</th>
                      <th className="py-2.5 px-3 text-end font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {transaction.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 text-xs text-[var(--text-muted)]">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-medium text-[var(--text)]">
                          {item.productName}
                          <span className="text-xs text-[var(--text-muted)] ms-1">({item.unit})</span>
                        </td>
                        <td className="py-2.5 px-3 text-end tabular-nums">{item.quantity}</td>
                        <td className="py-2.5 px-3 text-end tabular-nums">
                          {formatMoney(item.unitPrice, business.currency)}
                        </td>
                        <td className="py-2.5 px-3 text-end font-semibold tabular-nums">
                          {formatMoney(item.total, business.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Totals */}
          <div className={thermalMode ? 'space-y-1' : 'flex flex-col sm:items-end'}>
            <div className={thermalMode ? 'w-full space-y-1' : 'w-full sm:w-72 space-y-1.5 text-sm'}>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(transaction.subtotal, business.currency)}</span>
              </div>
              {transaction.discount > 0 && (
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    -{formatMoney(transaction.discount, business.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base text-[var(--text)] pt-2 border-t border-[var(--border)]">
                <span>{isReturn ? 'Credit Total' : 'Total'}</span>
                <span className="tabular-nums">{formatMoney(transaction.total, business.currency)}</span>
              </div>
              {secondaryTotal && (
                <div className="flex justify-between text-xs text-[var(--text-muted)]">
                  <span>Equivalent ({business.secondaryCurrency})</span>
                  <span className="tabular-nums">{secondaryTotal}</span>
                </div>
              )}
              <div className="flex justify-between text-[var(--success)]">
                <span>{isReturn ? 'Cash Refunded' : 'Amount Paid'}</span>
                <span className="tabular-nums font-medium">
                  {formatMoney(transaction.paidAmount, business.currency)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--warning)] font-semibold pt-1 border-t border-dashed border-[var(--border)]">
                <span>{isReturn ? 'Credited to AR' : 'Balance Due'}</span>
                <span className="tabular-nums">
                  {formatMoney(transaction.remainingAmount, business.currency)}
                </span>
              </div>
            </div>
          </div>

          {transaction.notes && (
            <div className="mt-4 pt-3 border-t border-[var(--border)] text-xs text-[var(--text-secondary)]">
              <span className="font-semibold">Notes:</span> {transaction.notes}
            </div>
          )}

          {!thermalMode && (
            <div className="mt-6 pt-4 border-t border-[var(--border)] text-center text-[11px] text-[var(--text-muted)]">
              Thank you for your business • Generated by Hisaably
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={triggerPrintPDF}>
            <Printer className="w-3.5 h-3.5" />
            Print
          </Button>
          <Button variant="secondary" size="sm" onClick={triggerPrintPDF}>
            <FileDown className="w-3.5 h-3.5" />
            PDF
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openWhatsAppMessage(customerPhone || '', buildSummaryText())}
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            WhatsApp
          </Button>
          <Button variant="secondary" size="sm" onClick={handleShare}>
            <Share2 className="w-3.5 h-3.5" />
            {sharedMsg || 'Share'}
          </Button>
        </div>

        {canManage && transaction.status === 'draft' && onConvertQuote && (
          <Button size="sm" onClick={() => onConvertQuote(transaction)}>
            <CheckCircle2 className="w-3.5 h-3.5" />
            Convert Quote to Sale
          </Button>
        )}

        {canManage &&
          transaction.type === 'sale' &&
          transaction.status !== 'cancelled' &&
          transaction.status !== 'returned' &&
          transaction.status !== 'draft' && (
            <div className="flex items-center gap-2">
              {onReturn && (
                <Button variant="secondary" size="sm" onClick={() => onReturn(transaction)}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  Issue Return / Credit
                </Button>
              )}
              {onCancel && (
                <Button variant="danger" size="sm" onClick={() => onCancel(transaction)}>
                  <Ban className="w-3.5 h-3.5" />
                  Cancel
                </Button>
              )}
            </div>
          )}
      </div>
    </div>
  );
}
