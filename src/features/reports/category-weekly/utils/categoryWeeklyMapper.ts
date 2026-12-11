import type {
  CategoryWeeklyReport,
  WeeklyCategoryCell,
  WeeklyCategoryWeek,
} from "../types";

const amount = (value: unknown) => Number(value) || 0;
const currency = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const formatBdt = (value: number) => `BDT ${currency.format(value)}`;

export const mapCategoryWeekly = (payload: any): CategoryWeeklyReport => {
  const weeks: WeeklyCategoryWeek[] = (payload?.weeks ?? []).map(
    (week: any) => {
      const cells: Record<string, WeeklyCategoryCell> = {};
      (week.categories ?? []).forEach((cell: any) => {
        const categoryId = String(cell.category_id);
        cells[categoryId] = {
          categoryId,
          amount: amount(cell.total_amount),
          count: Number(cell.transaction_count) || 0,
        };
      });
      return {
        key: `${week.week_start}_${week.week_end}`,
        label: String(week.week_label ?? ""),
        rangeLabel: String(week.range_label ?? ""),
        weekStart: String(week.week_start ?? ""),
        weekEnd: String(week.week_end ?? ""),
        days: Number(week.days) || 0,
        isPartial: Boolean(week.is_partial),
        total: amount(week.total_amount),
        count: Number(week.transaction_count) || 0,
        cells,
      };
    },
  );
  const peakWeek = weeks.reduce<WeeklyCategoryWeek | null>(
    (peak, week) => (week.total > (peak?.total ?? 0) ? week : peak),
    null,
  );
  return {
    weeks,
    categories: (payload?.categories ?? []).map((item: any) => ({
      categoryId: String(item.category_id),
      name: String(item.category_name ?? "N/A"),
      total: amount(item.total_amount),
      count: Number(item.transaction_count) || 0,
    })),
    totalAmount: amount(payload?.summary?.total_amount),
    totalTransactions: Number(payload?.summary?.total_transactions) || 0,
    averageWeekly: amount(payload?.summary?.average_weekly_amount),
    peakWeek,
  };
};
