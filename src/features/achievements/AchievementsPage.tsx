import { Award, BriefcaseBusiness, ClipboardPaste, Download, Eye, Heart, Pencil, Plus, Sparkles, Trash2, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { EmptyState } from "../../components/EmptyState";
import { MetricCard } from "../../components/MetricCard";
import { Modal } from "../../components/Modal";
import { downloadFile } from "../../utils/download";
import { bulkCreateAchievements, createAchievement, deleteAchievement, exportAchievementsCsv, getAchievementCounts, getAchievements, updateAchievement } from "./api/queries";
import { GeneratedAchievementsTable } from "./components/GeneratedAchievementsTable";
import { JiraAchievementImport } from "./components/JiraAchievementImport";
import { Detail, errorText, Field, fieldClass, formatDate, outlineButton, primaryButton, ReferenceLink, todayLocal } from "./components/ui";
import type { Achievement, AchievementCounts, AchievementInput, AchievementType, Pagination } from "./types";

const TYPES: { key: AchievementType; label: string; icon: LucideIcon }[] = [
  { key: "workplace", label: "Workplace", icon: BriefcaseBusiness },
  { key: "personal", label: "Personal", icon: Heart },
  { key: "other", label: "Other", icon: Sparkles },
];
const typeMeta = Object.fromEntries(TYPES.map((type) => [type.key, type])) as Record<AchievementType, (typeof TYPES)[number]>;
const BULK_LIMIT = 100;
const blankForm = (): AchievementInput => ({ type: "workplace", title: "", description: "", achieved_on: todayLocal(), organization: "", reference_url: "" });
const emptyPagination: Pagination = { from: 0, to: 0, total: 0, currentPage: 1, lastPage: 1 };
const emptyCounts: AchievementCounts = { workplace: 0, personal: 0, other: 0, total: 0 };

const parseDate = (value: string) => {
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!match) return "";
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day) ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` : "";
};

const parseAchievementText = (value: string) => {
  const entries: AchievementInput[] = [];
  const invalidLines: number[] = [];
  value.split(/\r?\n/).forEach((rawLine, index) => {
    if (!rawLine.trim()) return;
    const parts = rawLine.split("|").map((part) => part.trim());
    const [rawType, title, rawDate, organization = "", description = "", referenceUrl = ""] = parts;
    const type = rawType.toLowerCase() as AchievementType;
    const achieved_on = parseDate(rawDate ?? "");
    if (!TYPES.some((item) => item.key === type) || !title || !achieved_on || parts.length > 6) { invalidLines.push(index + 1); return; }
    entries.push({ type, title, achieved_on, organization, description, reference_url: referenceUrl });
  });
  return { entries, invalidLines };
};

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [counts, setCounts] = useState(emptyCounts);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState<Achievement["id"] | null>(null);
  const [activeType, setActiveType] = useState("all");
  const [year, setYear] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [preview, setPreview] = useState<Achievement | null>(null);
  const latestLoad = useRef(0);

  const load = useCallback(async () => {
    const loadId = ++latestLoad.current; // ignore responses that arrive after a newer filter was applied
    setLoading(true);
    try {
      const [list, nextCounts] = await Promise.all([getAchievements({ page, type: activeType, year, startDate, endDate }), getAchievementCounts({ type: activeType, year, startDate, endDate })]);
      if (loadId !== latestLoad.current) return;
      setAchievements(list.rows);
      setPagination(list.pagination);
      setCounts(nextCounts);
    } catch (error) {
      if (loadId !== latestLoad.current) return;
      setAchievements([]);
      toast.error(errorText(error, "Unable to load achievements."));
    } finally {
      if (loadId === latestLoad.current) setLoading(false);
    }
  }, [page, activeType, year, startDate, endDate]);
  useEffect(() => { void load(); }, [load]);

  const bulk = useMemo(() => parseAchievementText(bulkText), [bulkText]);
  const change = <K extends keyof AchievementInput>(key: K, value: AchievementInput[K]) => setForm((current) => ({ ...current, [key]: value }));
  const reset = () => { setForm(blankForm()); setEditingId(null); };
  const filterAndReset = (apply: () => void) => { apply(); setPage(1); };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, title: form.title.trim(), description: form.description?.trim() || null, organization: form.organization?.trim() || null, reference_url: form.reference_url?.trim() || null };
      if (editingId !== null) await updateAchievement(editingId, payload); else await createAchievement(payload);
      toast.success(editingId !== null ? "Achievement updated." : "Achievement added to your timeline.");
      reset();
      await load();
    } catch (error) { toast.error(errorText(error, "Unable to save achievement.")); }
    finally { setSaving(false); }
  };

  const edit = (item: Achievement) => {
    setEditingId(item.id);
    setForm({ type: item.type, title: item.title ?? "", description: item.description ?? "", achieved_on: item.achieved_on?.slice(0, 10) ?? "", organization: item.organization ?? "", reference_url: item.reference_url ?? "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (item: Achievement) => {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await deleteAchievement(item.id);
      toast.success("Achievement deleted.");
      if (editingId === item.id) reset();
      if (achievements.length === 1 && page > 1) setPage(page - 1); else await load(); // avoid landing on a now-empty last page
    } catch (error) { toast.error(errorText(error, "Unable to delete achievement.")); }
  };

  const saveBulk = async () => {
    if (!bulk.entries.length) { toast.error("No valid entries found. Use one achievement per line in the displayed format."); return; }
    const batch = bulk.entries.slice(0, BULK_LIMIT);
    setBulkSaving(true);
    try {
      await bulkCreateAchievements(batch);
      toast.success(`${batch.length} achievements added successfully.`);
      setBulkText("");
      await load();
    } catch (error) { toast.error(errorText(error, "Unable to save achievements.")); }
    finally { setBulkSaving(false); }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      downloadFile(await exportAchievementsCsv({ type: activeType, year, startDate, endDate }), `achievements-${todayLocal()}.csv`);
      toast.success("Achievement CSV downloaded.");
    } catch (error) { toast.error(errorText(error, "Unable to export achievements.")); }
    finally { setExporting(false); }
  };

  return <div className="app-management-page achievements-page space-y-6">
    <header className="app-page-header"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary-700">Achievement journal</p><h1 className="mt-2 flex items-center gap-3 font-bold tracking-tight text-slate-900"><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-600 text-white shadow-sm"><Award className="h-5 w-5" /></span>Achievements</h1><p className="mt-3 text-sm leading-6 text-slate-600">Keep every win in one place — professional milestones, personal growth, and everything in between.</p></div></header>

    <section className="grid gap-3 sm:grid-cols-3">{TYPES.map(({ key, label }) => <MetricCard key={key} title={`${label} achievements`} value={counts[key]} isLoading={loading} />)}</section>

    <JiraAchievementImport onImported={load} />
    <GeneratedAchievementsTable />

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700"><ClipboardPaste size={19} /></span><div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary-700">Bulk entry</p><h2 className="mt-1 text-lg font-semibold text-slate-900">Paste multiple achievements</h2><p className="mt-1 text-sm text-slate-500">One achievement per line, up to {BULK_LIMIT}. Format: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-primary-700">Type | Title | Date | Organisation | Description | Link</code></p></div></div>
      <textarea value={bulkText} onChange={(event) => setBulkText(event.target.value)} rows={6} className={`${fieldClass} mt-4 resize-y font-mono`} placeholder={"workplace | Promoted to Team Lead | 15-10-2026 | Acme Ltd. | Led a high-performing product team\npersonal | Completed a half marathon | 02-09-2026 | Dhaka | Finished my first 21K race\nother | Community volunteer award | 01-07-2026 | Local community"} />
      {bulkText && <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><p className="font-semibold text-slate-900">{bulk.entries.length} valid {bulk.entries.length === 1 ? "entry" : "entries"} found{bulk.invalidLines.length ? ` · Lines ${bulk.invalidLines.join(", ")} will be skipped` : ""}{bulk.entries.length > BULK_LIMIT ? ` · only the first ${BULK_LIMIT} will be added` : ""}</p>{bulk.entries.slice(0, 3).map((entry, index) => <p key={`${entry.title}-${index}`} className="mt-1 text-slate-600"><span className="capitalize text-primary-700">{entry.type}</span> · {entry.title} · {formatDate(entry.achieved_on)}</p>)}{bulk.entries.length > 3 && <p className="mt-1 text-slate-400">Showing the first 3 entries.</p>}</div>}
      <button type="button" disabled={bulkSaving || !bulk.entries.length} onClick={() => void saveBulk()} className={`${primaryButton} mt-4 w-full sm:w-auto`}><ClipboardPaste size={17} />{bulkSaving ? "Adding achievements…" : `Add ${Math.min(bulk.entries.length, BULK_LIMIT) || ""} achievements`}</button>
    </section>

    <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row"><div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary-700">{editingId !== null ? "Update entry" : "New entry"}</p><h2 className="mt-1 text-lg font-semibold text-slate-900">{editingId !== null ? "Edit achievement" : "Add an achievement"}</h2></div>{editingId !== null && <button type="button" onClick={reset} className="self-start text-sm text-slate-500 underline">Cancel edit</button>}</div>
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Field label="Achievement type"><select className={fieldClass} value={form.type} onChange={(event) => change("type", event.target.value as AchievementType)}>{TYPES.map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}</select></Field>
        <Field label="Title"><input required maxLength={160} className={fieldClass} placeholder="Completed leadership training" value={form.title} onChange={(event) => change("title", event.target.value)} /></Field>
        <Field label="Date achieved"><input required type="date" className={fieldClass} value={form.achieved_on} onChange={(event) => change("achieved_on", event.target.value)} /></Field>
        <Field label="Organisation or place (optional)"><input maxLength={160} className={fieldClass} placeholder="Acme Ltd." value={form.organization ?? ""} onChange={(event) => change("organization", event.target.value)} /></Field>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Field label="Description (optional)"><textarea maxLength={4000} rows={3} className={`${fieldClass} resize-y`} placeholder="What did you achieve and why does it matter to you?" value={form.description ?? ""} onChange={(event) => change("description", event.target.value)} /></Field>
        <Field label="Reference (optional)"><input maxLength={2048} className={fieldClass} placeholder="Jira ticket, note, or URL" value={form.reference_url ?? ""} onChange={(event) => change("reference_url", event.target.value)} /></Field>
      </div>
      <button disabled={saving} className={`${primaryButton} mt-5 w-full sm:w-auto`}><Plus size={17} />{saving ? "Saving…" : editingId !== null ? "Save changes" : "Add achievement"}</button>
    </form>

    <section className="space-y-4">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
        <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary-700">Your story</p><h2 className="mt-1 text-xl font-semibold text-slate-900">Achievement timeline</h2></div>
        <div className="flex flex-col gap-2 lg:items-end">
          <button type="button" disabled={exporting} onClick={() => void exportCsv()} className={`${outlineButton} self-start lg:self-end`}><Download size={16} />{exporting ? "Preparing CSV…" : "Export filtered CSV"}</button>
          <div className="grid gap-2 sm:grid-cols-3">
            <select aria-label="Filter achievements by year" value={year} onChange={(event) => filterAndReset(() => { setYear(event.target.value); setStartDate(""); setEndDate(""); })} className={fieldClass}><option value="all">All years</option>{Array.from({ length: 12 }, (_, index) => new Date().getFullYear() + 1 - index).map((value) => <option key={value} value={value}>{value}</option>)}</select>
            <input aria-label="Achievements start date" type="date" max={endDate || undefined} value={startDate} onChange={(event) => filterAndReset(() => { setStartDate(event.target.value); setYear("all"); })} className={fieldClass} />
            <input aria-label="Achievements end date" type="date" min={startDate || undefined} value={endDate} onChange={(event) => filterAndReset(() => { setEndDate(event.target.value); setYear("all"); })} className={fieldClass} />
          </div>
          {(startDate || endDate) && <button type="button" onClick={() => filterAndReset(() => { setStartDate(""); setEndDate(""); })} className="self-start text-xs font-medium text-slate-500 underline hover:text-slate-900 lg:self-end">Clear date range</button>}
          <div className="flex overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">{[{ key: "all", label: "All" }, ...TYPES].map((type) => <button key={type.key} type="button" onClick={() => filterAndReset(() => setActiveType(type.key))} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition ${activeType === type.key ? "bg-primary-600 text-white" : "text-slate-500 hover:text-slate-900"}`}>{type.label} <span className="ml-1 opacity-75">{type.key === "all" ? counts.total : counts[type.key as AchievementType]}</span></button>)}</div>
        </div>
      </div>

      {loading ? <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-40 animate-pulse rounded-2xl bg-slate-100" />)}</div>
        : !achievements.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Award} title="Your next achievement belongs here." subtitle="Add an entry above to begin building your timeline." /></div>
        : <>
          <div className="grid gap-4 lg:grid-cols-2">{achievements.map((item) => <AchievementCard key={item.id} achievement={item} onPreview={setPreview} onEdit={edit} onDelete={(target) => void remove(target)} />)}</div>
          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 sm:flex-row"><span>Showing {pagination.from}–{pagination.to} of {pagination.total} achievements</span><div className="flex items-center gap-2"><button type="button" disabled={pagination.currentPage <= 1} onClick={() => setPage((current) => current - 1)} className={outlineButton}>Previous</button><span className="px-2">Page {pagination.currentPage} of {pagination.lastPage}</span><button type="button" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => setPage((current) => current + 1)} className={outlineButton}>Next</button></div></div>
        </>}
    </section>

    <Modal isOpen={preview !== null} onClose={() => setPreview(null)} title="Achievement details" size="lg" footer={<button type="button" onClick={() => setPreview(null)} className={outlineButton}>Close</button>}>
      {preview && <dl className="space-y-5"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">{(typeMeta[preview.type] ?? typeMeta.other).label} achievement</p><h3 className="mt-1 text-xl font-semibold text-slate-900">{preview.title}</h3></div><div className="grid gap-4 sm:grid-cols-2"><Detail label="Date achieved">{formatDate(preview.achieved_on)}</Detail><Detail label="Organisation or place">{preview.organization || "Not provided"}</Detail></div><Detail label="Description"><p className="whitespace-pre-wrap leading-6">{preview.description || "No description provided."}</p></Detail>{preview.reference_url && <Detail label="Reference"><ReferenceLink url={preview.reference_url}>Open reference</ReferenceLink></Detail>}</dl>}
    </Modal>
  </div>;
}

