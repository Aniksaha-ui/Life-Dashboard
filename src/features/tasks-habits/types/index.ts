export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "done";

export interface TaskApiItem {
  id: string | number;
  title: string;
  notes?: string | null;
  due_date?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  completed_at?: string | null;
}

export interface TaskFormValues {
  title: string;
  notes: string;
  due_date: string;
  priority: TaskPriority;
}

export interface HabitApiItem {
  id: string | number;
  name: string;
  frequency: "daily" | "weekly";
  is_active: boolean;
  done_today: boolean;
  streak: number;
}

export interface HabitFormValues {
  name: string;
  frequency: "daily" | "weekly";
}
