import { ExternalLink, Pencil, Plus, RefreshCw, Settings2, Sparkles, SquareKanban, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/EmptyState";
import { Modal } from "../../components/Modal";
import { SelectDropdown } from "../../components/SelectDropdown";
import { getJiraSettings } from "../achievements/api/queries";
import { errorText, Field, fieldClass, outlineButton, primaryButton } from "../achievements/components/ui";
import type { JiraSettings } from "../achievements/types";
import { createJiraIssue, deleteJiraIssue, getJiraIssues, getJiraIssueTypes, getJiraTransitions, transitionJiraIssue, type JiraIssue, type JiraIssueType, type JiraProject, type JiraTransition, type NewJiraIssue } from "./api/queries";
import { BulkTaskLog } from "./components/BulkTaskLog";
import { EditIssueForm } from "./components/EditIssueForm";
import { SpaceForm } from "./components/SpaceForm";
import { TextToJira } from "./components/TextToJira";
import { WorkspaceSettings } from "./components/WorkspaceSettings";

const statusTone: Record<string, string> = {
  new: "bg-slate-100 text-slate-700 border-slate-200",
  indeterminate: "bg-sky-50 text-sky-700 border-sky-200",
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
};
const blankIssue = (project: string): NewJiraIssue => ({ project, issue_type_id: "", summary: "", description: "", parent_key: "", status_id: "", assign_to_me: true });

/** Keeps `key` while it is still in the list; with a single workspace there is nothing to choose. */
const pickWorkspace = (list: JiraProject[], key = "") => (list.some((item) => item.key === key) ? key : list.length === 1 ? list[0].key : "");
/** Where the last opened workspace of a connection is remembered, so its issues show on the next visit. */
const lastWorkspace = (connectionId: number | string) => `jira-workspace-${connectionId}`;

export default function JiraBoardPage() {
  const [connections, setConnections] = useState<JiraSettings[]>([]);
  const [connectionId, setConnectionId] = useState("");
  const [projectKey, setProjectKey] = useState("");
  const [issueTypes, setIssueTypes] = useState<JiraIssueType[]>([]);
  const [issues, setIssues] = useState<JiraIssue[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<NewJiraIssue | null>(null);
  const [saving, setSaving] = useState(false);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const [editing, setEditing] = useState<JiraIssue | null>(null);
  // Status changes: which row is open and the transitions Jira allows from its current status.
  const [statusRow, setStatusRow] = useState<{ key: string; options: JiraTransition[] | null } | null>(null);

  const connection = connections.find((item) => String(item.id) === connectionId);
  const projects: JiraProject[] = connection?.workspaces ?? [];
  const project = projects.find((item) => item.key === projectKey);
  const epicType = issueTypes.find((type) => type.name.toLowerCase() === "epic");
  // Replies for a connection or workspace the user has already left are dropped.
  const current = useRef("");
  current.current = `${connectionId}/${projectKey}`;

  useEffect(() => {
    getJiraSettings()
      .then((list) => { const rows = Array.isArray(list) ? list : []; setConnections(rows); if (rows[0]) openConnection(rows[0]); })
      .catch((error) => toast.error(errorText(error, "Unable to load Jira connections.")));
  }, []);

  useEffect(() => {
    setIssueTypes([]); setIssues([]); setStatusRow(null);
    if (!connectionId || !projectKey) return;
    let stale = false;
    getJiraIssueTypes(Number(connectionId), projectKey)
      .then((rows) => { if (!stale) setIssueTypes(rows); })
      .catch((error) => { if (!stale) toast.error(errorText(error, "Unable to load issue types.")); });
    return () => { stale = true; };
  }, [connectionId, projectKey]);

  // Cleared together with the switch, so one workspace never renders with the previous one's issue types.
  const openSpace = (key: string) => { if (key === projectKey) return; setIssueTypes([]); setIssues([]); setProjectKey(key); };
  const openConnection = (item: JiraSettings) => { setIssueTypes([]); setIssues([]); setConnectionId(String(item.id)); setProjectKey(pickWorkspace(item.workspaces ?? [], localStorage.getItem(lastWorkspace(item.id)) ?? "")); };
  const setWorkspaces = (workspaces: JiraProject[], open = projectKey) => {
    setConnections((rows) => rows.map((item) => (String(item.id) === connectionId ? { ...item, workspaces } : item)));
    openSpace(pickWorkspace(workspaces, open));
  };

  const loadIssues = useCallback(async () => {
    if (!connectionId || !projectKey) return;
    const isCurrent = () => current.current === `${connectionId}/${projectKey}`;
    setLoading(true);
    try { const rows = await getJiraIssues(Number(connectionId), projectKey); if (isCurrent()) setIssues(rows); } catch (error) { if (isCurrent()) toast.error(errorText(error, "Unable to load Jira issues.")); } finally { if (isCurrent()) setLoading(false); }
  }, [connectionId, projectKey]);

  useEffect(() => { void loadIssues(); }, [loadIssues]);
  useEffect(() => { if (projectKey) localStorage.setItem(lastWorkspace(connectionId), projectKey); }, [connectionId, projectKey]);

  const openStatus = async (key: string) => {
    setStatusRow({ key, options: null });
    try { setStatusRow({ key, options: await getJiraTransitions(Number(connectionId), key) }); } catch (error) { setStatusRow(null); toast.error(errorText(error, "Unable to load statuses.")); }
  };
  const changeStatus = async (key: string, transitionId: string) => {
    setStatusRow(null);
    try { await transitionJiraIssue(Number(connectionId), key, transitionId); toast.success(`${key} updated.`); await loadIssues(); } catch (error) { toast.error(errorText(error, "Unable to change the status.")); }
  };

  const selectedType = issueTypes.find((type) => type.id === form?.issue_type_id);
  const isEpic = selectedType?.name.toLowerCase() === "epic";
  const taskType = issueTypes.find((type) => type.name.toLowerCase() === "task") ?? issueTypes.find((type) => !type.subtask && type !== epicType);
  // A sub-task hangs under a standard issue; any other non-epic type can sit under an epic.
  const parentsFor = (type?: JiraIssueType) => {
    if (!type || type === epicType) return [];
    return issues.filter((issue) => (type.subtask ? issue.type?.toLowerCase() !== "epic" && !issueTypes.find((item) => item.name === issue.type)?.subtask : issue.type?.toLowerCase() === "epic"));
  };
  const parentOptions = parentsFor(selectedType);

  const remove = async (issue: JiraIssue) => {
    if (!window.confirm(`Delete ${issue.key} "${issue.summary}" from Jira? This cannot be undone.`)) return;
    try {
      await deleteJiraIssue(Number(connectionId), issue.key);
      toast.success(`${issue.key} deleted.`);
      // Jira's search can still return a just-deleted issue, so drop the row here instead of reloading.
      setIssues((rows) => rows.filter((row) => row.key !== issue.key));
    } catch (error) { toast.error(errorText(error, "Unable to delete the issue.")); }
  };

  const openCreate = (type = issueTypes.find((item) => !item.subtask && item !== epicType) ?? issueTypes[0]) => {
    setForm({ ...blankIssue(projectKey), issue_type_id: type?.id ?? "", status_id: type?.statuses[0]?.id ?? "" });
  };
  const setField = <K extends keyof NewJiraIssue>(key: K, value: NewJiraIssue[K]) => setForm((current) => (current ? { ...current, [key]: value } : current));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (selectedType?.subtask && !form.parent_key) { toast.error("A sub-task needs a parent issue."); return; }
    setSaving(true);
    try {
      const result = await createJiraIssue(Number(connectionId), form);
      if (result.warning) toast(result.warning, { icon: "⚠️" }); else toast.success(`${result.key} created.`);
      setForm(null);
      await loadIssues();
    } catch (error) { toast.error(errorText(error, "Unable to create the Jira issue.")); } finally { setSaving(false); }
  };

  return <div className="app-management-page space-y-6">
    <header className="app-page-header"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary-700">Jira work</p><h1 className="mt-2 flex items-center gap-3 font-bold tracking-tight text-slate-900"><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-600 text-white shadow-sm"><SquareKanban className="h-5 w-5" /></span>Jira Board</h1><p className="mt-3 text-sm leading-6 text-slate-600">Choose a workspace, create epics and tasks, turn plain text into Jira work, and update or remove issues.</p></div></header>

    {connections.length === 0 ? <div className="text-center"><EmptyState title="No Jira connection yet" subtitle="Save your Jira site URL, email and API token first, then come back here." /><Link to="/achievements" className={primaryButton}>Connect Jira</Link></div> : <>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <SelectDropdown label="Jira connection" value={connectionId} onChange={(id) => { const item = connections.find((row) => String(row.id) === id); if (item && id !== connectionId) openConnection(item); }} options={connections.map((item) => ({ value: String(item.id), label: item.email, description: item.base_url }))} className="w-full lg:max-w-xs" />
        <div className="flex flex-wrap gap-3 lg:ml-auto">
          <button type="button" onClick={() => setSpaceOpen(true)} className={outlineButton}><Plus size={17} />New workspace</button>
          <button type="button" onClick={() => setSettingsOpen(true)} className={projects.length ? outlineButton : primaryButton}><Settings2 size={16} />{projects.length ? "Manage workspaces" : "Add workspaces"}</button>
        </div>
      </div>
      {!projects.length && <p className="py-8 text-center text-sm text-slate-500">Add the Jira workspaces where you make entries. Then you can write your log.</p>}
    </section>

    {projects.length > 0 && <BulkTaskLog key={connectionId} connectionId={Number(connectionId)} spaces={projects} space={projectKey} onSpaceChange={openSpace} openSpace={project && issueTypes.length ? { key: project.key, types: issueTypes, issues } : null} onCreated={(spaces) => { if (spaces.includes(projectKey)) void loadIssues(); else openSpace(spaces[0]); }} />}
    {project && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-semibold text-slate-900">Issues in {project.name}</h2>
        <button type="button" onClick={() => void loadIssues()} disabled={loading} className={outlineButton}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Refresh</button>
        <button type="button" onClick={() => setTextOpen(true)} disabled={!taskType} className={outlineButton}><Sparkles size={16} />Generate epic</button>
        {epicType && <button type="button" onClick={() => openCreate(epicType)} className={outlineButton}><Plus size={17} />New epic</button>}
        <button type="button" onClick={() => openCreate()} disabled={!issueTypes.length} className={primaryButton}><Plus size={17} />New issue</button>
      </div>
      <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Key</th><th className="px-4 py-3">Summary</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Epic / parent</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Assignee</th><th className="px-4 py-3">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {issues.map((issue) => <tr key={issue.key} className="align-top">
              <td className="whitespace-nowrap px-4 py-3 font-semibold">{connection ? <a href={`${connection.base_url.replace(/\/+$/, "")}/browse/${issue.key}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary-700 hover:text-primary-600">{issue.key}<ExternalLink size={13} /></a> : issue.key}</td>
              <td className="px-4 py-3 text-slate-800">{issue.summary}</td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">{issue.type}</td>
              <td className="px-4 py-3 text-slate-600">{issue.parent_key ? `${issue.parent_key} · ${issue.parent_summary ?? ""}` : "—"}</td>
              <td className="whitespace-nowrap px-4 py-3">{statusRow?.key === issue.key
                ? (statusRow.options === null
                  ? <span className="text-xs text-slate-500">Loading…</span>
                  : <select autoFocus aria-label={`New status for ${issue.key}`} className={fieldClass} defaultValue="" onBlur={() => setStatusRow(null)} onChange={(event) => event.target.value && void changeStatus(issue.key, event.target.value)}>
                      <option value="" disabled>Move to…</option>
                      {statusRow.options.map((option) => <option key={option.id} value={option.id}>{option.to ?? option.name}</option>)}
                    </select>)
                : <button type="button" title="Change status" onClick={() => void openStatus(issue.key)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold hover:opacity-80 ${statusTone[issue.status_category ?? ""] ?? statusTone.new}`}>{issue.status}</button>}</td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">{issue.assignee ?? "Unassigned"}</td>
              <td className="whitespace-nowrap px-4 py-2"><button type="button" onClick={() => setEditing(issue)} title="Edit" aria-label={`Edit ${issue.key}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button><button type="button" onClick={() => void remove(issue)} title="Delete" aria-label={`Delete ${issue.key}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={16} /></button></td>
            </tr>)}
            {!issues.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">{loading ? "Loading issues…" : "No issues in this workspace yet."}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>}</>}

    {spaceOpen && <SpaceForm connectionId={Number(connectionId)} onClose={() => setSpaceOpen(false)} onCreated={(space) => { setSpaceOpen(false); setWorkspaces([...projects, space], space.key); }} />}
    {settingsOpen && <WorkspaceSettings connectionId={Number(connectionId)} saved={projects} onClose={() => setSettingsOpen(false)} onSaved={(workspaces) => { setSettingsOpen(false); setWorkspaces(workspaces); }} />}
    {textOpen && project && <TextToJira connectionId={Number(connectionId)} space={project} epicType={epicType} taskType={taskType} onClose={() => setTextOpen(false)} onCreated={() => void loadIssues()} />}
    {editing && <EditIssueForm connectionId={Number(connectionId)} issue={editing} parentOptions={parentsFor(issueTypes.find((type) => type.name === editing.type))} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void loadIssues(); }} />}

    <Modal isOpen={form !== null} onClose={() => setForm(null)} title={`New issue in ${project?.name ?? ""}`} size="lg">
      {form && <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Issue type"><select required className={fieldClass} value={form.issue_type_id} onChange={(event) => { const type = issueTypes.find((item) => item.id === event.target.value); setForm({ ...form, issue_type_id: event.target.value, status_id: type?.statuses[0]?.id ?? "", parent_key: "" }); }}>
            {issueTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
          </select></Field>
          <Field label="Status"><select className={fieldClass} value={form.status_id} onChange={(event) => setField("status_id", event.target.value)}>
            {selectedType?.statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}
          </select></Field>
        </div>
        <Field label="Summary"><input required maxLength={255} className={fieldClass} value={form.summary} onChange={(event) => setField("summary", event.target.value)} placeholder={isEpic ? "e.g. Life Dashboard" : "What needs to be done?"} /></Field>
        {!isEpic && <Field label={selectedType?.subtask ? "Parent issue (required)" : "Epic (optional)"}><select className={fieldClass} value={form.parent_key} onChange={(event) => setField("parent_key", event.target.value)}>
          <option value="">{selectedType?.subtask ? "Choose a parent issue" : "No epic"}</option>
          {parentOptions.map((issue) => <option key={issue.key} value={issue.key}>{issue.key} · {issue.summary}</option>)}
        </select></Field>}
        <Field label="Description (optional)"><textarea rows={5} maxLength={20000} className={fieldClass} value={form.description} onChange={(event) => setField("description", event.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.assign_to_me} onChange={(event) => setField("assign_to_me", event.target.checked)} />Assign to me</label>
        <div className="flex justify-end gap-3"><button type="button" onClick={() => setForm(null)} className={outlineButton}>Cancel</button><button type="submit" disabled={saving} className={primaryButton}>{saving ? "Creating…" : "Create in Jira"}</button></div>
      </form>}
    </Modal>
  </div>;
}
