import { CheckCircle2, CloudDownload, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  bulkCreateAchievements,
  getJiraSettings,
  previewJira,
  saveJiraSettings,
  syncJira,
  verifyJira,
} from "../api/queries";
import { SelectDropdown } from "../../../components/SelectDropdown";
import type { JiraDraft, JiraSettings } from "../types";
import {
  errorText,
  Field,
  fieldClass,
  outlineButton,
  primaryButton,
  todayLocal,
} from "./ui";

const monthStart = () => `${todayLocal().slice(0, 8)}01`;

export function JiraAchievementImport({
  onImported,
}: {
  onImported: () => Promise<void> | void;
}) {
  const [form, setForm] = useState({
    base_url: "",
    email: "",
    api_token: "",
    jql: "",
  });
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(todayLocal);
  const [drafts, setDrafts] = useState<JiraDraft[]>([]);
  const [projects, setProjects] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [connections, setConnections] = useState<JiraSettings[]>([]);
  const [selectedId, setSelectedId] = useState(""); // "" means a new connection

  const selectConnection = (id: string, list = connections) => {
    const item = list.find((connection) => String(connection.id) === id);
    setSelectedId(item ? id : "");
    setForm({
      base_url: item?.base_url ?? "",
      email: item?.email ?? "",
      api_token: "",
      jql: item?.jql ?? "",
    });
    setProjects(null);
  };

  useEffect(() => {
    // No saved connection is normal on first use, so a failed lookup just leaves the form empty.
    getJiraSettings()
      .then((list) => {
        const rows = Array.isArray(list) ? list : [];
        setConnections(rows);
        if (rows[0]) selectConnection(String(rows[0].id), rows);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (task: () => Promise<void>, fallback: string) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      toast.error(errorText(error, fallback));
    } finally {
      setBusy(false);
    }
  };
  const range = { start_date: startDate, end_date: endDate };
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  // Every Jira action saves the form first so edited URL, email or token are never ignored; a blank token keeps the stored one.
  const persist = async () => {
    const { id } = await saveJiraSettings({
      ...form,
      id: selectedId ? Number(selectedId) : undefined,
    });
    setForm((current) => ({ ...current, api_token: "" }));
    setSelectedId(String(id));
    setConnections(await getJiraSettings());
    return id;
  };
  const save = () =>
    run(async () => {
      await persist();
      toast.success("Jira connection saved. Your API token is encrypted.");
    }, "Unable to save Jira connection.");
  const verify = () =>
    run(async () => {
      const data = await verifyJira(await persist());
      setProjects(
        data.projects
          ?.map((project) => project.key)
          .filter((key): key is string => Boolean(key)) ?? [],
      );
      toast.success(
        `Connected as ${data.display_name}. ${data.visible_project_count} Jira projects are visible.`,
      );
    }, "Unable to verify Jira connection.");
  const fetchPreview = () =>
    run(async () => {
      const data = await previewJira(await persist(), range);
      setDrafts(data?.achievements ?? []);
      toast.success(
        `${data?.achievements?.length ?? 0} AI achievement drafts generated.`,
      );
    }, "Unable to fetch Jira issues.");
  const syncGenerate = () =>
    run(async () => {
      const data = await syncJira(await persist(), range);
      setDrafts(data?.achievements ?? []);
      toast.success(
        `${data?.issues_synced ?? 0} Jira issues synchronized and ${data?.achievements?.length ?? 0} drafts created.`,
      );
    }, "Unable to synchronize Jira work.");
  const importDrafts = () =>
    run(async () => {
      await bulkCreateAchievements(drafts);
      toast.success(`${drafts.length} Jira achievements added.`);
      setDrafts([]);
      await onImported();
    }, "Unable to add Jira achievements.");

  const noRange = !startDate || !endDate || startDate > endDate;

  return (
    <section className="rounded-2xl border border-sky-200 bg-sky-50/60 p-5 sm:p-6">
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-700">
          <Link2 size={19} />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[.15em] text-sky-700">
            Jira + OpenAI import
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            Turn Jira work into achievement drafts
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Fetch only completed Jira issues assigned to your connected
            Atlassian account in the selected date range. Related completed work
            is combined into one OpenAI-written achievement draft.
          </p>
        </div>
      </div>
      <SelectDropdown
        label="Jira connection"
        value={selectedId || "new"}
        options={[
          ...connections.map((connection) => ({
            value: String(connection.id),
            label: connection.email,
            description: connection.base_url,
          })),
          {
            value: "new",
            label: "+ New connection",
            description: "Add another Jira site or account",
          },
        ]}
        onChange={(value) => selectConnection(value === "new" ? "" : value)}
        disabled={busy}
        className="mt-5 w-full sm:max-w-md"
      />
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Field label="Jira site URL">
          <input
            className={fieldClass}
            value={form.base_url}
            placeholder="https://company.atlassian.net"
            onChange={(event) => set("base_url")(event.target.value)}
          />
        </Field>
        <Field label="Atlassian email">
          <input
            type="email"
            className={fieldClass}
            value={form.email}
            placeholder="you@company.com"
            onChange={(event) => set("email")(event.target.value)}
          />
        </Field>
        <Field label="API token">
          <input
            type="password"
            autoComplete="new-password"
            className={fieldClass}
            value={form.api_token}
            placeholder={
              selectedId
                ? "Leave blank to keep the saved token"
                : "Paste API token"
            }
            onChange={(event) => set("api_token")(event.target.value)}
          />
        </Field>
        <Field label="Optional JQL filter">
          <input
            className={fieldClass}
            value={form.jql}
            placeholder="project in (APP, WEB)"
            onChange={(event) => set("jql")(event.target.value)}
          />
        </Field>
      </div>
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end">
        <Field label="Start date">
          <input
            type="date"
            max={endDate || undefined}
            className={fieldClass}
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </Field>
        <Field label="End date">
          <input
            type="date"
            min={startDate || undefined}
            className={fieldClass}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </Field>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className={outlineButton}
        >
          Save connection
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void verify()}
          className={outlineButton}
        >
          Verify Jira
        </button>
        <button
          type="button"
          disabled={busy || noRange}
          onClick={() => void fetchPreview()}
          className={primaryButton}
        >
          <CloudDownload size={17} />
          {busy ? "Working…" : "Fetch & analyse"}
        </button>
        <button
          type="button"
          disabled={busy || noRange}
          onClick={() => void syncGenerate()}
          className={primaryButton}
        >
          Sync & save drafts
        </button>
      </div>
      {projects && (
        <p className="mt-3 text-xs text-sky-700">
          Visible projects: {projects.join(", ") || "None"}
        </p>
      )}
      {drafts.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p className="font-semibold text-slate-900">
              AI-generated achievement preview
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void importDrafts()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <CheckCircle2 size={16} />
              Add to achievements
            </button>
          </div>
          {drafts.map((item) => (
            <div key={item.source_key} className="mt-3">
              <p className="font-medium text-slate-900">{item.title}</p>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                {item.description}
              </p>
              <p className="mt-2 text-xs text-sky-700">
                Source: {item.source_key}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
