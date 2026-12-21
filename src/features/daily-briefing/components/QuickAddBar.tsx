import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Flame,
  FolderPlus,
  ListChecks,
  Loader2,
  Repeat,
  Sparkles,
  Target,
  UserCog,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { getAccounts } from "../../accounts/api/queries";
import { openDatePicker } from "../../../components/OutlinedField";
import {
  dateKey,
  itemAccountFields,
  parseQuickAdd,
  saveQuickAdd,
  type AccountField,
  type QuickAddResult,
  type QuickAddType,
} from "../api/ai";

const staticExamples = [
  "Call the bank tomorrow",
  "Set food budget to 5000",
  "Pay rent 15000 monthly",
  "Create folder Invoices",
];

type AccountOption = { name: string; type: string; isActive: boolean };

// Examples use the user's own account names so the suggestions work as typed.
const buildExamples = (accounts: AccountOption[]) => {
  const first = (type: string) =>
    accounts.find((account) => account.isActive && account.type === type)?.name;
  const cash = first("CASH");
  const bank = first("BANK");
  return [
    cash && `Lunch 250 from ${cash}`,
    bank && cash && `Transfer 500 from ${bank} to ${cash}`,
    ...staticExamples,
  ].filter((example): example is string => Boolean(example));
};

const kinds: Record<
  QuickAddType,
  { label: string; icon: LucideIcon; badge: string }
