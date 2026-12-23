import { CheckCircle2, Eye, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { Modal } from "../../../components/Modal";
import { deleteGeneratedAchievement, getGeneratedAchievements, updateGeneratedAchievement } from "../api/queries";
import type { AchievementType, GeneratedAchievement, Pagination } from "../types";
import { Detail, errorText, Field, fieldClass, formatDate, outlineButton, primaryButton, ReferenceLink } from "./ui";

type DraftForm = { type: AchievementType; title: string; achievement_date: string; organization: string; description: string; reference_url: string; status: string };
const emptyPagination: Pagination = { from: 0, to: 0, total: 0, currentPage: 1, lastPage: 1 };
const toForm = (row: GeneratedAchievement): DraftForm => ({ type: row.type ?? "workplace", title: row.title ?? "", achievement_date: row.achievement_date?.slice(0, 10) ?? "", organization: row.organization ?? "", description: row.description ?? "", reference_url: row.reference_url ?? "", status: row.status ?? "draft" });

export function GeneratedAchievementsTable() {
  const [rows, setRows] = useState<GeneratedAchievement[]>([]);
  const [meta, setMeta] = useState(emptyPagination);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<GeneratedAchievement | null>(null);
  const [editing, setEditing] = useState<GeneratedAchievement | null>(null);
  const [form, setForm] = useState<DraftForm | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getGeneratedAchievements(page);
      setRows(result.rows);
      setMeta(result.pagination);
    } catch (error) { toast.error(errorText(error, "Unable to load generated achievements.")); }
    finally { setLoading(false); }
  }, [page]);
  useEffect(() => { void load(); }, [load]);

  // shortcut: search only filters the loaded page, because the generated-drafts endpoint has no search param; upgrade if the API gains one.
  const filtered = useMemo(() => rows.filter((row) => `${row.title} ${row.type} ${row.description}`.toLowerCase().includes(search.toLowerCase())), [rows, search]);

  const openEdit = (row: GeneratedAchievement) => { setSelected(null); setEditing(row); setForm(toForm(row)); };
  const closeEdit = () => { setEditing(null); setForm(null); };

  const approve = async (row: GeneratedAchievement) => {
    try { await updateGeneratedAchievement(row.id, { status: "approved" }); toast.success("Achievement approved."); await load(); }
    catch (error) { toast.error(errorText(error, "Unable to approve achievement.")); }
  };
  const remove = async (row: GeneratedAchievement) => {
    if (!window.confirm(`Delete generated achievement "${row.title}"?`)) return;
    try {
      await deleteGeneratedAchievement(row.id);
      toast.success("Generated achievement deleted.");
      if (selected?.id === row.id) setSelected(null);
      if (rows.length === 1 && page > 1) setPage(page - 1); else await load();
    } catch (error) { toast.error(errorText(error, "Unable to delete achievement.")); }
  };
  const saveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing || !form) return;
    setSaving(true);
    try {
      await updateGeneratedAchievement(editing.id, { ...form, title: form.title.trim(), description: form.description.trim(), organization: form.organization.trim() || null, reference_url: form.reference_url.trim() || null });
      toast.success("Generated achievement updated.");
      closeEdit();
      await load();
    } catch (error) { toast.error(errorText(error, "Unable to update achievement.")); }
    finally { setSaving(false); }
  };
  const change = <K extends keyof DraftForm>(key: K, value: DraftForm[K]) => setForm((current) => current && { ...current, [key]: value });

  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary-700">Review queue</p><h2 className="mt-1 text-xl font-semibold text-slate-900">Generated Jira achievements</h2><p className="mt-1 text-sm text-slate-500">Review, update, and approve evidence-based drafts before using them professionally.</p></div>
      <input aria-label="Search drafts" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search drafts" className={`${fieldClass} sm:w-56`} />
    </div>
    {loading ? <p className="py-8 text-center text-slate-500">Loading generated achievements…</p>
      : !filtered.length ? <p className="py-8 text-center text-slate-500">{rows.length ? "No drafts match your search." : "No generated drafts yet. Use Jira sync to create some."}</p>
      : <>
        <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><tr>{["Type", "Title", "Date", "Organisation", "Status", ""].map((heading) => <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>)}</tr></thead>
          <tbody>{filtered.map((row) => <tr key={row.id} className="border-b border-slate-100 align-top text-slate-600">
            <td className="px-3 py-4"><span className="rounded-full bg-primary-50 px-2 py-1 text-xs capitalize text-primary-700">{row.type}</span></td>
            <td className="max-w-sm px-3 py-4"><p className="truncate font-medium text-slate-900">{row.title}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{row.description}</p></td>
            <td className="whitespace-nowrap px-3 py-4">{formatDate(row.achievement_date)}</td>
            <td className="px-3 py-4">{row.organization || "—"}</td>
            <td className={`px-3 py-4 text-xs font-semibold capitalize ${row.status === "approved" ? "text-emerald-600" : "text-amber-600"}`}>{row.status}</td>
            <td className="px-3 py-4"><div className="flex gap-1">
              {row.status !== "approved" && <button type="button" onClick={() => void approve(row)} title="Approve" aria-label={`Approve ${row.title}`} className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"><CheckCircle2 size={16} /></button>}
              <button type="button" onClick={() => setSelected(row)} title="Preview details" aria-label={`Preview ${row.title}`} className="rounded-lg p-2 text-primary-600 hover:bg-primary-50"><Eye size={16} /></button>
              <button type="button" onClick={() => openEdit(row)} title="Edit" aria-label={`Edit ${row.title}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button>
              <button type="button" onClick={() => void remove(row)} title="Delete" aria-label={`Delete ${row.title}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={16} /></button>
            </div></td>
          </tr>)}</tbody>
        </table></div>
        <div className="mt-4 flex items-center justify-between text-sm text-slate-500"><span>{meta.total} records</span><div className="flex items-center gap-2"><button type="button" disabled={meta.currentPage <= 1} onClick={() => setPage((value) => value - 1)} className={outlineButton}>Previous</button><span>Page {meta.currentPage} of {meta.lastPage}</span><button type="button" disabled={meta.currentPage >= meta.lastPage} onClick={() => setPage((value) => value + 1)} className={outlineButton}>Next</button></div></div>
      </>}

    <Modal isOpen={selected !== null} onClose={() => setSelected(null)} title="Achievement details" size="lg" footer={<><button type="button" onClick={() => selected && openEdit(selected)} className={primaryButton}>Edit achievement</button><button type="button" onClick={() => setSelected(null)} className={outlineButton}>Close</button></>}>
      {selected && <dl className="space-y-5"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">{selected.type} · {selected.status}</p><h3 className="mt-1 text-xl font-semibold text-slate-900">{selected.title}</h3></div><div className="grid gap-4 sm:grid-cols-2"><Detail label="Date">{formatDate(selected.achievement_date)}</Detail><Detail label="Organisation">{selected.organization || "Not provided"}</Detail></div><Detail label="Description"><p className="whitespace-pre-wrap leading-6">{selected.description}</p></Detail><Detail label="Source issues">{selected.issues?.length ? selected.issues.map((issue) => issue.issue_key).join(", ") : "No source issues available"}</Detail>{selected.reference_url && <Detail label="Reference"><ReferenceLink url={selected.reference_url}>Open Jira reference</ReferenceLink></Detail>}</dl>}
    </Modal>

    <Modal isOpen={editing !== null} onClose={closeEdit} title="Edit generated achievement" size="2xl">
      {form && <form onSubmit={saveEdit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type"><select value={form.type} onChange={(event) => change("type", event.target.value as AchievementType)} className={fieldClass}><option value="workplace">Workplace</option><option value="personal">Personal</option><option value="other">Other</option></select></Field>
          <Field label="Date"><input required type="date" value={form.achievement_date} onChange={(event) => change("achievement_date", event.target.value)} className={fieldClass} /></Field>
        </div>
        <Field label="Title"><input required maxLength={200} value={form.title} onChange={(event) => change("title", event.target.value)} className={fieldClass} /></Field>
        <Field label="Organisation or place"><input maxLength={160} value={form.organization} onChange={(event) => change("organization", event.target.value)} className={fieldClass} /></Field>
        <Field label="Description"><textarea required maxLength={4000} rows={5} value={form.description} onChange={(event) => change("description", event.target.value)} className={`${fieldClass} resize-y`} /></Field>
        <Field label="Reference URL"><input maxLength={2048} value={form.reference_url} onChange={(event) => change("reference_url", event.target.value)} className={fieldClass} /></Field>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={closeEdit} className={outlineButton}>Cancel</button><button disabled={saving} className={primaryButton}>{saving ? "Saving…" : "Save changes"}</button></div>
      </form>}
    </Modal>
  </section>;
}