function AchievementCard({ achievement, onPreview, onEdit, onDelete }: { achievement: Achievement; onPreview: (item: Achievement) => void; onEdit: (item: Achievement) => void; onDelete: (item: Achievement) => void }) {
  const meta = typeMeta[achievement.type] ?? typeMeta.other;
  const Icon = meta.icon;
  return <article className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="absolute left-0 top-0 h-full w-1 bg-primary-500" />
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700"><Icon size={19} /></span><div className="min-w-0"><span className="text-xs font-semibold uppercase tracking-wide text-primary-700">{meta.label} · {formatDate(achievement.achieved_on)}</span><h3 className="mt-1 truncate font-semibold text-slate-900">{achievement.title}</h3>{achievement.organization && <p className="mt-1 text-sm text-slate-500">{achievement.organization}</p>}</div></div>
      <div className="flex shrink-0 gap-1"><button type="button" onClick={() => onPreview(achievement)} aria-label={`Preview ${achievement.title}`} className="rounded-lg p-2 text-primary-600 hover:bg-primary-50"><Eye size={16} /></button><button type="button" onClick={() => onEdit(achievement)} aria-label={`Edit ${achievement.title}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button><button type="button" onClick={() => onDelete(achievement)} aria-label={`Delete ${achievement.title}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={16} /></button></div>
    </div>
    {achievement.description && <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600">{achievement.description}</p>}
    {achievement.reference_url && <div className="mt-4 text-sm"><ReferenceLink url={achievement.reference_url}>View reference</ReferenceLink></div>}
  </article>;
}
