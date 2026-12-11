import { BellRing, Minus, Plus, Sparkles, X } from 'lucide-react';
import { getDailyReminderPrompt } from '../../services/reminders/dailyReminder';

interface DailyReminderCardProps {
  today: string;
  onAddIncome: () => void;
  onAddExpense: () => void;
  onOpenAi: () => void;
  onDismissToday: () => void;
}

export function DailyReminderCard({
  today,
  onAddIncome,
  onAddExpense,
  onOpenAi,
  onDismissToday,
}: DailyReminderCardProps) {
  const prompt = getDailyReminderPrompt(today);

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[var(--primary)]/25 p-3.5 sm:p-4 shadow-xs animate-fade-slide"
      style={{
        background:
          'linear-gradient(135deg, color-mix(in srgb, var(--primary) 12%, var(--surface)), color-mix(in srgb, var(--primary) 4%, var(--surface-elevated)))',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--primary)] text-white flex items-center justify-center shrink-0 shadow-xs">
            <BellRing className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-2.5 h-2.5" />
                {prompt.badge}
              </span>
            </div>
            <h3 className="font-display font-bold text-sm sm:text-base text-[var(--text)] mt-1">
              {prompt.title}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              {prompt.body}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismissToday}
          aria-label="Dismiss reminder for today"
          title="Nothing today"
          className="w-7 h-7 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text-muted)] hover:text-[var(--text)] shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onAddIncome}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[var(--success)] text-white text-xs font-bold shadow-xs hover:opacity-95"
        >
          <Plus className="w-3.5 h-3.5" />
          Cash In
        </button>
        <button
          type="button"
          onClick={onAddExpense}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[var(--danger)] text-white text-xs font-bold shadow-xs hover:opacity-95"
        >
          <Minus className="w-3.5 h-3.5" />
          Cash Out
        </button>
        <button
          type="button"
          onClick={onOpenAi}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
          AI Quick Entry
        </button>
        <button
          type="button"
          onClick={onDismissToday}
          className="ml-auto text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] px-2 py-1"
        >
          Nothing today
        </button>
      </div>
    </div>
  );
}
