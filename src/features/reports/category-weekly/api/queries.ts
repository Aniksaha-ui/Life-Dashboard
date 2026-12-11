import { getReport } from "../../api/queries";

export const getCategoryWeeklyReport = (
  fromDate: string,
  toDate: string,
  categoryIds: string[],
) => {
  const params = new URLSearchParams();
  params.set("from_date", fromDate);
  params.set("to_date", toDate);
  categoryIds.forEach((id) => params.append("category_ids[]", id));
  return getReport(`/reports/category-weekly-analysis?${params}`, {});
};
