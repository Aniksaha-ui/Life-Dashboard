import { useEffect, useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { Modal } from "../../../components/Modal";
import { errorText, fieldClass, outlineButton, primaryButton } from "../../achievements/components/ui";
import { getJiraProjects, saveJiraWorkspaces, type JiraProject } from "../api/queries";

/** Choose which of the connection's Jira spaces appear on the board and accept entries. */
export function WorkspaceSettings({ connectionId, saved, onClose, onSaved }: { connectionId: number; saved: JiraProject[]; onClose: () => void; onSaved: (workspaces: JiraProject[]) => void }) {
  const [available, setAvailable] = useState<JiraProject[]>([]);
  const [keys, setKeys] = useState(() => saved.map((item) => item.key));
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stale = false;
    getJiraProjects(connectionId)
      .then((rows) => { if (!stale) setAvailable(rows); })
      .catch((error) => { if (!stale) toast.error(errorText(error, "Unable to load Jira workspaces.")); })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [connectionId]);

  // A saved workspace that Jira no longer returns stays listed, so it can be removed.
  const all = [...available, ...saved.filter((item) => !available.some((row) => row.key === item.key))];
  const shown = all.filter((item) => `${item.key} ${item.name}`.toLowerCase().includes(search.trim().toLowerCase()));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const workspaces = await saveJiraWorkspaces(connectionId, all.filter((item) => keys.includes(item.key)).map(({ key, name }) => ({ key, name })));
      toast.success("Workspaces saved.");
      onSaved(workspaces);
    } catch (error) { toast.error(errorText(error, "Unable to save the workspaces.")); setSaving(false); }
  };

  return <Modal isOpen onClose={() => { if (!saving) onClose(); }} title="Manage workspaces">
    <form onSubmit={submit} className="grid gap-4">
      <p className="text-sm text-slate-600">Tick the workspaces where you make entries. Only these appear on the board. Removing one here does not delete anything in Jira.</p>
      <input type="search" aria-label="Search workspaces" placeholder="Search by name or key" className={fieldClass} value={search} onChange={(event) => setSearch(event.target.value)} />
      <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
        {shown.map((item) => <li key={item.key}><label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-slate-50">
          <input type="checkbox" checked={keys.includes(item.key)} onChange={(event) => setKeys(event.target.checked ? [...keys, item.key] : keys.filter((key) => key !== item.key))} />
          <span className="min-w-0 flex-1 break-words font-medium text-slate-900">{item.name}</span><span className="text-xs text-slate-500">{item.key}</span>
        </label></li>)}
        {(loading || !shown.length) && <li className="px-4 py-6 text-center text-sm text-slate-500">{loading ? "Loading workspaces from Jira…" : "No workspaces found."}</li>}
      </ul>
      <div className="flex items-center justify-end gap-3"><span className="mr-auto text-sm text-slate-600">{keys.length} selected</span><button type="button" onClick={onClose} disabled={saving} className={outlineButton}>Cancel</button><button type="submit" disabled={saving || loading} className={primaryButton}>{saving ? "Saving…" : "Save workspaces"}</button></div>
    </form>
  </Modal>;
}
