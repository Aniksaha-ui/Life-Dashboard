import { json, request } from "../../achievements/api/queries";

export interface JiraStatus { id: string; name: string }
export interface JiraIssueType { id: string; name: string; subtask: boolean; statuses: JiraStatus[] }
/** A Jira space; Jira's API still calls it a project. */
export interface JiraProject { key: string; name: string; type?: string | null }
export interface JiraIssue { key: string; summary: string; type: string | null; status: string | null; status_category: string | null; parent_key: string | null; parent_summary: string | null; assignee: string | null; updated: string | null }
export interface JiraTransition { id: string; name: string; to: string | null }
/** The same three categories exist on every Jira site, whatever its statuses are called. */
export type JiraStatusCategory = "new" | "indeterminate" | "done";
export interface NewJiraIssue { project: string; issue_type_id: string; summary: string; description: string; parent_key: string; status_id: string; assign_to_me: boolean; status_category?: JiraStatusCategory; start_date?: string | null; due_date?: string | null; estimate_minutes?: number | null; spent_minutes?: number | null }

const q = (params: Record<string, string | number>) => new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])).toString();

export const getJiraProjects = (connection_id: number) => request<JiraProject[]>(`/jira-work/projects?${q({ connection_id })}`);
export const getJiraIssueTypes = (connection_id: number, project: string) => request<JiraIssueType[]>(`/jira-work/projects/${encodeURIComponent(project)}/issue-types?${q({ connection_id })}`);
export const getJiraIssues = (connection_id: number, project: string) => request<JiraIssue[]>(`/jira-work/issues?${q({ connection_id, project })}`);
export const createJiraIssue = (connection_id: number, values: NewJiraIssue) => request<{ key: string; warning: string | null }>("/jira-work/issues", json("POST", { ...values, connection_id }));
export const getJiraTransitions = (connection_id: number, key: string) => request<JiraTransition[]>(`/jira-work/issues/${encodeURIComponent(key)}/transitions?${q({ connection_id })}`);
export const transitionJiraIssue = (connection_id: number, key: string, transition_id: string) => request(`/jira-work/issues/${encodeURIComponent(key)}/transitions`, json("POST", { connection_id, transition_id }));

export interface JiraLogDay { date: string; tasks: { summary: string; status: JiraStatusCategory; minutes: number | null }[] }
export interface JiraDraftTask { summary: string; description: string }
/** One epic with its tasks; an empty `epic` means the tasks stand alone. */
export interface JiraDraftGroup { epic: string; description: string; tasks: JiraDraftTask[] }
export interface JiraIssueDetails { summary: string; description: string; has_formatting: boolean; parent_key: string | null }

export const createJiraSpace = (connection_id: number, values: { name: string; key: string }) => request<JiraProject>("/jira-work/projects", json("POST", { ...values, connection_id }));
export const saveJiraWorkspaces = (connection_id: number, workspaces: { key: string; name: string }[]) => request<JiraProject[]>("/jira-work/workspaces", json("PUT", { connection_id, workspaces }));
export const readJiraLog = (text: string) => request<JiraLogDay[]>("/jira-work/read-log", json("POST", { text }));
export const draftJiraWork = (text: string) => request<JiraDraftGroup[]>("/jira-work/draft", json("POST", { text }));
export const getJiraIssue = (connection_id: number, key: string) => request<JiraIssueDetails>(`/jira-work/issues/${encodeURIComponent(key)}?${q({ connection_id })}`);
export const updateJiraIssue = (connection_id: number, key: string, values: { summary?: string; description?: string; parent_key?: string }) => request(`/jira-work/issues/${encodeURIComponent(key)}`, json("PUT", { ...values, connection_id }));
export const deleteJiraIssue = (connection_id: number, key: string) => request(`/jira-work/issues/${encodeURIComponent(key)}`, json("DELETE", { connection_id }));
