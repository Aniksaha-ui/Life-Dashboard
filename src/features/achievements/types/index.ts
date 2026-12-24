export type AchievementType = "workplace" | "personal" | "other";

export interface Achievement {
  id: number | string;
  type: AchievementType;
  title: string;
  description?: string | null;
  achieved_on: string;
  organization?: string | null;
  reference_url?: string | null;
}

export type AchievementInput = Omit<Achievement, "id">;

export interface AchievementCounts { workplace: number; personal: number; other: number; total: number }

export interface Pagination { from: number; to: number; total: number; currentPage: number; lastPage: number }

export interface Collection<T> { rows: T[]; pagination: Pagination }

export interface AchievementFilters { page: number; type: string; year: string; startDate: string; endDate: string }

export interface GeneratedAchievement {
  id: number | string;
  type: AchievementType;
  title: string;
  description: string;
  achievement_date: string;
  organization?: string | null;
  reference_url?: string | null;
  status: string;
  issues?: { issue_key: string }[];
}

export interface JiraSettings { id: number; base_url: string; email: string; jql?: string | null; workspaces?: { key: string; name: string }[] | null }

export interface JiraDraft { source_key: string; title: string; description: string }
