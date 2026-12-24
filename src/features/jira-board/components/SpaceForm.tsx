import { useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { Modal } from "../../../components/Modal";
import { errorText, Field, fieldClass, outlineButton, primaryButton } from "../../achievements/components/ui";
import { createJiraSpace, type JiraProject } from "../api/queries";

/** "AI Related works" -> "ARW", "Support" -> "SUPP". Only a suggestion; the user can change it. */
const suggestKey = (name: string) => {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/^[0-9 ]+/, "").split(" ").filter(Boolean);
  return (words.length > 1 ? words.map((word) => word[0]).join("") : (words[0] ?? "").slice(0, 4)).slice(0, 10);
};

export function SpaceForm({ connectionId, onClose, onCreated }: { connectionId: number; onClose: () => void; onCreated: (space: JiraProject) => void }) {
  const [name, setName] = useState("");
  const [customKey, setCustomKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const key = customKey ?? suggestKey(name);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const space = await createJiraSpace(connectionId, { name: name.trim(), key });
      toast.success(`${space.name} created.`);
      onCreated(space);
    } catch (error) { toast.error(errorText(error, "Unable to create the workspace.")); setSaving(false); }
  };

  return <Modal isOpen onClose={() => { if (!saving) onClose(); }} title="New Jira workspace">
    <form onSubmit={submit} className="grid gap-4">
      <Field label="Name"><input required autoFocus maxLength={80} className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Life Dashboard" /></Field>
      <Field label="Key (starts every issue number, e.g. LD-1)"><input required pattern="[A-Z][A-Z0-9]{1,9}" title="2 to 10 capital letters or digits, starting with a letter" maxLength={10} className={fieldClass} value={key} onChange={(event) => setCustomKey(event.target.value.toUpperCase())} /></Field>
      <p className="text-xs text-slate-500">Creates a team-managed Kanban workspace (Jira calls it a space) with you as lead, and adds it to your list. Your Jira account needs the Administer Jira permission.</p>
      <div className="flex justify-end gap-3"><button type="button" onClick={onClose} disabled={saving} className={outlineButton}>Cancel</button><button type="submit" disabled={saving} className={primaryButton}>{saving ? "Creating…" : "Create workspace"}</button></div>
    </form>
  </Modal>;
}
