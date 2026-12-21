import { getCookie } from "../../../utils/cookie";
import { useAuthStore } from "../../../stores/authStore";
import {
  endUnauthenticatedSession,
  isUnauthenticatedResponse,
} from "../../../utils/session";
import type {
  HabitApiItem,
  HabitFormValues,
  TaskApiItem,
  TaskFormValues,
} from "../types";

const STORAGE_KEY = "travel-agency-admin-auth-session";

const baseUrl = () =>
  (import.meta.env.VITE_BASE_URL as string | undefined)?.replace(/\/+$/, "") ||
  "";

const getToken = () => {
  const token = getCookie("session_id") || useAuthStore.getState().token;
  if (token) return token;

  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null")?.token;
  } catch {
    return null;
  }
};

export const request = async <T>(
  path: string,
  init?: RequestInit,
): Promise<T> => {
  const token = getToken();
  if (!baseUrl() || !token)
    throw new Error("Your session is missing. Please sign in again.");

  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null);

  if (isUnauthenticatedResponse(response, payload)) {
    endUnauthenticatedSession();
    throw new Error("Your session has expired. Please sign in again.");
  }

  if (
    !response.ok ||
    payload?.isExecute === false ||
    payload?.isExecute === "failed"
  ) {
    throw new Error(
      (Object.values(payload?.errors ?? {}).flat()[0] as string | undefined) ||
        payload?.msg ||
        payload?.message ||
        "Unable to complete the request.",
    );
  }

  return (payload?.data ?? payload) as T;
};

export const getTasks = () => request<TaskApiItem[]>("/tasks");

export const createTask = (values: Partial<TaskFormValues>) =>
  request("/tasks", { method: "POST", body: JSON.stringify(values) });

export const updateTask = (
  id: string | number,
  values: Partial<TaskFormValues>,
) => request(`/tasks/${id}`, { method: "PUT", body: JSON.stringify(values) });

export const toggleTask = (id: string | number) =>
  request(`/tasks/${id}/toggle`, { method: "POST" });

export const deleteTask = (id: string | number) =>
  request(`/tasks/${id}`, { method: "DELETE" });

export const getHabits = () => request<HabitApiItem[]>("/habits");

export const createHabit = (values: HabitFormValues) =>
  request("/habits", { method: "POST", body: JSON.stringify(values) });

export const updateHabit = (
  id: string | number,
  values: Partial<HabitFormValues>,
) => request(`/habits/${id}`, { method: "PUT", body: JSON.stringify(values) });

export const deleteHabit = (id: string | number) =>
  request(`/habits/${id}`, { method: "DELETE" });

export const logHabitToday = (id: string | number, completed: boolean) =>
  request(`/habits/${id}/log?completed=${completed ? "1" : "0"}`, {
    method: "POST",
  });
