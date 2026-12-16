export interface BriefingTask {
  id: string | number;
  title: string;
  due_date: string | null;
  priority: string;
}

export interface BriefingHabit {
  id: string | number;
  name: string;
  done_today: boolean;
}

export interface BriefingBill {
  id: string | number;
  name: string;
  amount: number | string;
  due_date: string;
}

export interface BriefingDocument {
  id: string | number;
  name: string;
  expiry_date: string;
}

export interface BriefingBudget {
  id: string | number;
  category_name?: string;
  progress_percent?: number | string;
  warning_level?: string;
}

export interface DailyBriefing {
  date: string;
  tasks_due: BriefingTask[];
  habits: BriefingHabit[];
  bills_due_soon: BriefingBill[];
  documents_expiring: BriefingDocument[];
  budgets_at_risk: BriefingBudget[];
}
