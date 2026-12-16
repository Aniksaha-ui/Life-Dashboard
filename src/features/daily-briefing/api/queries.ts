import { request } from "../../tasks-habits/api/queries";
import type { DailyBriefing } from "../types";

export const getDailyBriefing = () => request<DailyBriefing>("/daily-briefing");
