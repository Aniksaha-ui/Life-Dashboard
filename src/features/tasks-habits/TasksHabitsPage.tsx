import { CheckCircle2, Circle, Flame, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { MetricCard } from "../../components/MetricCard";
import { Modal } from "../../components/Modal";
import { OutlinedField, openDatePicker, outlinedControlClass } from "../../components/OutlinedField";
import { PageLoadingState } from "../../components/PageLoadingState";
import { useTasksHabits } from "./hooks/useTasksHabits";
import type { HabitFormValues, TaskApiItem, TaskFormValues } from "./types";

const emptyTask: TaskFormValues = { title: "", notes: "", due_date: "", priority: "medium" };
const emptyHabit: HabitFormValues = { name: "", frequency: "daily" };

const priorityStyles: Record<string, string> = {
  high: "bg-rose-50 text-rose-600 ring-rose-200",
  medium: "bg-amber-50 text-amber-600 ring-amber-200",
  low: "bg-slate-50 text-slate-600 ring-slate-200",
};

export default function TasksHabitsPage() {
  const state = useTasksHabits();
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskApiItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [taskForm, setTaskForm] = useState<TaskFormValues>(emptyTask);
  const [habitForm, setHabitForm] = useState<HabitFormValues>(emptyHabit);

  if (state.isLoading) return <PageLoadingState />;

  const pendingTasks = state.tasks.filter((t) => t.status === "pending");
  const doneTasks = state.tasks.filter((t) => t.status === "done");

  const openTask = (task: TaskApiItem | null) => {
    setEditingTask(task);
    setTaskForm(
      task
        ? { title: task.title, notes: task.notes || "", due_date: task.due_date || "", priority: task.priority }
        : emptyTask,
    );
    setIsTaskModalOpen(true);
  };

  const openHabit = () => {
    setHabitForm(emptyHabit);
    setIsHabitModalOpen(true);
  };

  // The hook reports failures itself; the modal only closes when the save worked.
  const submitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (await state.saveTask(taskForm, editingTask)) setIsTaskModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const submitHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (await state.saveHabit(habitForm)) {
        setHabitForm(emptyHabit);
        setIsHabitModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const removeTask = async (task: TaskApiItem) => {
    if (window.confirm(`Delete "${task.title}"? This cannot be undone.`)) await state.removeTask(task.id);
  };

  const removeHabit = async (habit: { id: string | number; name: string }) => {
    if (window.confirm(`Delete "${habit.name}"? This cannot be undone.`)) await state.removeHabit(habit.id);
  };

  return (
    <div className="app-management-page space-y-6">
      <div className="app-page-header flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tasks & Habits</h1>
          <p className="mt-1 text-sm text-slate-500">
            Plan today's to-dos and keep your daily habit streaks alive.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openHabit}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" /> New Habit
          </button>
          <button
            type="button"
            onClick={() => openTask(null)}
            className="app-page-primary-action inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
          >
            <Plus className="h-4 w-4" /> New Task
          </button>
        </div>
      </div>

      <div className="app-metrics-grid overview-scroll grid gap-3 sm:grid-cols-3">
        <MetricCard title="Pending Tasks" value={pendingTasks.length} className="border-amber-100" />
        <MetricCard title="Completed Tasks" value={doneTasks.length} className="border-emerald-100" />
        <MetricCard title="Active Habits" value={state.habits.length} className="border-blue-100" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <ListChecks className="h-4 w-4 text-primary-600" /> Tasks
          </h2>
        </div>
        {state.tasks.length === 0 ? (
          <EmptyState title="No tasks yet" subtitle="Add your first task to get started." icon={ListChecks} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {state.tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3 p-4">
                <button type="button" onClick={() => state.toggleTaskStatus(task.id)} aria-label="Toggle task status">
                  {task.status === "done" ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300" />
                  )}
                </button>
                <div className="flex-1">
                  <p className={`text-sm font-medium ${task.status === "done" ? "text-slate-400 line-through" : "text-slate-900"}`}>
                    {task.title}
                  </p>
                  {task.notes && <p className="text-xs text-slate-500">{task.notes}</p>}
                </div>
                {task.due_date && <span className="text-xs text-slate-500">{task.due_date}</span>}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${priorityStyles[task.priority]}`}>
                  {task.priority}
                </span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => openTask(task)} aria-label="Edit task" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-primary-700">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => void removeTask(task)} aria-label="Delete task" className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Flame className="h-4 w-4 text-amber-500" /> Habits
          </h2>
        </div>
        {state.habits.length === 0 ? (
          <EmptyState title="No habits yet" subtitle="Add a habit to start building a streak." icon={Flame} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {state.habits.map((habit) => (
              <li key={habit.id} className="flex items-center gap-3 p-4">
                <button
                  type="button"
                  onClick={() => state.logHabit(habit.id, !habit.done_today)}
                  aria-label="Toggle habit for today"
                >
                  {habit.done_today ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300" />
                  )}
                </button>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-900">{habit.name}</p>
                  <p className="text-xs text-slate-500">{habit.frequency}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-600 ring-1 ring-amber-200">
                  <Flame className="h-3 w-3" /> {habit.streak} day{habit.streak === 1 ? "" : "s"}
                </span>
                <button type="button" onClick={() => void removeHabit(habit)} aria-label="Delete habit" className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        title={editingTask ? "Edit Task" : "New Task"}
        footer={
          <>
            <button type="button" onClick={() => setIsTaskModalOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600">
              Cancel
            </button>
            <button form="task-form" type="submit" disabled={saving} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {saving ? "Saving..." : "Save Task"}
            </button>
          </>
        }
      >
        <form id="task-form" onSubmit={submitTask} className="grid items-center gap-4">
          <OutlinedField label="Title">
            <input
              required
              autoFocus
              maxLength={200}
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              className={outlinedControlClass}
              placeholder="Pay electricity bill"
            />
          </OutlinedField>
          <OutlinedField label="Notes">
            <textarea
              value={taskForm.notes}
              maxLength={2000}
              onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })}
              className="min-h-24 w-full resize-y border-0 bg-transparent p-0 text-sm outline-none focus:bg-transparent focus:shadow-none"
              placeholder="Optional"
            />
          </OutlinedField>
          <div className="grid gap-4 sm:grid-cols-2">
            <OutlinedField label="Due date">
              <input
                type="date"
                onClick={openDatePicker}
                value={taskForm.due_date}
                onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                className={outlinedControlClass}
              />
            </OutlinedField>
            <OutlinedField label="Priority">
              <select
                value={taskForm.priority}
                onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as TaskFormValues["priority"] })}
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

      <Modal
        isOpen={isHabitModalOpen}
        onClose={() => setIsHabitModalOpen(false)}
        title="New Habit"
        footer={
          <>
            <button type="button" onClick={() => setIsHabitModalOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600">
              Cancel
            </button>
            <button form="habit-form" type="submit" disabled={saving} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {saving ? "Saving..." : "Save Habit"}
            </button>
          </>
        }
      >
        <form id="habit-form" onSubmit={submitHabit} className="grid items-center gap-4">
          <OutlinedField label="Habit name">
            <input
              required
              autoFocus
              maxLength={160}
              value={habitForm.name}
              onChange={(e) => setHabitForm({ ...habitForm, name: e.target.value })}
              className={outlinedControlClass}
              placeholder="Read 20 minutes"
            />
          </OutlinedField>
          <OutlinedField label="Frequency">
            <select
              value={habitForm.frequency}
              onChange={(e) => setHabitForm({ ...habitForm, frequency: e.target.value as HabitFormValues["frequency"] })}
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
