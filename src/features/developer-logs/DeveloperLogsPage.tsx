import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Drawer } from "../../components/Drawer";
import { EmptyState } from "../../components/EmptyState";
import { SearchField } from "../../components/SearchField";
import { SelectDropdown } from "../../components/SelectDropdown";
import { errorText, outlineButton } from "../achievements/components/ui";
import { getDeveloperLog, getDeveloperLogs, type DeveloperLog } from "./api";

const LEVELS = ["debug", "info", "notice", "warning", "error", "critical", "alert", "emergency"];
const levelTone = (level: string) =>
  ["error", "critical", "alert", "emergency"].includes(level)
    ? "border-rose-200 bg-rose-50 text-rose-700"
    : level === "warning"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-slate-200 bg-slate-50 text-slate-600";
const when = (value: string) => new Date(value).toLocaleString();

/** API entries are one line of JSON followed by a repeated trace id; indent them and leave stack traces as they are. */
const readable = (details: string) => {
  try {
    return JSON.stringify(JSON.parse(details.replace(/ \{"trace_id":"[^"]*"\}$/, "")), null, 2);
  } catch {
    return details;
  }
};

export default function DeveloperLogsPage() {
  const [level, setLevel] = useState("");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<DeveloperLog | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(text.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [text]);

  const logs = useQuery({
    queryKey: ["developer-logs", level, search, page],
    queryFn: () => getDeveloperLogs({ level, search, page }),
    placeholderData: keepPreviousData,
  });
  const detail = useQuery({
    queryKey: ["developer-log", selected?.id],
    queryFn: () => getDeveloperLog(selected!.id),
    enabled: selected !== null,
  });
  const rows = logs.data?.data ?? [];

  return (
    <div className="app-management-page space-y-6">
      <div className="app-page-header">
        <h1 className="text-2xl font-bold text-slate-900">Developer Logs</h1>
        <p className="mt-1 text-sm text-slate-500">Errors and API requests from the server. New entries arrive about once a minute.</p>
      </div>

      <section className="app-filter-panel flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end">
        <SearchField value={text} onChange={setText} maxLength={200} placeholder="Message, details or trace ID" className="w-full sm:max-w-sm" />
        <SelectDropdown
          label="Level"
          value={level}
          onChange={(value) => { setLevel(value); setPage(1); }}
          options={[{ value: "", label: "All levels" }, ...LEVELS.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))]}
          className="w-full sm:max-w-48"
        />
        <button type="button" onClick={() => void logs.refetch()} disabled={logs.isFetching} className={outlineButton}>
          <RefreshCw size={16} className={logs.isFetching ? "animate-spin" : ""} />
          Refresh
        </button>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white">
        {logs.isError ? (
          <p role="alert" className="p-6 text-center text-sm text-rose-700">{errorText(logs.error, "Unable to load logs.")}</p>
        ) : logs.isPending ? (
          <p className="p-6 text-center text-sm text-slate-500">Loading logs…</p>
        ) : !rows.length ? (
          <EmptyState title="No logs found" subtitle="Try another search or level. If this stays empty, check that the server's cron job is running." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Level</th><th className="px-4 py-3">Message</th><th className="px-4 py-3">File</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{when(log.logged_at)}</td>
                    <td className="px-4 py-3"><span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${levelTone(log.level)}`}>{log.level}</span></td>
                    <td className="min-w-64 px-4 py-3">
                      <button type="button" onClick={() => setSelected(log)} className="line-clamp-2 break-all text-left font-medium text-slate-800 hover:text-primary-700 hover:underline">{log.message}</button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{log.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {logs.data && logs.data.total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4 text-sm text-slate-600">
            <span>Page {logs.data.current_page} of {logs.data.last_page} · {logs.data.total} entries</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1 || logs.isFetching} className={outlineButton}>Previous</button>
              <button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= logs.data.last_page || logs.isFetching} className={outlineButton}>Next</button>
            </div>
          </div>
        )}
      </section>

      <Drawer open={selected !== null} onClose={() => setSelected(null)} title="Log details" subtitle={selected ? `${when(selected.logged_at)} · ${selected.level} · ${selected.source}` : ""} width="3xl">
        {selected && (
          <div className="space-y-4 text-sm">
            <p className="break-all font-semibold text-slate-900">{selected.message}</p>
            {selected.trace_id && <p className="break-all text-slate-600">Trace ID: <code>{selected.trace_id}</code></p>}
            {detail.isPending ? <p className="text-slate-500">Loading details…</p>
              : detail.isError ? <p role="alert" className="text-rose-700">{errorText(detail.error, "Unable to load details.")}</p>
              : <pre className="whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-4 text-xs leading-5 text-slate-800">{detail.data.details ? readable(detail.data.details) : "No more details."}</pre>}
          </div>
        )}
      </Drawer>
    </div>
  );
}
