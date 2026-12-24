import { Plus, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { DateRangePicker } from "../../../components/DateRangePicker";
import { SelectDropdown } from "../../../components/SelectDropdown";
import {
  errorText,
  Field,
  fieldClass,
  outlineButton,
  primaryButton,
  todayLocal,
} from "../../achievements/components/ui";
import {
  createJiraIssue,
  getJiraIssues,
  getJiraIssueTypes,
  readJiraLog,
  type JiraIssue,
  type JiraIssueType,
  type JiraLogDay,
  type JiraProject,
  type JiraStatusCategory,
} from "../api/queries";

interface SpaceData {
  types: JiraIssueType[];
  issues: JiraIssue[];
}
interface Row {
  id: number;
  status: JiraStatusCategory;
  space: string;
  epic: string;
  typeId: string;
  title: string;
  description: string;
  start: string;
  due: string;
  estimate: string;
  spent: string;
}

const STATUSES: {
  value: JiraStatusCategory;
  letter: string;
  label: string;
  tone: string;
}[] = [
  {
    value: "done",
    letter: "D",
    label: "Done",
    tone: "bg-emerald-500 text-white",
  },
  {
    value: "indeterminate",
    letter: "P",
    label: "Pending",
    tone: "bg-sky-500 text-white",
  },
  {
    value: "new",
    letter: "T",
    label: "Todo",
    tone: "bg-slate-200 text-slate-700",
  },
];
const DURATION = "\\s*(?=\\S)(\\d+(\\.\\d+)?\\s*[hH])?\\s*(\\d+\\s*[mM])?\\s*";
const toMinutes = (text: string) =>
  Math.round(Number(text.match(/([\d.]+)\s*h/i)?.[1] ?? 0) * 60) +
    Number(text.match(/(\d+)\s*m/i)?.[1] ?? 0) || null;
const toText = (minutes: number | null) =>
  minutes
    ? [
        Math.floor(minutes / 60) && `${Math.floor(minutes / 60)}h`,
        minutes % 60 && `${minutes % 60}m`,
      ]
        .filter(Boolean)
        .join(" ")
    : "";

let nextId = 0;
const blankRow = (space: string): Row => ({
  id: nextId++,
  status: "new",
  space,
  epic: "",
  typeId: "",
  title: "",
  description: "",
  start: todayLocal(),
  due: todayLocal(),
  estimate: "",
  spent: "",
});

const isEpic = (name?: string | null) => name?.toLowerCase() === "epic";
const taskTypes = (data?: SpaceData) =>
  data?.types.filter((type) => !type.subtask && !isEpic(type.name)) ?? [];
/** The row's own choice, or "Task" (else the first type) until one is picked. */
const typeOf = (row: Row, data?: SpaceData) =>
  row.typeId ||
  (
    taskTypes(data).find((type) => type.name.toLowerCase() === "task") ??
    taskTypes(data)[0]
  )?.id ||
  "";

/** Write a log, preview it, fill the rows, then submit them to Jira. `openSpace` is the space already loaded on the page. */
export function BulkTaskLog({
  connectionId,
  spaces,
  space,
  onSpaceChange,
  openSpace,
  onCreated,
}: {
  connectionId: number;
  spaces: JiraProject[];
  /** Key of the workspace chosen in this form, or "". The page lists its issues. */
  space: string;
  onSpaceChange: (key: string) => void;
  openSpace: ({ key: string } & SpaceData) | null;
  onCreated: (spaces: string[]) => void;
}) {
  const [textOpen, setTextOpen] = useState(true);
  const [text, setText] = useState("");
  const [days, setDays] = useState<JiraLogDay[] | null>(null);
  const [rows, setRows] = useState<Row[]>(() => [
    blankRow(openSpace?.key ?? ""),
  ]);
  const [loaded, setLoaded] = useState<Record<string, SpaceData>>({});
  const [busy, setBusy] = useState(false);

  // Rows keep their space after the page moves to another one, so its data must stay available.
  useEffect(() => {
    if (openSpace) setLoaded((all) => ({ ...all, [openSpace.key]: openSpace }));
  }, [openSpace]);

  const dataFor = (space: string) =>
    openSpace?.key === space ? openSpace : loaded[space];
  // A row nobody has typed in follows the space opened on the page.
  const spaceOf = (row: Row) => row.space || openSpace?.key || "";
  const change = (id: number, values: Partial<Row>) =>
    setRows((list) =>
      list.map((row) => (row.id === id ? { ...row, ...values } : row)),
    );

  /** The form's workspace applies to every task; one task can still be moved in its own row. */
  const chooseForAll = (key: string) => {
    setRows((list) =>
      list.map((row) => ({ ...row, space: key, epic: "", typeId: "" })),
    );
    onSpaceChange(key);
  };

  /** False when the workspace's task types and epics could not be loaded. */
  const loadSpace = async (space: string) => {
    if (!space || dataFor(space)) return true;
    try {
      const [types, issues] = await Promise.all([
        getJiraIssueTypes(connectionId, space),
        getJiraIssues(connectionId, space),
      ]);
      setLoaded((all) => ({ ...all, [space]: { types, issues } }));
      return true;
    } catch (error) {
      toast.error(errorText(error, "Unable to load that workspace."));
      return false;
    }
  };
  const chooseSpace = (id: number, space: string) => {
    change(id, { space, epic: "", typeId: "" });
    void loadSpace(space);
  };

  const preview = async () => {
    setBusy(true);
    try {
      setDays(await readJiraLog(text));
    } catch (error) {
      toast.error(errorText(error, "Unable to read the log."));
    } finally {
      setBusy(false);
    }
  };

  const fill = async () => {
    if (!days || !space) return;
    setBusy(true);
    const ready = await loadSpace(space);
    setBusy(false);
    if (!ready) return;
    const filled = days.flatMap((day) =>
      day.tasks.map((task): Row => ({
        ...blankRow(space),
        status: task.status,
        title: task.summary,
        start: day.date,
        due: day.date,
        estimate: toText(task.minutes),
        spent: task.status === "done" ? toText(task.minutes) : "", // unfinished work only has an estimate
      })),
    );
    setRows((list) => [...list.filter((row) => row.title.trim()), ...filled]);
    setDays(null);
    setText("");
    setTextOpen(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (rows.some((row) => !typeOf(row, dataFor(spaceOf(row))))) {
      toast.error("Choose a workspace and task type for every row.");
      return;
    }
    setBusy(true);
    const warnings: string[] = [];
    let created = 0;
    const createdIn: string[] = [];
    try {
      for (const row of rows) {
        const space = spaceOf(row);
        const result = await createJiraIssue(connectionId, {
          project: space,
          issue_type_id: typeOf(row, dataFor(space)),
          summary: row.title.trim(),
          description: row.description.trim(),
          parent_key: row.epic,
          status_id: "",
          assign_to_me: true,
          status_category: row.status,
          start_date: row.start || null,
          due_date: row.due || null,
          estimate_minutes: toMinutes(row.estimate),
          spent_minutes: toMinutes(row.spent),
        });
        created++;
        createdIn.push(space);
        if (result.warning) warnings.push(result.warning);
        setRows((list) => list.filter((item) => item.id !== row.id)); // a retry after a failure must not create this one again
      }
      toast.success(
        `${created} task${created === 1 ? "" : "s"} created in Jira.`,
      );
      setRows([blankRow("")]);
    } catch (error) {
      toast.error(
        `${errorText(error, "Unable to create the task.")}${created ? ` (${created} created; the rest are still listed.)` : ""}`,
      );
    } finally {
      if (warnings.length)
        toast(warnings.join("\n"), {
          icon: "⚠️",
          duration: 12000,
          style: { whiteSpace: "pre-line" },
        });
      if (created) onCreated(createdIn);
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Create tasks & log in bulk
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Choose the workspace, write your log, preview it, then check the
            filled tasks and submit.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setTextOpen(!textOpen)}
          disabled={busy}
          className={outlineButton}
        >
          {!textOpen
            ? "Write a text log"
            : rows.some((row) => row.title.trim())
              ? "Back to tasks"
              : "Enter by hand"}
        </button>
      </div>

      <SelectDropdown
        label="Workspace"
        value={space}
        onChange={chooseForAll}
        searchable
        placeholder="Choose a workspace"
        disabled={busy}
        options={spaces.map((item) => ({
          value: item.key,
          label: item.name,
          badge: item.key,
        }))}
        className="mt-5 w-full sm:max-w-md"
      />
      {!textOpen && rows.length > 1 && (
        <p className="mt-2 text-xs text-slate-500">
          Changing this moves every task below. To move only one, change it in
          its row.
        </p>
      )}

      {textOpen && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <textarea
            aria-label="Work log"
            rows={7}
            maxLength={5000}
            readOnly={days !== null}
            className={`${fieldClass} font-mono`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={
              "10-10-2026\ntask 1 1h\ntask 2 1h 30m\nP(Pending) task 3 1h"
            }
          />
          <p className="mt-2 text-xs text-slate-500">
            A date (dd-mm-yyyy), then &quot;Title - time&quot; or &quot;Title
            time&quot; lines for that date. Tasks are Done unless the line
            starts with P (pending) or T (todo).
          </p>
          {days && (
            <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white text-sm">
              {days.map((day) => (
                <div key={day.date}>
                  <div className="flex justify-between bg-slate-200 px-3 py-2 font-semibold text-slate-700">
                    <span>{day.date}</span>
                    <span>
                      {toText(
                        day.tasks.reduce(
                          (sum, task) => sum + (task.minutes ?? 0),
                          0,
                        ),
                      )}
                    </span>
                  </div>
                  {day.tasks.map((task, index) => (
                    <div
                      key={index}
                      className="flex justify-between gap-3 px-3 py-2 text-slate-800"
                    >
                      <span className="min-w-0 break-words">
                        {task.summary}
                        {task.status !== "done" && (
                          <span className="ml-2 text-xs text-slate-500">
                            {
                              STATUSES.find(
                                (item) => item.value === task.status,
                              )?.label
                            }
                          </span>
                        )}
                      </span>
                      <span className="whitespace-nowrap text-slate-600">
                        {toText(task.minutes) || "No time"}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-end justify-end gap-3">
            {days ? (
              <>
                {!space && (
                  <p className="mr-auto text-sm text-slate-600">
                    Choose a workspace above to fill the tasks.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setDays(null)}
                  disabled={busy}
                  className={outlineButton}
                >
                  Back to edit
                </button>
                <button
                  type="button"
                  onClick={() => void fill()}
                  disabled={busy || !space}
                  className={primaryButton}
                >
                  {busy ? "Filling…" : "Confirm & fill"}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void preview()}
                disabled={busy || !text.trim()}
                className={primaryButton}
              >
                Preview
              </button>
            )}
          </div>
        </div>
      )}

      {!textOpen && (
        <form onSubmit={submit} className="mt-4">
          <fieldset disabled={busy} className="grid min-w-0 gap-3">
            {rows.map((row, index) => {
              const space = spaceOf(row);
              const data = dataFor(space);
              const status =
                STATUSES.find((item) => item.value === row.status) ??
                STATUSES[0];
              const nextStatus =
                STATUSES[(STATUSES.indexOf(status) + 1) % STATUSES.length];
              return (
                <div
                  key={row.id}
                  role="group"
                  aria-label={`Task ${index + 1}`}
                  className="grid items-end gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.8fr)_13rem_5.5rem_5.5rem_4.75rem] 2xl:rounded-none 2xl:border-x-0 2xl:border-t-0 2xl:px-0 2xl:pt-0"
                >
                  <button
                    type="button"
                    onClick={() => change(row.id, { status: nextStatus.value })}
                    title={`${status.label}. Click for ${nextStatus.label}.`}
                    aria-label={`Status: ${status.label}. Change to ${nextStatus.label}`}
                    className={`h-9 rounded-full px-4 text-sm font-semibold ${status.tone}`}
                  >
                    {status.letter}
                  </button>
                  <Field label="Workspace">
                    <select
                      required
                      className={fieldClass}
                      value={space}
                      onChange={(event) =>
                        chooseSpace(row.id, event.target.value)
                      }
                    >
                      <option value="">Choose</option>
                      {spaces.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.key} — {item.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Epic">
                    <select
                      className={fieldClass}
                      disabled={!data}
                      value={row.epic}
                      onChange={(event) =>
                        change(row.id, { epic: event.target.value, space })
                      }
                    >
                      <option value="">
                        {space && !data ? "Loading…" : "None"}
                      </option>
                      {data?.issues
                        .filter((issue) => isEpic(issue.type))
                        .map((issue) => (
                          <option key={issue.key} value={issue.key}>
                            {issue.key} — {issue.summary}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label="Task type">
                    <select
                      required
                      className={fieldClass}
                      disabled={!data}
                      value={typeOf(row, data)}
                      onChange={(event) =>
                        change(row.id, { typeId: event.target.value, space })
                      }
                    >
                      {taskTypes(data).map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Title">
                    <input
                      required
                      pattern=".*\S.*"
                      title="Enter a title"
                      maxLength={255}
                      className={fieldClass}
                      value={row.title}
                      onChange={(event) =>
                        change(row.id, { title: event.target.value, space })
                      }
                    />
                  </Field>
                  <DateRangePicker
                    label="Start - due date"
                    className="mb-0"
                    usePortal
                    value={{ startDate: row.start, endDate: row.due }}
                    onChange={(range) =>
                      change(row.id, {
                        start: range.startDate,
                        due: range.endDate,
                      })
                    }
                  />
                  <Field label="Estimate">
                    <input
                      pattern={DURATION}
                      title="For example 1h, 30m or 1h 30m"
                      placeholder="1h 30m"
                      className={fieldClass}
                      value={row.estimate}
                      onChange={(event) =>
                        change(row.id, { estimate: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Time spent">
                    <input
                      pattern={DURATION}
                      title="For example 1h, 30m or 1h 30m"
                      placeholder="1h"
                      className={fieldClass}
                      value={row.spent}
                      onChange={(event) =>
                        change(row.id, { spent: event.target.value })
                      }
                    />
                  </Field>
                  <div className="flex justify-end gap-1">
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRows(rows.filter((item) => item.id !== row.id))
                        }
                        aria-label={`Remove task ${index + 1}`}
                        className="rounded-lg bg-rose-600 p-2.5 text-white hover:bg-rose-700"
                      >
                        <X size={16} />
                      </button>
                    )}
                    {index === rows.length - 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRows([
                            ...rows,
                            {
                              ...blankRow(space),
                              epic: row.epic,
                              typeId: row.typeId,
                            },
                          ])
                        }
                        aria-label="Add another task"
                        className="rounded-lg bg-primary-600 p-2.5 text-white hover:bg-primary-700"
                      >
                        <Plus size={16} />
                      </button>
                    )}
                  </div>
                  <div className="col-span-full">
                    <Field label="Description (optional)">
                      <textarea
                        rows={2}
                        maxLength={20000}
                        className={`${fieldClass} resize-y`}
                        value={row.description}
                        onChange={(event) =>
                          change(row.id, { description: event.target.value })
                        }
                      />
                    </Field>
                  </div>
                </div>
              );
            })}
          </fieldset>
          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Working…" : "Submit"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