> = {
  expense: {
    label: "Expense",
    icon: ArrowDownRight,
    badge: "bg-rose-50 text-rose-700 ring-rose-200",
  },
  income: {
    label: "Income",
    icon: ArrowUpRight,
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  task: {
    label: "Task",
    icon: ListChecks,
    badge: "bg-primary-50 text-primary-700 ring-primary-200",
  },
  budget: {
    label: "Budget",
    icon: Target,
    badge: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  recurring: {
    label: "Recurring",
    icon: Repeat,
    badge: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  transfer: {
    label: "Transfer",
    icon: ArrowLeftRight,
    badge: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  },
  folder: {
    label: "Folder",
    icon: FolderPlus,
    badge: "bg-slate-100 text-slate-700 ring-slate-200",
  },
  portfolio: {
    label: "Portfolio",
    icon: UserCog,
    badge: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  },
  habit: {
    label: "Habit",
    icon: Flame,
    badge: "bg-amber-50 text-amber-700 ring-amber-200",
  },
};

const accountPlaceholder: Record<AccountField, string> = {
  account_id: "Choose account…",
  from_account_id: "From account…",
  to_account_id: "To account…",
};

const sameAccount = (choice: Partial<Record<AccountField, string>> = {}) =>
  Boolean(choice.from_account_id) &&
  choice.from_account_id === choice.to_account_id;

const money = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const selectClass =
  "h-10 w-full rounded-lg border bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-primary-600 focus:shadow-[0_0_0_3px_rgb(41_92_171_/_0.12)] sm:h-9 sm:w-44";

export function QuickAddBar({ onSaved }: { onSaved: () => void }) {
  const [text, setText] = useState("");
  const [proposal, setProposal] = useState<QuickAddResult | null>(null);
  const [accountChoices, setAccountChoices] = useState<
    Partial<Record<AccountField, string>>[]
  >([]);
  const [accountOptions, setAccountOptions] = useState<AccountOption[]>([]);
  const [dates, setDates] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getAccounts()
      .then((list) =>
        setAccountOptions(
          (Array.isArray(list) ? list : []).map((account) => ({
            name: account.name ?? "",
            type: String(account.type).toUpperCase(),
            isActive:
              account.is_active === true ||
              account.is_active === 1 ||
              account.is_active === "1",
          })),
        ),
      )
      .catch(() => undefined);
  }, []);

  const examples = useMemo(
    () => buildExamples(accountOptions),
    [accountOptions],
  );

  const parse = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim().length < 2) return;
    setReading(true);
    try {
      const result = await parseQuickAdd(text.trim());
      setProposal(result);
      setAccountChoices(
        result.items.map((item) =>
          Object.fromEntries(
            itemAccountFields(item).map((field) => [
              field,
              String(item.payload[field] ?? ""),
            ]),
          ),
        ),
      );
      setDates(
        result.items.map((item) =>
          String(item.payload[dateKey(item) ?? ""] ?? ""),
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to read that. Please try again.",
      );
    } finally {
      setReading(false);
    }
  };

  const items = proposal?.items ?? [];
  const sharedCount = items.filter((item) => "account_id" in item.payload).length;
  const missingAccount = items.some((item, index) =>
    itemAccountFields(item).some((field) => !accountChoices[index]?.[field]),
  );
  const sameTransferAccount = items.some(
    (item, index) =>
      item.type === "transfer" && sameAccount(accountChoices[index]),
  );
  const missingRequiredDate = items.some(
    (item, index) => item.type === "recurring" && !dates[index],
  );
  const total = (type: QuickAddType) =>
    items
      .filter((item) => item.type === type)
      .reduce((sum, item) => sum + Number(item.amount ?? 0), 0);

  const setAccount = (index: number, field: AccountField, value: string) =>
    setAccountChoices(
      accountChoices.map((choice, i) =>
        i === index ? { ...choice, [field]: value } : choice,
      ),
    );
  const setDate = (index: number, value: string) =>
    setDates(dates.map((d, i) => (i === index ? value : d)));
  const setAllAccounts = (value: string) =>
    setAccountChoices(
      accountChoices.map((choice, i) =>
        "account_id" in items[i].payload
          ? { ...choice, account_id: value }
          : choice,
      ),
    );

  const confirm = async () => {
    if (!proposal) return;
    setSaving(true);
    let saved = 0;
    try {
      for (const [index, item] of proposal.items.entries()) {
        await saveQuickAdd(item, accountChoices[index], dates[index]);
        saved += 1;
      }
      toast.success(saved === 1 ? "Added." : `${saved} items added.`);
      setText("");
      setProposal(null);
      onSaved();
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "Unknown error.";
      toast.error(
        `Could not save "${proposal.items[saved].label}": ${reason}${
          saved ? ` (${saved} saved before it.)` : ""
        }`,
      );
      if (saved) {
        setProposal({ ...proposal, items: proposal.items.slice(saved) });
        setAccountChoices(accountChoices.slice(saved));
        setDates(dates.slice(saved));
        onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600 ring-1 ring-primary-100">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            Quick add
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Type expenses, income, tasks, habits, transfers, schedules, budgets
            or folders in plain English — review before saving.
          </p>
        </div>
      </div>

      <form onSubmit={parse} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <input
            value={text}
            maxLength={500}
            disabled={reading || saving}
            onChange={(event) => {
              setText(event.target.value);
              setProposal(null);
            }}
            placeholder={
              examples[0]
                ? `e.g. ${examples[0]}, Home to office 120`
                : "e.g. Lunch 100, Home to office 120"
            }
            aria-label="Quick add"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-9 pl-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-600 focus:shadow-[0_0_0_3px_rgb(41_92_171_/_0.12)]"
          />
          {text && !reading && !saving && (
            <button
              type="button"
              onClick={() => {
                setText("");
                setProposal(null);
              }}
              aria-label="Clear quick add text"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={reading || saving || text.trim().length < 2}
          className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-700 disabled:opacity-60 sm:w-auto"
        >
          {reading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Reading…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" /> Parse
            </>
          )}
        </button>
      </form>

      {!proposal && !reading && (
        <div className="-mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 text-xs font-semibold text-slate-400">
            Try:
          </span>
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setText(example)}
              className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-primary-200 hover:bg-primary-50 hover:text-primary-700"
            >
              {example}
            </button>
          ))}
        </div>
      )}

      {proposal && (
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
            <p className="text-sm font-semibold text-slate-900">
              Review {items.length} {items.length === 1 ? "item" : "items"}
            </p>
            <p className="text-xs text-slate-500">
              Nothing is saved until you confirm.
            </p>
          </div>

          <ul className="divide-y divide-slate-100">
            {items.map((item, index) => {
              const kind = kinds[item.type];
              const Icon = kind.icon;
              const isDateMissing =
                item.type === "recurring" && !dates[index];
              return (
                <li
                  key={index}
                  className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:gap-4"
                >
                  <div className="flex min-w-0 flex-1 items-start justify-between gap-3 sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${kind.badge}`}
                      >
                        <Icon className="h-3 w-3" /> {kind.label}
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="break-words text-xs text-slate-500">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    {item.amount && (
                      <p
                        className={`shrink-0 text-sm font-bold tabular-nums ${
                          item.type === "income"
                            ? "text-emerald-600"
                            : item.type === "expense"
                              ? "text-rose-600"
                              : "text-slate-900"
                        }`}
                      >
                        {item.type === "income"
                          ? "+"
                          : item.type === "expense"
                            ? "−"
                            : ""}
                        {money(Number(item.amount))}
                      </p>
                    )}
                  </div>

                  {(dateKey(item) || itemAccountFields(item).length > 0) && (
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:shrink-0">
                      {dateKey(item) && (
                        <input
                          type="date"
                          value={dates[index] ?? ""}
                          onClick={openDatePicker}
                          onChange={(event) =>
                            setDate(index, event.target.value)
                          }
                          aria-label={`${
                            item.type === "task" ? "Due date" : "Date"
                          } for ${item.title}`}
                          className={`h-10 w-full rounded-lg border bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-primary-600 sm:h-9 sm:w-40 ${
                            isDateMissing
                              ? "border-rose-300 bg-rose-50/40"
                              : "border-slate-300"
                          }`}
                        />
                      )}
                      {itemAccountFields(item).map((field) => (
                        <select
                          key={field}
                          value={accountChoices[index]?.[field] ?? ""}
                          onChange={(event) =>
                            setAccount(index, field, event.target.value)
                          }
                          aria-label={`${accountPlaceholder[field].replace(
                            "…",
                            "",
                          )} for ${item.title}`}
                          className={`${selectClass} ${
                            accountChoices[index]?.[field]
                              ? "border-slate-300"
                              : "border-rose-300 bg-rose-50/40"
                          }`}
                        >
                          <option value="">{accountPlaceholder[field]}</option>
                          {proposal!.accounts.map((account) => (
                            <option key={account.id} value={account.id}>
                              {account.name}
                            </option>
                          ))}
                        </select>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {total("expense") > 0 && (
                  <p>
                    Total expense:{" "}
                    <span className="font-bold text-rose-600 tabular-nums">
                      {money(total("expense"))}
                    </span>
                  </p>
                )}
                {total("income") > 0 && (
                  <p>
                    Total income:{" "}
                    <span className="font-bold text-emerald-600 tabular-nums">
                      {money(total("income"))}
                    </span>
                  </p>
                )}
              </div>
              {sharedCount > 1 && (
                <label className="flex flex-wrap items-center gap-2">
                  <span>Same account for all:</span>
                  <select
                    value=""
                    onChange={(event) =>
                      event.target.value && setAllAccounts(event.target.value)
                    }
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700"
                  >
                    <option value="">Choose…</option>
                    {proposal.accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {missingAccount && (
                <p className="font-medium text-rose-600">
                  Choose an account for every highlighted row.
                </p>
              )}
              {sameTransferAccount && (
                <p className="font-medium text-rose-600">
                  A transfer needs two different accounts.
                </p>
              )}
              {missingRequiredDate && (
                <p className="font-medium text-rose-600">
                  Choose a start date for every recurring expense.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <button
                type="button"
                onClick={() => setProposal(null)}
                disabled={saving}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirm()}
                disabled={
                  saving ||
                  missingAccount ||
                  sameTransferAccount ||
                  missingRequiredDate
                }
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white shadow-xs hover:bg-primary-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving
                  ? "Saving…"
                  : items.length === 1
                    ? "Save item"
                    : `Save ${items.length} items`}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
