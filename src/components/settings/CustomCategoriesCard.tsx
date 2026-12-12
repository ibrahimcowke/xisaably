import React, { useEffect, useState } from 'react';
import { Plus, Tag, Trash2 } from 'lucide-react';
import {
  addCustomCategory,
  CATEGORIES_CHANGED_EVENT,
  CATEGORY_ICON_OPTIONS,
  deleteCustomCategory,
  getBuiltInIconByKey,
  listCustomCategories,
  type CategoryKind,
  type CustomCategory,
} from '../../services/database/customCategories';
import { Button, FinancialCard } from '../ui/Primitives';

export function CustomCategoriesCard() {
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [name, setName] = useState('');
  const [iconKey, setIconKey] = useState('tag');
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<CustomCategory[]>(() => listCustomCategories());

  useEffect(() => {
    const sync = () => setItems(listCustomCategories());
    window.addEventListener(CATEGORIES_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CATEGORIES_CHANGED_EVENT, sync);
  }, []);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = addCustomCategory({ name, kind, icon: iconKey });
    if (!res.ok) {
      setError(res.error || 'Could not add category.');
      return;
    }
    setName('');
    setItems(listCustomCategories());
  };

  const expenseItems = items.filter((c) => c.kind === 'expense');
  const incomeItems = items.filter((c) => c.kind === 'income');

  return (
    <FinancialCard
      title="Custom Categories & Icons"
      subtitle="Create your own Income or Expense categories with built-in icons"
    >
      <form onSubmit={handleAdd} className="space-y-3.5">
        {/* Kind Toggle + Name */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-4 grid grid-cols-2 gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70">
            <button
              type="button"
              onClick={() => setKind('expense')}
              className={`h-8 rounded-lg text-xs font-semibold transition-all ${
                kind === 'expense'
                  ? 'bg-[var(--danger)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => setKind('income')}
              className={`h-8 rounded-lg text-xs font-semibold transition-all ${
                kind === 'income'
                  ? 'bg-[var(--success)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              Income
            </button>
          </div>
          <div className="sm:col-span-6">
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                kind === 'expense'
                  ? 'e.g. Qat, Barber, Pets, Laundry'
                  : 'e.g. YouTube, Consulting, Commission'
              }
              maxLength={32}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs sm:text-sm text-[var(--text)]"
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" className="w-full h-10">
              <Plus className="w-3.5 h-3.5" />
              Add
            </Button>
          </div>
        </div>

        {/* Built-in Icon Picker Grid */}
        <div>
          <div className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
            Choose an Icon
          </div>
          <div className="grid grid-cols-7 sm:grid-cols-9 md:grid-cols-12 gap-1.5 max-h-40 overflow-y-auto p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40">
            {CATEGORY_ICON_OPTIONS.map(({ key, label, Icon }) => {
              const active = iconKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => setIconKey(key)}
                  className={`h-9 rounded-lg border flex items-center justify-center transition-all ${
                    active
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs scale-105'
                      : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--primary)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-[var(--danger)]/30 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}
      </form>

      {/* Saved Custom Categories */}
      {items.length > 0 ? (
        <div className="mt-4 pt-3.5 border-t border-[var(--border)] space-y-3">
          {expenseItems.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Custom Expense ({expenseItems.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {expenseItems.map((c) => {
                  const Icon = getBuiltInIconByKey(c.icon) || Tag;
                  return (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text)]"
                    >
                      <Icon className="w-3.5 h-3.5 text-[var(--danger)]" />
                      <span className="font-medium">{c.name}</span>
                      <button
                        type="button"
                        title={`Delete ${c.name}`}
                        onClick={() => {
                          deleteCustomCategory(c.id);
                          setItems(listCustomCategories());
                        }}
                        className="p-0.5 rounded-full text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {incomeItems.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Custom Income ({incomeItems.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {incomeItems.map((c) => {
                  const Icon = getBuiltInIconByKey(c.icon) || Tag;
                  return (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text)]"
                    >
                      <Icon className="w-3.5 h-3.5 text-[var(--success)]" />
                      <span className="font-medium">{c.name}</span>
                      <button
                        type="button"
                        title={`Delete ${c.name}`}
                        onClick={() => {
                          deleteCustomCategory(c.id);
                          setItems(listCustomCategories());
                        }}
                        className="p-0.5 rounded-full text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 text-xs text-[var(--text-muted)]">
          No custom categories yet. Create one above and it will appear instantly in transactions, budgets, and wallet alert tagging.
        </div>
      )}
    </FinancialCard>
  );
}
