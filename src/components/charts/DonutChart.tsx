import { formatMoney } from '../../lib/formatting/money';
import type { CurrencyCode } from '../../types/domain';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  segments,
  currency,
  centerLabel,
  centerValue,
}: {
  segments: DonutSegment[];
  currency: CurrencyCode;
  centerLabel: string;
  centerValue: string;
}) {
  const positive = segments.filter((s) => s.value > 0);
  const total = positive.reduce((sum, s) => sum + s.value, 0);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-32 h-32 shrink-0">
        <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
          <circle
            cx="56"
            cy="56"
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth="12"
          />
          {total > 0 &&
            positive.map((seg, idx) => {
              const dash = (seg.value / total) * circumference;
              const currentOffset = offset;
              offset += dash;
              return (
                <circle
                  key={idx}
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-currentOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-500"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {centerLabel}
          </span>
          <span className="text-sm font-bold tabular-nums text-[var(--text)] truncate max-w-full">
            {centerValue}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {segments.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No data available.</p>
        ) : (
          segments.map((seg, idx) => {
            const pct = total > 0 ? Math.round((Math.max(0, seg.value) / total) * 100) : 0;
            return (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-[var(--text-secondary)] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="truncate font-medium">{seg.label}</span>
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--text)] shrink-0">
                    {formatMoney(seg.value, currency)}{' '}
                    <span className="text-[11px] font-normal text-[var(--text-muted)]">({pct}%)</span>
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--border)]/60 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: seg.color }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
