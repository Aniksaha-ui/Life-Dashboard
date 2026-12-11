import { ArrowLeft, CalendarRange, Receipt, TrendingUp, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { ReportLoadingOverlay } from "../components/ReportLoadingOverlay";
import { CategoryWeeklyChart } from "./components/CategoryWeeklyChart";
import { CategoryWeeklyFilters } from "./components/CategoryWeeklyFilters";
import { CategoryWeeklyTable } from "./components/CategoryWeeklyTable";
import { useCategoryWeekly } from "./hooks/useCategoryWeekly";
import { formatBdt } from "./utils/categoryWeeklyMapper";

export default function CategoryWeeklyPage() {
  const state = useCategoryWeekly();
  const { report } = state;
  const metrics = report
    ? [
        {
          label: "Total Spend",
          value: formatBdt(report.totalAmount),
          icon: Wallet,
          tone: "bg-amber-50 text-amber-700",
        },
        {
          label: "Weekly Average",
          value: formatBdt(report.averageWeekly),
          icon: CalendarRange,
          tone: "bg-primary-50 text-primary-700",
        },
        {
          label: "Peak Week",
          value: report.peakWeek
            ? `${report.peakWeek.label} · ${report.peakWeek.rangeLabel}`
            : "N/A",
          icon: TrendingUp,
          tone: "bg-cyan-50 text-cyan-700",
        },
        {
          label: "Transactions",
          value: String(report.totalTransactions),
          icon: Receipt,
          tone: "bg-emerald-50 text-emerald-700",
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-cyan-100 bg-gradient-to-br from-cyan-50 via-white to-white p-5 shadow-sm sm:p-6">
        <Link
          to="/reports"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700"
        >
          <ArrowLeft className="h-4 w-4" />
          All reports
        </Link>
        <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold text-slate-900">
          <CalendarRange className="h-6 w-6 text-cyan-700" />
          Weekly Category Report
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pick one or more categories and see what each spent, week by week.
        </p>
      </header>
      <CategoryWeeklyFilters
        options={state.options}
        selectedIds={state.selectedIds}
        fromDate={state.fromDate}
        toDate={state.toDate}
        dateError={state.dateError}
        loading={state.loading}
        onToggle={state.toggleCategory}
        onSelectAll={() => state.setSelectedIds(state.options.map((o) => o.id))}
        onClearSelection={() => state.setSelectedIds([])}
        onFromDateChange={state.setFromDate}
        onToDateChange={state.setToDate}
        onReset={() => {
          state.setFromDate(state.defaultDateRange.fromDate);
          state.setToDate(state.defaultDateRange.toDate);
        }}
        onRefresh={() => void state.refresh()}
      />
      {state.loading ? (
        <ReportLoadingOverlay />
      ) : !state.selectedIds.length ? (
        <section className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center text-sm font-medium text-slate-600 shadow-sm">
          Select at least one category to see its weekly report.
        </section>
      ) : report && report.weeks.length ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <article
                  key={metric.label}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-xl ${metric.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {metric.label}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {metric.value}
                  </p>
                </article>
              );
            })}
          </section>
          <CategoryWeeklyChart report={report} />
          <CategoryWeeklyTable report={report} />
        </>
      ) : null}
    </div>
  );
}
