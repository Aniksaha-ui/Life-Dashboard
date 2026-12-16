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

  // Only the first load shows the page loader; later refreshes keep the page (and any open modal) in place.
  const refresh = useCallback(async (showLoader = false) => {
    if (showLoader) setIsLoading(true);
    try {
      const [taskData, habitData] = await Promise.all([getTasks(), getHabits()]);
      setTasks(Array.isArray(taskData) ? taskData : []);
      setHabits(Array.isArray(habitData) ? habitData : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load tasks & habits.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  // Runs a mutation, shows the server's message on failure, and tells the caller whether it worked.
  const run = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action();
      if (success) toast.success(success);
      await refresh();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      return false;
    }
  };

  const saveTask = (values: TaskFormValues, editing?: TaskApiItem | null) =>
    run(() => (editing ? updateTask(editing.id, values) : createTask(values)), editing ? "Task updated." : "Task added.");
  const removeTask = (id: string | number) => run(() => deleteTask(id), "Task deleted.");
  const toggleTaskStatus = (id: string | number) => run(() => toggleTask(id));
  const saveHabit = (values: HabitFormValues) => run(() => createHabit(values), "Habit added.");
  const removeHabit = (id: string | number) => run(() => deleteHabit(id), "Habit removed.");
  const logHabit = (id: string | number, completed: boolean) => run(() => logHabitToday(id, completed));

  return {
    tasks,
    habits,
    isLoading,
    refresh,
    saveTask,
    removeTask,
    toggleTaskStatus,
    saveHabit,
    removeHabit,
    logHabit,
  };
}
