import { request } from "../../tasks-habits/api/queries";

export type QuickAddType =
  | "task" | "habit" | "expense" | "income" | "budget"
  | "recurring" | "transfer" | "folder" | "portfolio";

export interface QuickAddItem {
  type: QuickAddType;
  label: string;
  title: string;
  detail: string;
  amount: string | null;
  endpoint: string;
  method: "POST" | "PUT";
  payload: Record<string, unknown>;
}

export interface QuickAddResult {
  items: QuickAddItem[];
  accounts: { id: number; name: string }[];
}

export const getAiSummary = () =>
  request<{ summary: string }>("/life-assistant/summary", { method: "POST" });

export const parseQuickAdd = (text: string) =>
  request<QuickAddResult>("/life-assistant/quick-add", {
    method: "POST",
    body: JSON.stringify({ text }),
  });

export const accountFields = ["account_id", "from_account_id", "to_account_id"] as const;
export type AccountField = (typeof accountFields)[number];

/** Account fields this item still needs the user to choose. */
export const itemAccountFields = (item: QuickAddItem) => accountFields.filter((field) => field in item.payload);

/** The payload key holding this item's editable date, if it has one. */
export const dateKey = (item: QuickAddItem) =>
  ["transaction_date", "start_date", "transfer_date"].find((key) => key in item.payload) ?? (item.type === "task" ? "due_date" : null);

// The backend only ever returns whitelisted endpoints, so items are saved through the normal API.
export const saveQuickAdd = (item: QuickAddItem, accounts: Partial<Record<AccountField, string>>, date: string) => {
  const body: Record<string, unknown> = { ...item.payload };
  for (const field of itemAccountFields(item)) body[field] = Number(accounts[field]);
  const key = dateKey(item);
  if (key) body[key] = date || null;
  return request(item.endpoint, { method: item.method, body: JSON.stringify(body) });
};
