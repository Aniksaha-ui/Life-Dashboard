import { getCookie } from "../../../utils/cookie";
import { useAuthStore } from "../../../stores/authStore";
import { endUnauthenticatedSession, isUnauthenticatedResponse } from "../../../utils/session";
import type { Achievement, AchievementCounts, AchievementFilters, AchievementInput, Collection, GeneratedAchievement, JiraDraft, JiraSettings } from "../types";

const STORAGE_KEY = "travel-agency-admin-auth-session";
const baseUrl = () => (import.meta.env.VITE_BASE_URL as string | undefined)?.replace(/\/+$/, "") ?? "";

const getToken = () => {
  const token = getCookie("session_id") || useAuthStore.getState().token;
  if (token) return token;
  try { return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null")?.token || null; } catch { return null; }
};

const errorMessage = (payload: any, fallback: string) => {
  const validation = payload?.errors && typeof payload.errors === "object" ? Object.values(payload.errors).flat().filter(Boolean).join(" ") : "";
  return validation || payload?.msg || payload?.message || (typeof payload?.error === "string" ? payload.error : "") || fallback;
};

const send = async (path: string, init?: RequestInit) => {
  const token = getToken();
  if (!baseUrl() || !token) throw new Error("Your session is missing. Please sign in again.");
  return fetch(`${baseUrl()}${path}`, { ...init, headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init?.headers } });
};

export const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await send(path, init);
  const payload = await response.json().catch(() => null);
  if (isUnauthenticatedResponse(response, payload)) { endUnauthenticatedSession(); throw new Error("Your session has expired. Please sign in again."); }
  if (!response.ok || payload?.isExecute === false || payload?.isExecute === "failed") throw new Error(errorMessage(payload, "Unable to complete the achievement request."));
  return (payload?.data ?? payload) as T;
};

const collection = <T>(response: T[] | { data?: T[]; current_page?: number; last_page?: number; total?: number; from?: number; to?: number }): Collection<T> => {
  if (Array.isArray(response)) return { rows: response, pagination: { currentPage: 1, lastPage: 1, total: response.length, from: response.length ? 1 : 0, to: response.length } };
  const rows = response.data ?? [];
  return { rows, pagination: { currentPage: response.current_page ?? 1, lastPage: response.last_page ?? 1, total: response.total ?? rows.length, from: response.from ?? 0, to: response.to ?? rows.length } };
};

export const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

/** Shared by the list, stats and CSV export so the three always agree on the filter. */
const filterParams = ({ type, year, startDate, endDate }: Omit<AchievementFilters, "page">) => {
  const params = new URLSearchParams();
  if (type !== "all") params.set("type", type);
  if (year !== "all") params.set("year", year);
  if (startDate) params.set("start_date", startDate);
  if (endDate) params.set("end_date", endDate);
  return params;
};

export const getAchievements = async ({ page, ...filters }: AchievementFilters) => {
  const params = filterParams(filters);
  params.set("page", String(page));
  params.set("per_page", "10");
  return collection(await request<Achievement[]>(`/achievements?${params}`));
};

export const getAchievementCounts = async (filters: Omit<AchievementFilters, "page">) => {
  const params = filterParams({ ...filters, type: "all" }); // counts must cover every type so the tabs stay accurate
  const counts = await request<Partial<AchievementCounts>>(`/achievements/stats?${params}`);
  return { workplace: Number(counts.workplace) || 0, personal: Number(counts.personal) || 0, other: Number(counts.other) || 0, total: Number(counts.total) || 0 };
};

export const createAchievement = (values: AchievementInput) => request("/achievements", json("POST", values));
export const updateAchievement = (id: Achievement["id"], values: AchievementInput) => request(`/achievements/${id}`, json("PUT", values));
export const deleteAchievement = (id: Achievement["id"]) => request(`/achievements/${id}`, json("DELETE"));
export const bulkCreateAchievements = (achievements: unknown[]) => request("/achievements/bulk", json("POST", { achievements }));

export async function exportAchievementsCsv(filters: Omit<AchievementFilters, "page">): Promise<Blob> {
  const query = filterParams(filters).toString();
  const response = await send(`/achievements/export${query ? `?${query}` : ""}`, { headers: { Accept: "text/csv, application/json" } });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    if (isUnauthenticatedResponse(response, payload)) { endUnauthenticatedSession(); throw new Error("Your session has expired. Please sign in again."); }
    throw new Error(errorMessage(payload, "Unable to export achievements."));
  }
  return response.blob();
}

export const getGeneratedAchievements = async (page: number) => collection(await request<GeneratedAchievement[]>(`/jira-achievements/generated?page=${page}`));
export const updateGeneratedAchievement = (id: GeneratedAchievement["id"], values: Partial<GeneratedAchievement>) => request(`/jira-achievements/generated/${id}`, json("PUT", values));
export const deleteGeneratedAchievement = (id: GeneratedAchievement["id"]) => request(`/jira-achievements/generated/${id}`, json("DELETE"));

export const getJiraSettings = () => request<JiraSettings[]>("/jira-achievements");
export const saveJiraSettings = (values: Record<string, string | number | undefined>) => request<{ id: number }>("/jira-achievements", json("PUT", values));
export const verifyJira = (connection_id: number) => request<{ display_name: string; visible_project_count: number; projects?: { key?: string }[] }>("/jira-achievements/verify", json("POST", { connection_id }));
export const previewJira = (connection_id: number, range: { start_date: string; end_date: string }) => request<{ achievements?: JiraDraft[] }>("/jira-achievements/preview", json("POST", { ...range, connection_id }));
export const syncJira = (connection_id: number, range: { start_date: string; end_date: string }) => request<{ achievements?: JiraDraft[]; issues_synced?: number }>("/jira-achievements/sync-generate", json("POST", { ...range, connection_id }));
