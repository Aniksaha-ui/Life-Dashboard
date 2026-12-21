import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  Flame,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { DataTable } from "../../components/DataTable";
import { MobileRecordDrawer } from "../../components/MobileRecordDrawer";
import { Modal } from "../../components/Modal";
import {
  OutlinedField,
  openDatePicker,
  outlinedControlClass,
} from "../../components/OutlinedField";
import { PageLoadingState } from "../../components/PageLoadingState";
import { useTasksHabits } from "./hooks/useTasksHabits";
import type {
  HabitApiItem,
  HabitFormValues,
  TaskApiItem,
  TaskFormValues,
  TaskPriority,
} from "./types";

type TaskFilterTab = "all" | "pending" | "overdue" | "done";
type HabitFrequencyFilter = "all" | "daily" | "weekly";

const emptyTask: TaskFormValues = {
  title: "",
  notes: "",
  due_date: "",
  priority: "medium",
};

const emptyHabit: HabitFormValues = {
  name: "",
  frequency: "daily",
};

const taskTabs: Array<{ id: TaskFilterTab; label: string }> = [
  { id: "all", label: "All tasks" },
  { id: "pending", label: "Pending" },
  { id: "overdue", label: "Overdue" },
  { id: "done", label: "Completed" },
];

const priorityMeta: Record<
  TaskPriority,
  { label: string; badgeClassName: string; iconClassName: string }
> = {
  high: {
    label: "High",
    badgeClassName: "bg-rose-50 text-rose-700 ring-rose-200",
    iconClassName: "bg-rose-50 text-rose-600",
  },
  medium: {
    label: "Medium",
    badgeClassName: "bg-amber-50 text-amber-700 ring-amber-200",
    iconClassName: "bg-amber-50 text-amber-600",
  },
  low: {
    label: "Low",
    badgeClassName: "bg-slate-100 text-slate-600 ring-slate-200",
    iconClassName: "bg-slate-100 text-slate-600",
  },
};

function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function isTaskOverdue(task: TaskApiItem, today: string) {
  return (
    task.status === "pending" &&
    Boolean(task.due_date) &&
    task.due_date!.slice(0, 10) < today
  );
}

