export interface WeeklyCategoryOption {
  id: string;
  name: string;
}

export interface WeeklyCategoryCell {
  categoryId: string;
  amount: number;
  count: number;
}

export interface WeeklyCategoryWeek {
  key: string;
  label: string;
  rangeLabel: string;
  weekStart: string;
  weekEnd: string;
  days: number;
  isPartial: boolean;
  total: number;
  count: number;
  cells: Record<string, WeeklyCategoryCell>;
}

export interface WeeklyCategoryTotal {
  categoryId: string;
  name: string;
  total: number;
  count: number;
}

export interface CategoryWeeklyReport {
  weeks: WeeklyCategoryWeek[];
  categories: WeeklyCategoryTotal[];
  totalAmount: number;
  totalTransactions: number;
  averageWeekly: number;
  peakWeek: WeeklyCategoryWeek | null;
}
