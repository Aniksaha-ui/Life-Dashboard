import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Circle,
  FileWarning,
  Flame,
  ListChecks,
  Loader2,
  Receipt,
  RefreshCcw,
  ShieldCheck,
  Sunrise,
} from "lucide-react";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/EmptyState";
import { PageLoadingState } from "../../components/PageLoadingState";
import { logHabitToday, toggleTask } from "../tasks-habits/api/queries";
import { AiSummaryCard } from "./components/AiSummaryCard";
import { QuickAddBar } from "./components/QuickAddBar";
import { useDailyBriefing } from "./hooks/useDailyBriefing";

type BriefingSectionTab =
  | "all"
  | "tasks"
  | "habits"
  | "bills"
  | "documents"
  | "budgets";

const sectionTabs: Array<{ id: BriefingSectionTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "tasks", label: "Tasks" },
  { id: "habits", label: "Habits" },
  { id: "bills", label: "Bills" },
  { id: "documents", label: "Documents" },
  { id: "budgets", label: "Budgets" },
];

const priorityBadge: Record<string, string> = {
  high: "bg-rose-50 text-rose-700 ring-rose-200",
  medium: "bg-amber-50 text-amber-700 ring-amber-200",
  low: "bg-slate-100 text-slate-600 ring-slate-200",
};

const budgetTone: Record<
  string,
  { badge: string; bar: string; label: string }
> = {
  exceeded: {
    badge: "bg-rose-50 text-rose-700 ring-rose-200",
    bar: "bg-rose-500",
    label: "Exceeded",
  },
  warning: {
    badge: "bg-amber-50 text-amber-700 ring-amber-200",
    bar: "bg-amber-500",
    label: "Warning",
  },
  watch: {
    badge: "bg-sky-50 text-sky-700 ring-sky-200",
    bar: "bg-sky-500",
    label: "Watch",
  },
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatLongDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
}

function formatShortDate(date?: string | null) {
  if (!date) return "No date";
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
}

function daysFromBase(targetDate?: string | null, baseDate?: string) {
  if (!targetDate) return null;
  const target = new Date(`${targetDate.slice(0, 10)}T00:00:00`);
  const base = baseDate
    ? new Date(`${baseDate.slice(0, 10)}T00:00:00`)
    : new Date(new Date().toDateString());
  if (Number.isNaN(target.getTime()) || Number.isNaN(base.getTime())) {
    return null;
  }
  return Math.round((target.getTime() - base.getTime()) / 86400000);
}

