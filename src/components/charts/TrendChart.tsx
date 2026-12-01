import { useMemo, useState } from 'react';
import { formatMoney } from '../../lib/formatting/money';
import type { CurrencyCode } from '../../types/domain';

export interface ChartPoint {
  label: string;
  primary: number; // minor units (Income)
  secondary?: number; // minor units (Expense)
}

export function TrendChart({
  data,
  currency,
  primaryLabel = 'Income',
  secondaryLabel = 'Expense',
  height = 190,
}: {
  data: ChartPoint[];
  currency: CurrencyCode;
  primaryLabel?: string;
  secondaryLabel?: string;
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { maxVal, totalPrimary, totalSecondary, hasData, defaultIdx } = useMemo(() => {
    let m = 0;
    let sumP = 0;
    let sumS = 0;
    let best = Math.max(0, data.length - 1);
    let bestTotal = -1;

    data.forEach((d, idx) => {
      const s = d.secondary ?? 0;
      m = Math.max(m, d.primary, s);
      sumP += d.primary;
      sumS += s;
      if (d.primary + s >= bestTotal) {
        bestTotal = d.primary + s;
        best = idx;
      }
    });

    return {
      maxVal: m > 0 ? Math.ceil(m * 1.15) : 100,
      totalPrimary: sumP,
      totalSecondary: sumS,
      hasData: sumP > 0 || sumS > 0,
      defaultIdx: best,
    };
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="h-36 flex items-center justify-center text-xs text-[var(--text-muted)]">
        No chart data for this period.
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="w-full">
        <div className="h-32 rounded-[6px] border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/40 flex flex-col items-center justify-center text-center px-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            No {primaryLabel.toLowerCase()} or {secondaryLabel.toLowerCase()} recorded in the last {data.length} days
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-1">
            Add a Cash In (+) or Cash Out (−) entry to see your daily cash flow.
          </div>
        </div>
        <div className="flex items-center justify-between mt-2.5 px-2">
          {data.map((point, idx) => (
            <span key={idx} className="text-[11px] text-[var(--text-muted)]">
              {point.label}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const activeIdx = hoveredIdx !== null ? hoveredIdx : defaultIdx;
  const activePoint = data[activeIdx];
  const hasSecondary = data.some((d) => d.secondary !== undefined);
  const usableH = height - 34;

  return (
    <div className="w-full space-y-3">
      {/* Period Totals + Selected Day Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--success)] shrink-0" />
            <span>{primaryLabel}:</span>
            <strong className="text-[var(--success)] font-mono-num">
              {formatMoney(totalPrimary, currency)}
            </strong>
          </span>
          {hasSecondary && (
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--danger)] shrink-0" />
              <span>{secondaryLabel}:</span>
              <strong className="text-[var(--danger)] font-mono-num">
                {formatMoney(totalSecondary, currency)}
              </strong>
            </span>
          )}
        </div>

        {activePoint && (
          <div className="text-[11px] px-2 py-0.5 rounded-[4px] border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] tabular-nums">
            <span className="font-semibold text-[var(--text)]">{activePoint.label}:</span>{' '}
            <span className="text-[var(--success)] font-medium">
              +{formatMoney(activePoint.primary, currency, { compact: true })}
            </span>
            {activePoint.secondary !== undefined && (
              <>
                {' / '}
                <span className="text-[var(--danger)] font-medium">
                  -{formatMoney(activePoint.secondary, currency, { compact: true })}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bar Chart */}
      <div className="flex gap-2">
        {/* Y-Axis Scale */}
        <div
          className="hidden sm:flex flex-col justify-between text-[10px] font-mono-num text-[var(--text-muted)] pb-6 text-end pr-1 select-none"
          style={{ height }}
        >
          <span>{formatMoney(maxVal, currency, { compact: true })}</span>
          <span>{formatMoney(Math.round(maxVal / 2), currency, { compact: true })}</span>
          <span>{formatMoney(0, currency, { compact: true })}</span>
        </div>

        <div className="relative flex-1 flex items-end gap-1.5 sm:gap-3" style={{ height }}>
          {/* Horizontal Gridlines */}
          <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between pointer-events-none">
            <div className="border-t border-dashed border-[var(--border)]/70" />
            <div className="border-t border-dashed border-[var(--border)]/70" />
            <div className="border-t border-[var(--border)]" />
          </div>

          {data.map((point, idx) => {
            const isSelected = activeIdx === idx;
            const h1 =
              point.primary > 0
                ? Math.max(4, Math.round((point.primary / maxVal) * usableH))
                : 0;
            const h2 =
              point.secondary && point.secondary > 0
                ? Math.max(4, Math.round((point.secondary / maxVal) * usableH))
                : 0;

            return (
              <button
                key={idx}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(idx)}
                className={`relative z-10 flex-1 flex flex-col items-center justify-end h-full min-w-0 rounded-[4px] transition-colors px-0.5 ${
                  isSelected ? 'bg-[var(--surface-elevated)]/60' : 'hover:bg-[var(--surface-elevated)]/40'
                }`}
              >
                <div className="w-full flex items-end justify-center gap-1 flex-1 pb-0">
                  <div
                    className="w-full max-w-[16px] rounded-t-[4px] bg-[var(--success)] transition-all duration-200"
                    style={{ height: h1 }}
                    title={`${point.label} ${primaryLabel}: ${formatMoney(point.primary, currency)}`}
                  />
                  {hasSecondary && (
                    <div
                      className="w-full max-w-[16px] rounded-t-[4px] bg-[var(--danger)] transition-all duration-200"
                      style={{ height: h2 }}
                      title={`${point.label} ${secondaryLabel}: ${formatMoney(point.secondary ?? 0, currency)}`}
                    />
                  )}
                </div>

                <span
                  className={`text-[11px] h-6 flex items-center truncate max-w-full ${
                    isSelected ? 'font-semibold text-[var(--text)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {point.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