function formatDateLabel(value?: string | null) {
  if (!value) return "No due date";
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function TasksHabitsPage() {
  const state = useTasksHabits();
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<TaskFilterTab>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all",
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [habitFrequencyFilter, setHabitFrequencyFilter] =
    useState<HabitFrequencyFilter>("all");

  const [selectedTask, setSelectedTask] = useState<TaskApiItem | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskApiItem | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormValues>(emptyTask);
  const [taskError, setTaskError] = useState("");

  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitApiItem | null>(null);
  const [habitForm, setHabitForm] = useState<HabitFormValues>(emptyHabit);
  const [habitError, setHabitError] = useState("");

  const [saving, setSaving] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | number | null>(null);
  const [busyHabitId, setBusyHabitId] = useState<string | number | null>(null);

  const today = useMemo(() => todayIso(), []);

  const pendingTasks = useMemo(
    () => state.tasks.filter((t) => t.status === "pending"),
    [state.tasks],
  );
  const overdueTasks = useMemo(
    () => state.tasks.filter((t) => isTaskOverdue(t, today)),
    [state.tasks, today],
  );
  const doneTasks = useMemo(
    () => state.tasks.filter((t) => t.status === "done"),
    [state.tasks],
  );

  const habitsDoneToday = useMemo(
    () => state.habits.filter((h) => h.done_today).length,
    [state.habits],
  );
  const bestStreak = useMemo(
    () => state.habits.reduce((max, h) => Math.max(max, h.streak || 0), 0),
    [state.habits],
  );
  const habitPct = state.habits.length
    ? Math.round((habitsDoneToday / state.habits.length) * 100)
    : 0;

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return state.tasks.filter((task) => {
      if (statusTab === "pending" && task.status !== "pending") return false;
      if (statusTab === "done" && task.status !== "done") return false;
      if (statusTab === "overdue" && !isTaskOverdue(task, today)) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter)
        return false;
      if (query) {
        const haystack =
          `${task.title} ${task.notes ?? ""} ${task.due_date ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [state.tasks, statusTab, priorityFilter, search, today]);

  const filteredHabits = useMemo(() => {
    if (habitFrequencyFilter === "all") return state.habits;
    return state.habits.filter((h) => h.frequency === habitFrequencyFilter);
  }, [state.habits, habitFrequencyFilter]);

  const mobileTaskGroups = useMemo(() => {
    const buckets: Array<{ label: string; items: TaskApiItem[] }> = [
      { label: "Overdue", items: [] },
      { label: "Today & Upcoming", items: [] },
      { label: "No Due Date", items: [] },
      { label: "Completed", items: [] },
    ];
    for (const task of filteredTasks) {
      if (task.status === "done") buckets[3].items.push(task);
      else if (isTaskOverdue(task, today)) buckets[0].items.push(task);
      else if (task.due_date) buckets[1].items.push(task);
      else buckets[2].items.push(task);
    }
    return buckets.filter((group) => group.items.length > 0);
  }, [filteredTasks, today]);

  const openTaskModal = (task: TaskApiItem | null) => {
    setSelectedTask(null);
    setEditingTask(task);
    setTaskError("");
    setTaskForm(
      task
        ? {
            title: task.title,
            notes: task.notes || "",
            due_date: task.due_date ? task.due_date.slice(0, 10) : "",
            priority: task.priority,
          }
        : emptyTask,
    );
    setIsTaskModalOpen(true);
  };

  const openHabitModal = (habit: HabitApiItem | null) => {
    setEditingHabit(habit);
    setHabitError("");
    setHabitForm(
      habit
        ? { name: habit.name, frequency: habit.frequency }
        : emptyHabit,
    );
    setIsHabitModalOpen(true);
  };

  const handleToggleTask = async (taskId: string | number) => {
    setBusyTaskId(taskId);
    try {
      await state.toggleTaskStatus(taskId);
      if (selectedTask?.id === taskId) {
        setSelectedTask((prev) =>
          prev
            ? {
                ...prev,
                status: prev.status === "done" ? "pending" : "done",
              }
            : null,
        );
      }
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleLogHabit = async (
    habitId: string | number,
    completed: boolean,
  ) => {
    setBusyHabitId(habitId);
    try {
      await state.logHabit(habitId, completed);
    } finally {
      setBusyHabitId(null);
    }
  };

  const submitTask = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTaskError("");
    try {
      await state.saveTask(taskForm, editingTask);
      setIsTaskModalOpen(false);
    } catch (error) {
      setTaskError(
        error instanceof Error ? error.message : "Unable to save task.",
      );
    } finally {
      setSaving(false);
    }
  };

  const submitHabit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setHabitError("");
    try {
      await state.saveHabit(habitForm, editingHabit);
      setIsHabitModalOpen(false);
    } catch (error) {
      setHabitError(
        error instanceof Error ? error.message : "Unable to save habit.",
      );
    } finally {
      setSaving(false);
    }
  };

  const removeTask = async (task: TaskApiItem) => {
    if (window.confirm(`Delete "${task.title}"? This cannot be undone.`)) {
      await state.removeTask(task.id);
      if (selectedTask?.id === task.id) setSelectedTask(null);
    }
  };

  const removeHabit = async (habit: HabitApiItem) => {
    if (window.confirm(`Delete "${habit.name}"? This cannot be undone.`)) {
      await state.removeHabit(habit.id);
    }
  };

  const activeFilterCount = [priorityFilter !== "all"].filter(Boolean).length;
  const hasActiveFilters =
    activeFilterCount > 0 || statusTab !== "all" || search.trim() !== "";

  const clearFilters = () => {
    setSearch("");
    setStatusTab("all");
    setPriorityFilter("all");
  };

  const taskColumns = useMemo<ColumnDef<TaskApiItem>[]>(
    () => [
      {
        id: "task",
        header: "Task",
        cell: ({ row }) => {
          const task = row.original;
          const isBusy = busyTaskId === task.id;
          return (
            <div className="flex min-w-[14rem] items-center gap-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={(event) => {
                  event.stopPropagation();
                  void handleToggleTask(task.id);
                }}
                aria-label="Toggle task status"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-slate-100 disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary-600" />
                ) : task.status === "done" ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                ) : (
                  <Circle className="h-5 w-5 text-slate-300" />
                )}
              </button>
              <div className="min-w-0">
                <p
                  className={`max-w-md break-words font-semibold ${
                    task.status === "done"
                      ? "text-slate-400 line-through"
                      : "text-slate-900"
                  }`}
                >
                  {task.title}
                </p>
                {task.notes && (
                  <p className="mt-0.5 max-w-md truncate text-xs text-slate-500">
                    {task.notes}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: "priority",
        header: "Priority",
        cell: ({ row }) => {
          const meta =
            priorityMeta[row.original.priority] ?? priorityMeta.medium;
          return (
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.badgeClassName}`}
            >
              {meta.label}
            </span>
          );
        },
      },
      {
        id: "due_date",
        header: "Due Date",
        cell: ({ row }) => {
          const task = row.original;
          const overdue = isTaskOverdue(task, today);
          return (
            <div className="whitespace-nowrap">
              <p
                className={`text-sm font-medium ${
                  overdue ? "text-rose-600" : "text-slate-800"
                }`}
              >
                {formatDateLabel(task.due_date)}
              </p>
              {overdue && (
                <p className="text-[11px] font-semibold text-rose-500">
                  Overdue
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => {
          const done = row.original.status === "done";
          return (
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                done
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-primary-50 text-primary-700 ring-primary-200"
              }`}
            >
              {done ? "Completed" : "Pending"}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const task = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedTask(task);
                }}
                aria-label="View task details"
                title="View details"
                className="rounded-lg p-2 text-primary-600 hover:bg-primary-50"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  openTaskModal(task);
                }}
                aria-label="Edit task"
                title="Edit task"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void removeTask(task);
                }}
                aria-label="Delete task"
                title="Delete task"
                className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        },
      },
    ],
    [busyTaskId, today],
  );

  if (state.isLoading) return <PageLoadingState />;

  const overviewCards = [
    {
      label: "Pending Tasks",
      value: String(pendingTasks.length),
      hint: "Open to-dos",
      icon: Clock,
      iconClassName: "bg-primary-50 text-primary-600",
      valueClassName: "",
    },
    {
      label: "Overdue",
      value: String(overdueTasks.length),
      hint: overdueTasks.length > 0 ? "Needs attention" : "Nothing overdue",
      icon: AlertCircle,
      iconClassName: "bg-rose-50 text-rose-600",
      valueClassName: overdueTasks.length > 0 ? "text-rose-600" : "",
    },
    {
      label: "Completed",
      value: String(doneTasks.length),
      hint: "Finished tasks",
      icon: CheckCircle2,
      iconClassName: "bg-emerald-50 text-emerald-600",
      valueClassName: doneTasks.length > 0 ? "text-emerald-600" : "",
    },
    {
      label: "Today's Habits",
      value: `${habitsDoneToday}/${state.habits.length}`,
      hint: bestStreak > 0 ? `Best streak: ${bestStreak}d` : "Start a streak",
      icon: Flame,
      iconClassName: "bg-amber-50 text-amber-600",
      valueClassName:
        state.habits.length > 0 && habitsDoneToday === state.habits.length
          ? "text-emerald-600"
          : "",
    },
  ];

  const selectedPriority = selectedTask
    ? priorityMeta[selectedTask.priority] ?? priorityMeta.medium
    : null;

  return (
    <div className="app-management-page space-y-5 md:space-y-6">
      <header className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 via-white to-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Tasks &amp; Habits
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Plan upcoming to-dos, prioritize deadlines and keep your daily
              habit streaks alive.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:justify-end xl:shrink-0">
            <button
              type="button"
              onClick={() => openHabitModal(null)}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-50 text-amber-600 sm:h-6 sm:w-6">
                <Flame className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </span>
              <span>New Habit</span>
            </button>
            <button
              type="button"
              onClick={() => openTaskModal(null)}
              className="flex flex-col items-center gap-1.5 rounded-xl bg-primary-600 px-2 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-700 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15 sm:h-6 sm:w-6">
                <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </span>
              <span>New Task</span>
            </button>
          </div>
        </div>
      </header>

      <section
        aria-label="Tasks and habits summary"
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:scroll-px-5 sm:px-5 md:mx-0 md:grid md:scroll-px-0 md:grid-cols-4 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        {overviewCards.map(
          ({ label, value, hint, icon: Icon, iconClassName, valueClassName }) => (
            <article
              key={label}
              className="flex min-w-[10.5rem] shrink-0 snap-start flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:min-w-0"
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

      {/* Tasks Search & Filter Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-3 p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search tasks</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search tasks by title or notes"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-primary-600 focus:shadow-[0_0_0_3px_rgb(41_92_171_/_0.12)]"
              />
            </label>
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="task-filters"
              className={`relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold md:hidden ${
                filtersOpen
                  ? "border-primary-600 bg-primary-50 text-primary-700"
                  : "border-slate-300 text-slate-700"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary-600 px-1 text-[11px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void state.refresh(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
              aria-label="Refresh tasks and habits"
              title="Refresh"
            >
              <RefreshCcw
                className={`h-4 w-4 ${state.isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          <div
            id="task-filters"
            className={`${
              filtersOpen ? "grid" : "hidden"
            } grid-cols-1 gap-3 pt-1 md:flex md:items-center md:justify-between`}
          >
            <div
              role="tablist"
              aria-label="Task status"
              className="-mx-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] sm:-mx-4 sm:px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
            >
              {taskTabs.map((tab) => {
                const active = statusTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusTab(tab.id)}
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

            <OutlinedField label="Priority" className="w-full md:w-48">
              <select
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(
                    event.target.value as "all" | TaskPriority,
                  )
                }
                className={outlinedControlClass}
              >
                <option value="all">All priorities</option>
                <option value="high">High priority</option>
                <option value="medium">Medium priority</option>
                <option value="low">Low priority</option>
              </select>
            </OutlinedField>
          </div>

          {/* Keep status tabs always accessible on phones even when Filters drawer is collapsed */}
          {!filtersOpen && (
            <div
              role="tablist"
              aria-label="Task status"
              className="-mx-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] sm:-mx-4 sm:px-4 md:hidden [&::-webkit-scrollbar]:hidden"
            >
              {taskTabs.map((tab) => {
                const active = statusTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusTab(tab.id)}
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
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-3 py-2.5 sm:px-4">
          <p className="text-xs text-slate-500">
            <span className="font-semibold text-slate-800">
              {filteredTasks.length}
            </span>{" "}
            {filteredTasks.length === 1 ? "task" : "tasks"} found
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:text-primary-800"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Mobile Task List */}
      <div className="space-y-4 md:hidden">
        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <ListChecks className="h-5 w-5" />
            </span>
            <h2 className="mt-3 font-semibold text-slate-900">
              {hasActiveFilters ? "No matching tasks" : "No tasks yet"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {hasActiveFilters
                ? "Try adjusting your search or filter selection."
                : "Add your first task to start organizing your day."}
            </p>
          </div>
        ) : (
          mobileTaskGroups.map((group) => (
            <section key={group.label}>
              <div className="mb-2 flex items-center justify-between px-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {group.label}
                </h3>
                <span className="text-[11px] font-medium text-slate-400">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "task" : "tasks"}
                </span>
              </div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                {group.items.map((task) => {
                  const meta =
                    priorityMeta[task.priority] ?? priorityMeta.medium;
                  const overdue = isTaskOverdue(task, today);
                  const isBusy = busyTaskId === task.id;
                  return (
                    <div
                      key={task.id}
                      className="flex items-center gap-2.5 px-3 py-3 transition-colors active:bg-slate-50"
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleTask(task.id)}
                        aria-label="Toggle task status"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-slate-100 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin text-primary-600" />
                        ) : task.status === "done" ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-300" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTask(task)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`truncate text-sm font-semibold ${
                              task.status === "done"
                                ? "text-slate-400 line-through"
                                : "text-slate-900"
                            }`}
                          >
                            {task.title}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${meta.badgeClassName}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="truncate">
                            {task.notes || "Tap for details"}
                          </span>
                          <span
                            className={`shrink-0 font-medium ${
                              overdue ? "text-rose-600" : "text-slate-400"
                            }`}
                          >
                            {task.due_date
                              ? formatDateLabel(task.due_date)
                              : "No date"}
                          </span>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Desktop Task Table */}
      <div className="hidden md:block">
        <DataTable
          data={filteredTasks}
          columns={taskColumns}
          isLoading={false}
          onRowClick={setSelectedTask}
          hideToolbarDateFilter
          hideViewColumn
          className="border-slate-200"
        />
      </div>

      {/* Habits Section */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                <Flame className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Habits</h2>
                <p className="text-xs text-slate-500">
                  {state.habits.length === 0
                    ? "Track consistent daily and weekly routines."
                    : `${habitsDoneToday} of ${state.habits.length} completed today (${habitPct}%)`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div
                role="tablist"
                aria-label="Habit frequency"
                className="flex gap-1.5"
              >
                {(["all", "daily", "weekly"] as const).map((freq) => {
                  const active = habitFrequencyFilter === freq;
                  return (
                    <button
                      key={freq}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setHabitFrequencyFilter(freq)}
                      className={`inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold capitalize transition-colors ${
                        active
                          ? "bg-primary-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {freq}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => openHabitModal(null)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add habit
              </button>
            </div>
          </div>

          {state.habits.length > 0 && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${habitPct}%` }}
              />
            </div>
          )}
        </div>

        {filteredHabits.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <Flame className="h-5 w-5" />
            </span>
            <h3 className="mt-3 font-semibold text-slate-900">
              {state.habits.length === 0
                ? "No habits yet"
                : `No ${habitFrequencyFilter} habits`}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {state.habits.length === 0
                ? "Add a habit to start building a daily or weekly streak."
                : "Switch the filter or create a new habit."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {filteredHabits.map((habit) => {
              const isBusy = busyHabitId === habit.id;
              return (
                <article
                  key={habit.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                    habit.done_today
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleLogHabit(habit.id, !habit.done_today)
                      }
                      aria-label={`Toggle ${habit.name} for today`}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white ring-1 ring-slate-200 transition-colors hover:ring-emerald-300 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary-600" />
                      ) : habit.done_today ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-300" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-bold text-slate-900">
                        {habit.name}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-600">
                          {habit.frequency}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                          <Flame className="h-3 w-3" /> {habit.streak} day
                          {habit.streak === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleLogHabit(habit.id, !habit.done_today)
                      }
                      className={`text-xs font-semibold ${
                        habit.done_today
                          ? "text-emerald-700 hover:text-emerald-800"
                          : "text-primary-700 hover:text-primary-800"
                      }`}
                    >
                      {habit.done_today ? "Done today ✓" : "Mark done today"}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openHabitModal(habit)}
                        aria-label="Edit habit"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-primary-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeHabit(habit)}
                        aria-label="Delete habit"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Task Details Drawer */}
      <MobileRecordDrawer
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title={selectedTask?.title || "Task Details"}
        badge={
          selectedTask?.status === "done"
            ? "Completed"
            : selectedTask && isTaskOverdue(selectedTask, today)
              ? "Overdue"
              : "Pending"
        }
        badgeClassName={
          selectedTask?.status === "done"
            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
            : selectedTask && isTaskOverdue(selectedTask, today)
              ? "bg-rose-50 text-rose-700 ring-rose-200"
              : "bg-primary-50 text-primary-700 ring-primary-200"
        }
        recordId={selectedTask?.id}
        hero={
          selectedTask && selectedPriority
            ? {
                icon:
                  selectedTask.status === "done" ? CheckCircle2 : ListChecks,
                iconClassName:
                  selectedTask.status === "done"
                    ? "bg-emerald-50 text-emerald-600"
                    : selectedPriority.iconClassName,
                overline: `${selectedPriority.label} Priority Task`,
                value: selectedTask.title,
                stats: [
                  {
                    label: "Due Date",
                    value: formatDateLabel(selectedTask.due_date),
                    valueClassName: isTaskOverdue(selectedTask, today)
                      ? "text-rose-600"
                      : undefined,
                  },
                  {
                    label: "Status",
                    value:
                      selectedTask.status === "done" ? "Completed" : "Pending",
                  },
                ],
              }
            : undefined
        }
        details={
          selectedTask
            ? [
                {
                  label: "Priority",
                  value: (
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                        selectedPriority?.badgeClassName ?? ""
                      }`}
                    >
                      {selectedPriority?.label}
                    </span>
                  ),
                },
                {
                  label: "Due Date",
                  value: (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatDateLabel(selectedTask.due_date)}
                    </span>
                  ),
                },
                {
                  label: "Completed At",
                  value: selectedTask.completed_at
                    ? formatDateLabel(selectedTask.completed_at)
                    : "Not completed yet",
                  fullWidth: true,
                },
                {
                  label: "Notes",
                  value: selectedTask.notes || "No notes added.",
                  fullWidth: true,
                },
              ]
            : []
        }
        footer={
          selectedTask && (
            <>
              <button
                type="button"
                onClick={() => void removeTask(selectedTask)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
              <button
                type="button"
                onClick={() => openTaskModal(selectedTask)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4" /> Edit
              </button>
              <button
                type="button"
                disabled={busyTaskId === selectedTask.id}
                onClick={() => void handleToggleTask(selectedTask.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {selectedTask.status === "done"
                  ? "Mark Pending"
                  : "Mark Complete"}
              </button>
            </>
          )
        }
      />

      {/* Task Modal */}
      <Modal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        title={editingTask ? "Edit Task" : "New Task"}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsTaskModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              form="task-form"
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-primary-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : "Save Task"}
            </button>
          </>
        }
      >
        <form
          id="task-form"
          onSubmit={submitTask}
          className="grid items-center gap-4"
        >
          {taskError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {taskError}
            </div>
          )}
          <OutlinedField label="Title">
            <input
              required
              autoFocus
              maxLength={200}
              value={taskForm.title}
              onChange={(e) =>
                setTaskForm({ ...taskForm, title: e.target.value })
              }
              className={outlinedControlClass}
              placeholder="Pay electricity bill"
            />
          </OutlinedField>
          <OutlinedField label="Notes">
            <textarea
              maxLength={2000}
              value={taskForm.notes}
              onChange={(e) =>
                setTaskForm({ ...taskForm, notes: e.target.value })
              }
              className="min-h-24 w-full resize-y border-0 bg-transparent p-0 text-sm outline-none focus:bg-transparent focus:shadow-none"
              placeholder="Optional details or checklist"
            />
          </OutlinedField>
          <div className="grid gap-4 sm:grid-cols-2">
            <OutlinedField label="Due date">
              <input
                type="date"
                onClick={openDatePicker}
                value={taskForm.due_date}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, due_date: e.target.value })
                }
                className={outlinedControlClass}
              />
            </OutlinedField>
            <OutlinedField label="Priority">
              <select
                value={taskForm.priority}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    priority: e.target.value as TaskFormValues["priority"],
                  })
                }
                className={outlinedControlClass}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </OutlinedField>
          </div>
        </form>
      </Modal>

      {/* Habit Modal */}
      <Modal
        isOpen={isHabitModalOpen}
        onClose={() => setIsHabitModalOpen(false)}
        title={editingHabit ? "Edit Habit" : "New Habit"}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsHabitModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              form="habit-form"
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-primary-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : "Save Habit"}
            </button>
          </>
        }
      >
        <form
          id="habit-form"
          onSubmit={submitHabit}
          className="grid items-center gap-4"
        >
          {habitError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {habitError}
            </div>
          )}
          <OutlinedField label="Habit name">
            <input
              required
              autoFocus
              maxLength={160}
              value={habitForm.name}
              onChange={(e) =>
                setHabitForm({ ...habitForm, name: e.target.value })
              }
              className={outlinedControlClass}
              placeholder="Read 20 minutes"
            />
          </OutlinedField>
          <OutlinedField label="Frequency">
            <select
              value={habitForm.frequency}
              onChange={(e) =>
                setHabitForm({
                  ...habitForm,
                  frequency: e.target.value as HabitFormValues["frequency"],
                })
              }
              className={outlinedControlClass}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </OutlinedField>
        </form>
      </Modal>
    </div>
  );
}
