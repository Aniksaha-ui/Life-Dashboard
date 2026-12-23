import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";

export const fieldClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-500";
export const primaryButton = "inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60";
export const outlineButton = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid gap-1.5 text-sm font-medium text-slate-700"><span>{label}</span>{children}</label>
);

export const Message = ({ tone, children }: { tone: "error" | "success"; children: ReactNode }) => (
  <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${tone === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{children}</p>
);

export const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-sm text-slate-800">{children}</dd></div>
);

export const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/** Local calendar date as YYYY-MM-DD (toISOString would give the UTC date, which is off by a day near midnight). */
export const todayLocal = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };

export const formatDate = (value?: string | null) => value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

/** Reference links are user-entered text (often a Jira key), so only real http(s) URLs become anchors. */
export function ReferenceLink({ url, children }: { url: string; children: string }) {
  if (!/^https?:\/\//i.test(url)) return <span className="break-all">{url}</span>;
  return <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all font-medium text-primary-700 hover:text-primary-600">{children} <ExternalLink size={14} /></a>;
}
