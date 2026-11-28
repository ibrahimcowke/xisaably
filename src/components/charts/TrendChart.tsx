import { useMemo } from 'react';
import { formatMoney, fromMinorUnits } from '../../lib/formatting/money';
import type { CurrencyCode } from '../../types/domain';

export interface ChartPoint {
  label: string;
  primary: number; // minor units
  secondary?: number; // minor units
}

export function TrendChart({
  data,
  currency,
  primaryLabel = 'Sales',
  secondaryLabel = 'Profit',
  height = 180,
}: {
  data: ChartPoint[];
  currency: CurrencyCode;
  primaryLabel?: string;
  secondaryLabel?: string;
  height?: number;
}) {
  const maxVal = useMemo(() => {
    let m = 100;
    for (const d of data) {
      m = Math.max(m, d.primary, d.secondary ?? 0);
    }
    return m;
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-sm text-[var(--text-muted)]">
        No chart data for this period.
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-end gap-4 mb-3 text-xs text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--primary)]" />
          {primaryLabel}
        </span>
        {data.some((d) => d.secondary !== undefined) && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400/70 dark:bg-emerald-300/60" />
            {secondaryLabel}
          </span>
        )}
      </div>

      <div className="flex items-end gap-2 sm:gap-3" style={{ height }}>
        {data.map((point, idx) => {
          const h1 = Math.max(4, Math.round((point.primary / maxVal) * (height - 28)));
          const h2 =
            point.secondary !== undefined
              ? Math.max(4, Math.round((Math.max(0, point.secondary) / maxVal) * (height - 28)))
              : 0;

          return (
            <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full group min-w-0">
              <div className="relative w-full flex items-end justify-center gap-1 flex-1">
                <div
                  className="w-full max-w-[20px] rounded-t-md bg-[var(--primary)] transition-all duration-300 group-hover:opacity-85"
                  style={{ height: h1 }}
                  title={`${point.label} — ${primaryLabel}: ${formatMoney(point.primary, currency)} (${fromMinorUnits(point.primary, currency)})`}
                />
                {point.secondary !== undefined && (
                  <div
                    className="w-full max-w-[14px] rounded-t-md bg-emerald-400/70 dark:bg-emerald-300/60 transition-all duration-300"
                    style={{ height: h2 }}
                    title={`${point.label} — ${secondaryLabel}: ${formatMoney(point.secondary, currency)}`}
                  />
                )}
              </div>
              <span className="text-[11px] text-[var(--text-muted)] mt-2 truncate max-w-full">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
