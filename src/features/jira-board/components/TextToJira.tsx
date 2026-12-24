import { Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { Modal } from "../../../components/Modal";
import { errorText, Field, fieldClass, formatDate, outlineButton, primaryButton } from "../../achievements/components/ui";
import { createJiraIssue, draftJiraWork, type JiraDraftGroup, type JiraDraftTask, type JiraIssueType, type JiraProject, type JiraStatusCategory } from "../api/queries";

/** `epicKey` is set once the epic exists in Jira, so a retry after a failure continues instead of duplicating. */
type Group = JiraDraftGroup & { epicKey?: string };

const statuses: { value: JiraStatusCategory; label: string }[] = [{ value: "done", label: "Done" }, { value: "indeterminate", label: "Pending" }, { value: "new", label: "Todo" }];
const duration = (minutes: number) => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(" ");
const example = "2026-12-01\nD(Done) Task 1  1h\nP(Pending) Task 2  1h 30m\nT(Todo) Task 3  1h";

export function TextToJira({ connectionId, space, epicType, taskType, onClose, onCreated }: { connectionId: number; space: JiraProject; epicType?: JiraIssueType; taskType?: JiraIssueType; onClose: () => void; onCreated: () => void }) {
  const [text, setText] = useState("");
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [assign, setAssign] = useState(true);
  const [busy, setBusy] = useState(false);

  const setGroup = (index: number, change: Partial<Group>) => setGroups((list) => list?.map((group, i) => (i === index ? { ...group, ...change } : group)) ?? null);

  const setTask = (index: number, taskIndex: number, change: Partial<JiraDraftTask>) => setGroups((list) => list?.map((group, i) => (i === index ? { ...group, tasks: group.tasks.map((task, j) => (j === taskIndex ? { ...task, ...change } : task)) } : group)) ?? null);

  const generate = async () => {
    setBusy(true);
    try {
      const drafts = await draftJiraWork(text.trim());
      setGroups(epicType ? drafts : drafts.map((group) => ({ ...group, epic: "" })));
    } catch (error) { toast.error(errorText(error, "Unable to draft Jira work.")); } finally { setBusy(false); }
  };

  const create = async () => {
    if (!groups) return;
    setBusy(true);
    const left: Group[] = groups.map((group) => ({ ...group, tasks: [...group.tasks] }));
    const warnings: string[] = [];
    const add = async (typeId: string, summary: string, description: string, parent_key = "", work: { status_category?: JiraStatusCategory; date?: string | null; minutes?: number | null } = {}) => {
      const result = await createJiraIssue(connectionId, { project: space.key, issue_type_id: typeId, summary, description, parent_key, status_id: "", assign_to_me: assign, ...work });
      if (result.warning) warnings.push(result.warning);
      return result.key;
    };
    const showWarnings = () => { if (warnings.length) toast(warnings.join("\n"), { icon: "⚠️", duration: 12000, style: { whiteSpace: "pre-line" } }); };
    let created = 0;
    try {
      while (left.length) {
        const group = left[0];
        if (group.epic.trim() && !group.epicKey && epicType) { group.epicKey = await add(epicType.id, group.epic.trim(), group.description); created++; }
        while (group.tasks.length) {
          const task = group.tasks[0];
          if (taskType && task.summary.trim()) { await add(taskType.id, task.summary.trim(), task.description, group.epicKey, { status_category: task.status, date: group.date, minutes: task.minutes }); created++; }
          group.tasks.shift();
        }
        left.shift();
      }
      toast.success(`${created} issue${created === 1 ? "" : "s"} created in ${space.name}.`);
      onCreated();
      onClose();
    } catch (error) {
      toast.error(`${errorText(error, "Unable to create the Jira issues.")}${created ? ` ${created} were created; the rest are still listed.` : ""}`);
      setGroups(left);
      if (created) onCreated();
    } finally { showWarnings(); setBusy(false); }
  };

  const total = groups?.reduce((sum, group) => sum + group.tasks.filter((task) => task.summary.trim()).length + (group.epic.trim() && !group.epicKey ? 1 : 0), 0) ?? 0;

  return <Modal isOpen onClose={() => { if (!busy) onClose(); }} title={`Create from text in ${space.name}`} size="xl">
    <div className="grid gap-4">
      {!groups ? <>
        <Field label="Paste your daily work, or describe a goal"><textarea autoFocus rows={8} maxLength={5000} disabled={busy} className={fieldClass} value={text} onChange={(event) => setText(event.target.value)} placeholder={example} /></Field>
        <div className="text-xs leading-5 text-slate-500">
          <p><strong>Daily work:</strong> a date, then one task per line starting with D (done), P (pending) or T (todo), and the time at the end. The date becomes the due date; time is logged for done tasks and saved as the estimate for the others.</p>
          <p><strong>Anything else</strong> is sent to the AI service to draft {epicType ? "an epic and its tasks" : "tasks (this space has no epics)"}. You review everything before it goes to Jira.</p>
        </div>
        <div className="flex justify-end gap-3"><button type="button" onClick={onClose} disabled={busy} className={outlineButton}>Cancel</button><button type="button" onClick={() => void generate()} disabled={busy || text.trim().length < 3} className={primaryButton}><Sparkles size={16} />{busy ? "Reading…" : "Preview"}</button></div>
      </> : <>
        {groups.map((group, index) => <fieldset key={index} disabled={busy} className="grid gap-2 rounded-xl border border-slate-200 p-4">
          {group.date && <p className="text-sm font-semibold text-slate-900">{formatDate(group.date)}</p>}
          {group.epicKey ? <p className="text-sm font-semibold text-slate-900">{group.epicKey} · {group.epic}</p> : epicType && <Field label="Epic (leave empty for none)"><input maxLength={255} className={fieldClass} value={group.epic} onChange={(event) => setGroup(index, { epic: event.target.value })} /></Field>}
          {group.tasks.map((task, taskIndex) => <div key={taskIndex} className="flex items-start gap-2">
            <div className="min-w-0 flex-1"><input aria-label={`Task ${taskIndex + 1}`} maxLength={255} className={fieldClass} value={task.summary} onChange={(event) => setTask(index, taskIndex, { summary: event.target.value })} />{task.description && <p className="mt-1 px-1 text-xs text-slate-500">{task.description}</p>}</div>
            {task.status && <select aria-label={`Status of ${task.summary}`} className={`${fieldClass} max-w-28`} value={task.status} onChange={(event) => setTask(index, taskIndex, { status: event.target.value as JiraStatusCategory })}>{statuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select>}
            {task.minutes && <span className="whitespace-nowrap py-2 text-sm text-slate-600">{duration(task.minutes)}</span>}
            <button type="button" onClick={() => setGroup(index, { tasks: group.tasks.filter((_, i) => i !== taskIndex) })} aria-label={`Remove ${task.summary}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={16} /></button>
          </div>)}
        </fieldset>)}
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={assign} disabled={busy} onChange={(event) => setAssign(event.target.checked)} />Assign to me</label>
        <div className="flex justify-end gap-3"><button type="button" onClick={() => setGroups(null)} disabled={busy} className={outlineButton}>Back to text</button><button type="button" onClick={() => void create()} disabled={busy || !total} className={primaryButton}>{busy ? "Creating…" : `Create ${total} in Jira`}</button></div>
      </>}
    </div>
  </Modal>;
}
