import { useEffect, useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { Modal } from "../../../components/Modal";
import { errorText, Field, fieldClass, outlineButton, primaryButton } from "../../achievements/components/ui";
import { getJiraIssue, updateJiraIssue, type JiraIssue, type JiraIssueDetails } from "../api/queries";

export function EditIssueForm({ connectionId, issue, parentOptions, onClose, onSaved }: { connectionId: number; issue: JiraIssue; parentOptions: JiraIssue[]; onClose: () => void; onSaved: () => void }) {
  const [original, setOriginal] = useState<JiraIssueDetails | null>(null);
  const [form, setForm] = useState({ summary: "", description: "", parent_key: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stale = false;
    getJiraIssue(connectionId, issue.key)
      .then((data) => { if (stale) return; setOriginal(data); setForm({ summary: data.summary, description: data.description, parent_key: data.parent_key ?? "" }); })
      .catch((error) => { if (stale) return; toast.error(errorText(error, "Unable to load the issue.")); onClose(); });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId, issue.key]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!original) return;
    // Only changed fields are sent: an untouched description keeps its formatting in Jira.
    const changes = {
      ...(form.summary !== original.summary && { summary: form.summary }),
      ...(form.description !== original.description && { description: form.description }),
      ...(form.parent_key !== (original.parent_key ?? "") && { parent_key: form.parent_key }),
    };
    if (!Object.keys(changes).length) { onClose(); return; }
    setSaving(true);
    try { await updateJiraIssue(connectionId, issue.key, changes); toast.success(`${issue.key} updated.`); onSaved(); } catch (error) { toast.error(errorText(error, "Unable to update the issue.")); setSaving(false); }
  };

  const parentMissing = original?.parent_key && !parentOptions.some((item) => item.key === original.parent_key);

  return <Modal isOpen onClose={() => { if (!saving) onClose(); }} title={`Edit ${issue.key}`} size="lg">
    {!original ? <p className="py-10 text-center text-sm text-slate-500">Loading…</p> : <form onSubmit={submit} className="grid gap-4">
      <Field label="Summary"><input required maxLength={255} className={fieldClass} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} /></Field>
      {(parentOptions.length > 0 || original.parent_key) && <Field label="Epic / parent"><select className={fieldClass} value={form.parent_key} onChange={(event) => setForm({ ...form, parent_key: event.target.value })}>
        {!original.parent_key && <option value="">None</option>}
        {parentMissing && <option value={original.parent_key ?? ""}>{original.parent_key}</option>}
        {parentOptions.map((item) => <option key={item.key} value={item.key}>{item.key} · {item.summary}</option>)}
      </select></Field>}
      <Field label="Description"><textarea rows={8} maxLength={20000} className={fieldClass} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
      {original.has_formatting && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">This description has formatting in Jira (such as lists, links or images). If you change it here it is saved as plain text and that formatting is lost. Leave it as is to keep it.</p>}
      <div className="flex justify-end gap-3"><button type="button" onClick={onClose} disabled={saving} className={outlineButton}>Cancel</button><button type="submit" disabled={saving} className={primaryButton}>{saving ? "Saving…" : "Save changes"}</button></div>
    </form>}
  </Modal>;
}
