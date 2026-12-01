import { useMemo, useState } from 'react';
import { formatMoney } from '../../lib/formatting/money';
import type { CurrencyCode } from '../../types/domain';

export interface ChartPoint {
  label: string;
  primary: number; // minor units
  secondary?: number; // minor units
}

export function TrendChart({
  data,
  currency,
  primaryLabel = 'Income',
  secondaryLabel = 'Expense',
  height = 220,
}: {
  data: ChartPoint[];
  currency: CurrencyCode;
  primaryLabel?: string;
  secondaryLabel?: string;
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { maxVal, avgVal } = useMemo(() => {
    let m = 100;
    let sum = 0;
    for (const d of data) {
      const top = Math.max(d.primary, d.secondary ?? 0);
      m = Math.max(m, top);
      sum += d.primary;
    }
    return {
      maxVal: Math.ceil(m * 1.15),
      avgVal: data.length > 0 ? Math.round(sum / data.length) : 0,
    };
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-[var(--text-muted)]">
        No chart data for this period.
      </div>
    );
  }

  // Default highlight on the highest or hovered day
  const defaultIdx = useMemo(() => {
    let best = 0;
    for (let i = 1; i < data.length; i++) {
      if (data[i].primary >= data[best].primary) best = i;
    }
    return best;
  }, [data]);

  const activeIdx = hoveredIdx !== null ? hoveredIdx : defaultIdx;
  const activePoint = data[activeIdx];
  const usableH = height - 48;
  const avgBottom = Math.round((avgVal / maxVal) * usableH) + 28;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-[var(--text-secondary)]">
        <div>
          {activePoint && (
            <span className="tabular-nums">
              {activePoint.label}:{' '}
              <strong className="text-[var(--text)]">
                {primaryLabel} {formatMoney(activePoint.primary, currency)}
              </strong>
              {activePoint.secondary !== undefined && (
                <>
                  {' '}
                  • {secondaryLabel}{' '}
                  <strong className="text-[var(--text)]">
                    {formatMoney(activePoint.secondary, currency)}
                  </strong>
                </>
              )}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--primary)]" />
            {primaryLabel}
          </span>
          {data.some((d) => d.secondary !== undefined) && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--border-strong)]" />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>

      <div className="relative flex items-end gap-3 sm:gap-5 pt-6" style={{ height }}>
        {/* Dashed Average Line */}
        {avgVal > 0 && (
          <div
            className="absolute inset-x-0 border-t border-dashed border-[var(--border-strong)] pointer-events-none"
            style={{ bottom: avgBottom }}
          />
        )}

        {data.map((point, idx) => {
          const isSelected = activeIdx === idx;
          const h1 = Math.max(12, Math.round((point.primary / maxVal) * usableH));
          const h2 =
            point.secondary !== undefined
              ? Math.max(8, Math.round((point.secondary / maxVal) * usableH))
              : 0;

          return (
            <div
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(idx)}
              className="relative z-10 flex-1 flex flex-col items-center justify-end h-full cursor-pointer group min-w-0"
            >
              {/* Floating Dark Tooltip Pill */}
              {isSelected && (
                <div className="mb-1.5 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-semibold tabular-nums whitespace-nowrap shadow-xs">
                  {formatMoney(point.primary, currency, { compact: true })}
                </div>
              )}

              <div className="w-full flex items-end justify-center gap-1 flex-1">
                <div
                  className={`w-full max-w-[26px] rounded-t-xl transition-all duration-200 ${
                    isSelected
                      ? 'bg-[var(--primary)]'
                      : 'bg-[var(--primary-soft)] group-hover:bg-[var(--primary)]/40'
                  }`}
                  style={{ height: h1 }}
                />
                {point.secondary !== undefined && point.secondary > 0 && (
                  <div
                    className="w-full max-w-[12px] rounded-t-lg bg-[var(--surface-elevated)] border border-[var(--border)] transition-all duration-200"
                    style={{ height: h2 }}
                  />
                )}
              </div>

              <span
                className={`text-[11px] mt-2 truncate max-w-full ${
                  isSelected ? 'font-semibold text-[var(--text)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
