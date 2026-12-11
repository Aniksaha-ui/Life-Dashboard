import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { getCategories } from "../../../categories/api/queries";
import { getCategoryWeeklyReport } from "../api/queries";
import type { CategoryWeeklyReport, WeeklyCategoryOption } from "../types";
import { mapCategoryWeekly } from "../utils/categoryWeeklyMapper";

const dateInput = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export function useCategoryWeekly() {
  const defaultDateRange = useMemo(() => {
    const today = new Date();
    return {
      fromDate: dateInput(new Date(today.getFullYear(), today.getMonth(), 1)),
      toDate: dateInput(today),
    };
  }, []);
  const [options, setOptions] = useState<WeeklyCategoryOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [fromDate, setFromDate] = useState(defaultDateRange.fromDate);
  const [toDate, setToDate] = useState(defaultDateRange.toDate);
  const [report, setReport] = useState<CategoryWeeklyReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getCategories()
      .then((items) => {
        if (!active) return;
        const expense = (Array.isArray(items) ? items : [])
          .filter((item) => String(item.type).toUpperCase() === "EXPENSE")
          .map((item) => ({ id: String(item.id), name: item.name ?? "N/A" }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setOptions(expense);
        setSelectedIds((current) =>
          current.length || !expense.length ? current : [expense[0].id],
        );
      })
      .catch((error) =>
        toast.error(
          error instanceof Error ? error.message : "Unable to load categories.",
        ),
      );
    return () => {
      active = false;
    };
  }, []);

  const dateError =
    fromDate && toDate && fromDate > toDate
      ? "From date must be on or before the to date."
      : "";
  const selectionKey = selectedIds.join(",");

  const refresh = useCallback(async () => {
    if (!selectedIds.length || !fromDate || !toDate || dateError) {
      setReport(null);
      return;
    }
    setLoading(true);
    try {
      setReport(
        mapCategoryWeekly(
          await getCategoryWeeklyReport(fromDate, toDate, selectedIds),
        ),
      );
    } catch (error) {
      setReport(null);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to load the weekly category report.",
      );
    } finally {
      setLoading(false);
    }
    // selectionKey tracks selectedIds by value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, selectionKey, dateError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggleCategory = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );

  return {
    options,
    selectedIds,
    setSelectedIds,
    toggleCategory,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    dateError,
    defaultDateRange,
    report,
    loading,
    refresh,
  };
}
