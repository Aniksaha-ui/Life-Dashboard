import { RefreshCcw } from "lucide-react";
import {
  outlinedControlClass,
  OutlinedField,
} from "../../../../components/OutlinedField";
import type { WeeklyCategoryOption } from "../types";

export function CategoryWeeklyFilters({
  options,
  selectedIds,
  fromDate,
  toDate,
  dateError,
  loading,
  onToggle,
  onSelectAll,
  onClearSelection,
  onFromDateChange,
  onToDateChange,
  onReset,
  onRefresh,
}: {
  options: WeeklyCategoryOption[];
  selectedIds: string[];
  fromDate: string;
  toDate: string;
  dateError: string;
  loading: boolean;
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onFromDateChange: (value: string) => void;
  onToDateChange: (value: string) => void;
  onReset: () => void;
  onRefresh: () => void;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <OutlinedField label="From date">
          <input
            type="date"
            value={fromDate}
            max={toDate || undefined}
            onChange={(event) => onFromDateChange(event.target.value)}
            className={outlinedControlClass}
          />
        </OutlinedField>
        <OutlinedField label="To date">
          <input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(event) => onToDateChange(event.target.value)}
            className={outlinedControlClass}
          />
        </OutlinedField>
        <div className="flex items-center gap-2 xl:col-span-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 md:flex-none"
          >
            Reset filters
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh report"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary-600 px-3 text-white disabled:opacity-60"
          >
            <RefreshCcw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>
      {dateError && (
        <p className="text-sm font-medium text-rose-600">{dateError}</p>
      )}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Categories ({selectedIds.length} selected)
          </p>
          <div className="flex gap-3 text-xs font-semibold text-primary-600">
            <button type="button" onClick={onSelectAll}>
              Select all
            </button>
            <button type="button" onClick={onClearSelection}>
              Clear
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => {
            const active = selectedIds.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggle(option.id)}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "border-primary-600 bg-primary-600 text-white"
                    : "border-slate-300 bg-white text-slate-600 hover:border-primary-300"
                }`}
              >
                {option.name}
              </button>
            );
          })}
          {!options.length && (
            <p className="text-sm text-slate-500">No expense categories yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}
