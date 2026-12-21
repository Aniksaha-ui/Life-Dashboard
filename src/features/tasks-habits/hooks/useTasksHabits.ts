import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  createHabit,
  createTask,
  deleteHabit,
  deleteTask,
  getHabits,
  getTasks,
  logHabitToday,
  toggleTask,
  updateHabit,
  updateTask,
} from "../api/queries";
import type {
  HabitApiItem,
  HabitFormValues,
  TaskApiItem,
  TaskFormValues,
} from "../types";

export function useTasksHabits() {
  const [tasks, setTasks] = useState<TaskApiItem[]>([]);
  const [habits, setHabits] = useState<HabitApiItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(async (silent = false) => {
    if (silent) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const [taskData, habitData] = await Promise.all([
        getTasks(),
        getHabits(),
      ]);
      setTasks(Array.isArray(taskData) ? taskData : []);
      setHabits(Array.isArray(habitData) ? habitData : []);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to load tasks & habits.",
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveTask = async (
    values: TaskFormValues,
    editing?: TaskApiItem | null,
  ) => {
    const payload = {
      ...values,
      due_date: values.due_date || undefined,
      notes: values.notes.trim() || undefined,
    };
    if (editing) await updateTask(editing.id, payload);
    else await createTask(payload);
    toast.success(editing ? "Task updated." : "Task added.");
    await refresh(true);
  };

  const removeTask = async (id: string | number) => {
    try {
      await deleteTask(id);
      toast.success("Task deleted.");
      await refresh(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete task.",
      );
    }
  };

  const toggleTaskStatus = async (id: string | number) => {
    try {
      await toggleTask(id);
      await refresh(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update task.",
      );
    }
  };

  const saveHabit = async (
    values: HabitFormValues,
    editing?: HabitApiItem | null,
  ) => {
    if (editing) await updateHabit(editing.id, values);
    else await createHabit(values);
    toast.success(editing ? "Habit updated." : "Habit added.");
    await refresh(true);
  };

  const removeHabit = async (id: string | number) => {
    try {
      await deleteHabit(id);
      toast.success("Habit removed.");
      await refresh(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to remove habit.",
      );
    }
  };

  const logHabit = async (id: string | number, completed: boolean) => {
    try {
      await logHabitToday(id, completed);
      await refresh(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to log habit.",
      );
    }
  };

  return {
    tasks,
    habits,
    isLoading,
    isRefreshing,
    refresh,
    saveTask,
    removeTask,
    toggleTaskStatus,
    saveHabit,
    removeHabit,
    logHabit,
  };
}
