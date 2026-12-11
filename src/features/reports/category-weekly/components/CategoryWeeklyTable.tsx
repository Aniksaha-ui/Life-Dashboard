import type { CategoryWeeklyReport } from "../types";
import { formatBdt } from "../utils/categoryWeeklyMapper";

const numCell = "whitespace-nowrap px-3 py-2 text-right tabular-nums";

export function CategoryWeeklyTable({
  report,
}: {
  report: CategoryWeeklyReport;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Week by week</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">Week</th>
              <th className="px-3 py-2">Dates</th>
              {report.categories.map((category) => (
                <th
                  key={category.categoryId}
                  className="px-3 py-2 text-right"
                >
                  {category.name}
                </th>
              ))}
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {report.weeks.map((week) => (
              <tr key={week.key} className="border-b border-slate-100">
                <td className="whitespace-nowrap px-3 py-2 font-semibold text-slate-900">
                  {week.label}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                  {week.rangeLabel}
                  <span className="ml-2 text-xs text-slate-400">
                    {week.days} {week.days === 1 ? "day" : "days"}
                    {week.isPartial ? " · partial" : ""}
                  </span>
                </td>
                {report.categories.map((category) => (
                  <td key={category.categoryId} className={numCell}>
                    {formatBdt(week.cells[category.categoryId]?.amount ?? 0)}
                  </td>
                ))}
                <td className={`${numCell} font-semibold text-slate-900`}>
                  {formatBdt(week.total)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 font-semibold text-slate-900">
              <td className="px-3 py-2" colSpan={2}>
                Total
              </td>
              {report.categories.map((category) => (
                <td key={category.categoryId} className={numCell}>
                  {formatBdt(category.total)}
                </td>
              ))}
              <td className={numCell}>{formatBdt(report.totalAmount)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
