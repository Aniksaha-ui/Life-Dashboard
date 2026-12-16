import {
  AlertTriangle,
  CalendarCheck,
  FileWarning,
  Flame,
  Receipt,
  Sunrise,
} from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLoadingState } from "../../components/PageLoadingState";
import { AiSummaryCard } from "./components/AiSummaryCard";
import { QuickAddBar } from "./components/QuickAddBar";
import { useDailyBriefing } from "./hooks/useDailyBriefing";

// Dates arrive as YYYY-MM-DD, which sorts correctly as plain text.
const isPast = (date: string) => date.slice(0, 10) < new Date().toLocaleDateString("en-CA");

function formatDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export default function DailyBriefingPage() {
  const { briefing, isLoading, refresh } = useDailyBriefing();

  if (isLoading) return <PageLoadingState />;
  if (!briefing) return <EmptyState title="No briefing available" subtitle="Try refreshing the page." icon={Sunrise} />;

  const nothingToFlag =
    briefing.tasks_due.length === 0 &&
    briefing.bills_due_soon.length === 0 &&
    briefing.documents_expiring.length === 0 &&
    briefing.budgets_at_risk.length === 0;

  return (
    <div className="app-management-page space-y-6">
      <div className="app-page-header">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Sunrise className="h-6 w-6 text-amber-500" /> Good day
        </h1>
        <p className="mt-1 text-sm text-slate-500">{formatDate(briefing.date)} — here's everything that needs your attention.</p>
      </div>

      <QuickAddBar onSaved={() => void refresh()} />
      <AiSummaryCard />

      {nothingToFlag && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
          Nothing urgent today. Tasks, bills, documents and budgets all look clear.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 p-4">
            <CalendarCheck className="h-4 w-4 text-primary-600" />
            <h2 className="text-sm font-semibold text-slate-900">Tasks due or overdue</h2>
          </div>
          {briefing.tasks_due.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No tasks due today.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {briefing.tasks_due.map((task) => (
                <li key={task.id} className="flex items-center justify-between p-3 text-sm">
                  <span className="text-slate-900">{task.title}</span>
                  <span className="text-xs text-slate-500">{task.due_date}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 p-4">
            <Flame className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900">Today's habits</h2>
          </div>
          {briefing.habits.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No habits set up yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {briefing.habits.map((habit) => (
                <li key={habit.id} className="flex items-center justify-between p-3 text-sm">
                  <span className="text-slate-900">{habit.name}</span>
                  <span className={habit.done_today ? "text-xs font-medium text-emerald-600" : "text-xs text-slate-400"}>
                    {habit.done_today ? "Done" : "Not yet"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 p-4">
            <Receipt className="h-4 w-4 text-rose-500" />
            <h2 className="text-sm font-semibold text-slate-900">Bills overdue or due within 7 days</h2>
          </div>
          {briefing.bills_due_soon.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No overdue bills or bills due soon.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {briefing.bills_due_soon.map((bill) => (
                <li key={bill.id} className="flex items-center justify-between p-3 text-sm">
                  <span className="text-slate-900">{bill.name}</span>
                  <span className={`text-xs ${isPast(bill.due_date) ? "font-medium text-rose-600" : "text-slate-500"}`}>
                    {isPast(bill.due_date) ? "Overdue · " : ""}{bill.due_date} · {bill.amount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 p-4">
            <FileWarning className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-slate-900">Documents expired or expiring within 30 days</h2>
          </div>
          {briefing.documents_expiring.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No expired documents or documents expiring soon.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {briefing.documents_expiring.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between p-3 text-sm">
                  <span className="text-slate-900">{doc.name}</span>
                  <span className={`text-xs ${isPast(doc.expiry_date) ? "font-medium text-rose-600" : "text-amber-600"}`}>
                    {isPast(doc.expiry_date) ? "Expired · " : ""}{doc.expiry_date}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2 border-b border-slate-100 p-4">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            <h2 className="text-sm font-semibold text-slate-900">Budgets at risk</h2>
          </div>
          {briefing.budgets_at_risk.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">All budgets are on track.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {briefing.budgets_at_risk.map((budget) => (
                <li key={budget.id} className="flex items-center justify-between p-3 text-sm">
                  <span className="text-slate-900">{budget.category_name}</span>
                  <span className="text-xs font-medium text-rose-600">
                    {budget.progress_percent}% used · {budget.warning_level}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
