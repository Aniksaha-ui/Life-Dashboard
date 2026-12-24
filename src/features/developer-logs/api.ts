import { request } from "../achievements/api/queries";

export interface DeveloperLog {
  id: number;
  logged_at: string;
  level: string;
  source: string;
  trace_id: string | null;
  message: string;
  details?: string | null;
}

export interface DeveloperLogPage {
  data: DeveloperLog[];
  current_page: number;
  last_page: number;
  total: number;
}

export const getDeveloperLogs = (filters: { level: string; search: string; page: number }) =>
  request<DeveloperLogPage>(`/developer-logs?${new URLSearchParams({ ...filters, page: String(filters.page) })}`);
export const getDeveloperLog = (id: number) => request<DeveloperLog>(`/developer-logs/${id}`);