function formatMoney(amount: number | string) {
  const numeric = Number(amount);
  if (Number.isNaN(numeric)) return String(amount);
  return `BDT ${numeric.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function DailyBriefingPage() {
  const { briefing, isLoading, isRefreshing, refresh } = useDailyBriefing();
  const [activeTab, setActiveTab] = useState<BriefingSectionTab>("all");
  const [busyTaskId, setBusyTaskId] = useState<string | number | null>(null);
  const [busyHabitId, setBusyHabitId] = useState<string | number | null>(null);

  if (isLoading) return <PageLoadingState />;
  if (!briefing) {
    return (
      <EmptyState
        title="No briefing available"
        subtitle="Try refreshing the page."
        icon={Sunrise}
      />
    );
  }

  const habitsDoneCount = briefing.habits.filter((h) => h.done_today).length;
  const habitPct = briefing.habits.length
    ? Math.round((habitsDoneCount / briefing.habits.length) * 100)
    : 0;
  const overdueTasksCount = briefing.tasks_due.filter((t) => {
    const diff = daysFromBase(t.due_date, briefing.date);
    return diff !== null && diff < 0;
  }).length;

  const nothingToFlag =
    briefing.tasks_due.length === 0 &&
    briefing.bills_due_soon.length === 0 &&
    briefing.documents_expiring.length === 0 &&
    briefing.budgets_at_risk.length === 0;

  const overviewCards = [
    {
      label: "Tasks Due",
      value: String(briefing.tasks_due.length),
      hint:
        overdueTasksCount > 0
          ? `${overdueTasksCount} overdue`
          : "Due today or overdue",
      icon: CalendarCheck,
      iconClassName: "bg-primary-50 text-primary-600",
      valueClassName: overdueTasksCount > 0 ? "text-rose-600" : "",
    },
    {
      label: "Habits Done",
      value: `${habitsDoneCount}/${briefing.habits.length}`,
      hint: briefing.habits.length ? `${habitPct}% completed today` : "No active habits",
      icon: Flame,
      iconClassName: "bg-amber-50 text-amber-600",
      valueClassName:
        briefing.habits.length > 0 && habitsDoneCount === briefing.habits.length
          ? "text-emerald-600"
          : "",
    },
    {
      label: "Bills Soon",
      value: String(briefing.bills_due_soon.length),
      hint: "Due within 7 days",
      icon: Receipt,
      iconClassName: "bg-rose-50 text-rose-600",
      valueClassName: briefing.bills_due_soon.length > 0 ? "text-rose-600" : "",
    },
    {
      label: "Docs Expiring",
      value: String(briefing.documents_expiring.length),
      hint: "Within 30 days",
      icon: FileWarning,
      iconClassName: "bg-amber-50 text-amber-600",
      valueClassName:
        briefing.documents_expiring.length > 0 ? "text-amber-600" : "",
    },
    {
      label: "Budgets at Risk",
      value: String(briefing.budgets_at_risk.length),
      hint: "Watch, warning or exceeded",
      icon: AlertTriangle,
      iconClassName: "bg-violet-50 text-violet-600",
      valueClassName:
        briefing.budgets_at_risk.length > 0 ? "text-rose-600" : "",
    },
  ];

  const handleToggleTask = async (taskId: string | number) => {
    setBusyTaskId(taskId);
    try {
      await toggleTask(taskId);
      toast.success("Task marked complete.");
      await refresh(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update task.",
      );
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleToggleHabit = async (
    habitId: string | number,
    nextCompleted: boolean,
  ) => {
    setBusyHabitId(habitId);
    try {
      await logHabitToday(habitId, nextCompleted);
      await refresh(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update habit.",
      );
    } finally {
      setBusyHabitId(null);
    }
  };

  const showSection = (id: BriefingSectionTab) =>
    activeTab === "all" || activeTab === id;

  return (
    <div className="app-management-page space-y-5 md:space-y-6">
      <header className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 via-white to-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-primary-700 ring-1 ring-primary-100">
              <Sunrise className="h-3.5 w-3.5 text-amber-500" />
              {formatLongDate(briefing.date)}
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {getGreeting()}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Everything that needs your attention today — tasks, habits, bills,
              documents and budgets in one place.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap lg:justify-end xl:shrink-0">
            <Link
              to="/tasks-habits"
              className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-50 text-primary-600 sm:h-6 sm:w-6">
                <ListChecks className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </span>
              <span className="truncate">Tasks</span>
            </Link>
            <Link
              to="/document-vault"
              className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-50 text-amber-600 sm:h-6 sm:w-6">
                <ShieldCheck className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </span>
              <span className="truncate">Vault</span>
            </Link>
            <button
              type="button"
              onClick={() => void refresh(true)}
              disabled={isRefreshing}
              className="flex flex-col items-center gap-1.5 rounded-xl bg-primary-600 px-2 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-700 disabled:opacity-70 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15 sm:h-6 sm:w-6">
                <RefreshCcw
                  className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${
                    isRefreshing ? "animate-spin" : ""
                  }`}
                />
              </span>
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      <section
        aria-label="Daily summary"
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:scroll-px-5 sm:px-5 md:mx-0 md:grid md:scroll-px-0 md:grid-cols-6 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-5 [&::-webkit-scrollbar]:hidden"
      >
        {overviewCards.map(
          (
            { label, value, hint, icon: Icon, iconClassName, valueClassName },
            index,
          ) => (
            <article
              key={label}
              className={`flex min-w-[10.5rem] shrink-0 snap-start flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:min-w-0 xl:col-span-1 ${
                index < 3 ? "md:col-span-2" : "md:col-span-3"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${iconClassName}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="min-w-0">
                <p
                  className={`truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums ${valueClassName}`}
                >
                  {value}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {hint}
                </p>
              </div>
            </article>
          ),
        )}
      </section>

      <QuickAddBar onSaved={() => void refresh(true)} />
      <AiSummaryCard />

      {nothingToFlag && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3.5 text-sm font-medium text-emerald-800 shadow-xs">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-emerald-600 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <span>
            Nothing urgent today. Tasks, bills, documents and budgets all look
            clear.
          </span>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Briefing sections"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-5 sm:px-5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {sectionTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? "bg-primary-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {showSection("tasks") && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-600">
                  <CalendarCheck className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-slate-900">
                    Tasks due or overdue
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {briefing.tasks_due.length === 0
                      ? "All caught up"
                      : `${briefing.tasks_due.length} pending`}
                  </p>
                </div>
              </div>
              <Link
                to="/tasks-habits"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50"
              >
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {briefing.tasks_due.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No tasks due today
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Use Quick add above or visit Tasks &amp; Habits to plan ahead.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {briefing.tasks_due.map((task) => {
                  const diff = daysFromBase(task.due_date, briefing.date);
                  const isOverdue = diff !== null && diff < 0;
                  const isBusy = busyTaskId === task.id;
                  return (
                    <li
                      key={task.id}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70"
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleTask(task.id)}
                        aria-label={`Complete "${task.title}"`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-300 transition-colors hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin text-primary-600" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset ${
                              priorityBadge[task.priority] ?? priorityBadge.low
                            }`}
                          >
                            {task.priority}
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              isOverdue ? "text-rose-600" : "text-slate-500"
                            }`}
                          >
                            {isOverdue
                              ? `Overdue · ${formatShortDate(task.due_date)}`
                              : `Due ${formatShortDate(task.due_date)}`}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {showSection("habits") && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600">
                    <Flame className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900">
                      Today's habits
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      {briefing.habits.length === 0
                        ? "None configured"
                        : `${habitsDoneCount} of ${briefing.habits.length} completed`}
                    </p>
                  </div>
                </div>
                <Link
                  to="/tasks-habits"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50"
                >
                  Manage <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {briefing.habits.length > 0 && (
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${habitPct}%` }}
                  />
                </div>
              )}
            </div>
            {briefing.habits.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No habits set up yet
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Build daily momentum by adding your first habit.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {briefing.habits.map((habit) => {
                  const isBusy = busyHabitId === habit.id;
                  return (
                    <li
                      key={habit.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70"
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleToggleHabit(habit.id, !habit.done_today)
                        }
                        className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full">
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin text-primary-600" />
                          ) : habit.done_today ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                          ) : (
                            <Circle className="h-5 w-5 text-slate-300" />
                          )}
                        </span>
                        <span
                          className={`truncate text-sm font-semibold ${
                            habit.done_today
                              ? "text-slate-400 line-through"
                              : "text-slate-900"
                          }`}
                        >
                          {habit.name}
                        </span>
                      </button>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          habit.done_today
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-500 ring-slate-200"
                        }`}
                      >
                        {habit.done_today ? "Done" : "Pending"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {showSection("bills") && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-600">
                  <Receipt className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-slate-900">
                    Bills due within 7 days
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Upcoming payment obligations
                  </p>
                </div>
              </div>
              <Link
                to="/recurring-expenses"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50"
              >
                Recurring <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {briefing.bills_due_soon.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No bills due soon
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Nothing upcoming in the next 7 days.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {briefing.bills_due_soon.map((bill) => {
                  const diff = daysFromBase(bill.due_date, briefing.date);
                  const dueHint =
                    diff === null
                      ? bill.due_date
                      : diff < 0
                        ? `Overdue ${Math.abs(diff)}d`
                        : diff === 0
                          ? "Due today"
                          : `In ${diff}d · ${formatShortDate(bill.due_date)}`;
                  return (
                    <li
                      key={bill.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {bill.name}
                        </p>
                        <p
                          className={`mt-0.5 text-xs font-medium ${
                            diff !== null && diff <= 1
                              ? "text-rose-600"
                              : "text-slate-500"
                          }`}
                        >
                          {dueHint}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                        {formatMoney(bill.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {showSection("documents") && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600">
                  <FileWarning className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-slate-900">
                    Documents expiring within 30 days
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Renewals and validity reminders
                  </p>
                </div>
              </div>
              <Link
                to="/document-vault"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50"
              >
                Vault <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {briefing.documents_expiring.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No documents expiring soon
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  All tracked documents are valid beyond 30 days.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {briefing.documents_expiring.map((doc) => {
                  const diff = daysFromBase(doc.expiry_date, briefing.date);
                  const isExpired = diff !== null && diff < 0;
                  return (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {doc.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Expires {formatShortDate(doc.expiry_date)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          isExpired
                            ? "bg-rose-50 text-rose-700 ring-rose-200"
                            : "bg-amber-50 text-amber-700 ring-amber-200"
                        }`}
                      >
                        {isExpired
                          ? "Expired"
                          : diff === 0
                            ? "Today"
                            : `${diff}d left`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {showSection("budgets") && (
          <section
            className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${
              activeTab === "all" ? "lg:col-span-2" : "lg:col-span-2"
            }`}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-600">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-slate-900">
                    Budgets at risk
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Categories approaching or over their spending limit
                  </p>
                </div>
              </div>
              <Link
                to="/budgets"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50"
              >
                Budgets <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {briefing.budgets_at_risk.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  All budgets are on track
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  No categories have crossed 50% watch thresholds yet.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {briefing.budgets_at_risk.map((budget) => {
                  const pct = Math.max(
                    0,
                    Number(budget.progress_percent ?? 0),
                  );
                  const tone =
                    budgetTone[budget.warning_level ?? "watch"] ??
                    budgetTone.watch;
                  return (
                    <li key={budget.id} className="space-y-2 px-4 py-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {budget.category_name || "Category"}
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-bold text-slate-700 tabular-nums">
                            {pct}% used
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${tone.badge}`}
                          >
                            {tone.label}
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${tone.bar}`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
