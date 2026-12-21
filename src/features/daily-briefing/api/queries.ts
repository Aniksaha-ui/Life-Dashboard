import { getCookie } from "../../../utils/cookie";
import { useAuthStore } from "../../../stores/authStore";
import {
  endUnauthenticatedSession,
  isUnauthenticatedResponse,
} from "../../../utils/session";
import type { DailyBriefing } from "../types";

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

export const getDailyBriefing = async (): Promise<DailyBriefing> => {
  const token = getToken();
  if (!baseUrl() || !token)
    throw new Error("Your session is missing. Please sign in again.");

  const response = await fetch(`${baseUrl()}/daily-briefing`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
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
        "Unable to load your daily briefing.",
    );
  }

  return payload?.data as DailyBriefing;
};
