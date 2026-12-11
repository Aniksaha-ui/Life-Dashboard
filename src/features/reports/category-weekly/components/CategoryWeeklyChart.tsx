import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CategoryWeeklyReport } from "../types";
import { formatBdt } from "../utils/categoryWeeklyMapper";

export const weeklyColors = [
  "#295cab",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#0e7490",
  "#e11d48",
  "#ea580c",
  "#64748b",
];

export function CategoryWeeklyChart({
  report,
}: {
  report: CategoryWeeklyReport;
}) {
  const data = report.weeks.map((week) => {
    const point: Record<string, string | number> = {
      name: `${week.label}\n${week.rangeLabel}`,
      week: week.label,
      range: week.rangeLabel,
    };
    report.categories.forEach((category) => {
      point[category.categoryId] = week.cells[category.categoryId]?.amount ?? 0;
    });
    return point;
  });
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Weekly spend</h2>
      <p className="mt-1 text-sm text-slate-500">
        Each bar is one Monday–Sunday week, clipped to the selected dates.
      </p>
      <div className="mt-4 h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: 8, right: 8 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="week" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} width={64} />
            <Tooltip
              formatter={(value, key) => [
                formatBdt(Number(value)),
                report.categories.find((item) => item.categoryId === key)
                  ?.name ?? key,
              ]}
              labelFormatter={(_, payload) => {
                const row = payload?.[0]?.payload;
                return row ? `${row.week} (${row.range})` : "";
              }}
            />
            <Legend
              formatter={(key) =>
                report.categories.find((item) => item.categoryId === key)
                  ?.name ?? key
              }
            />
            {report.categories.map((category, index) => (
              <Bar
                key={category.categoryId}
                dataKey={category.categoryId}
                stackId="weekly"
                fill={weeklyColors[index % weeklyColors.length]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
