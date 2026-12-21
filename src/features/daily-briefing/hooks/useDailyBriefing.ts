import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { getDailyBriefing } from "../api/queries";
import type { DailyBriefing } from "../types";

export function useDailyBriefing() {
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(async (silent = false) => {
    if (silent) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      setBriefing(await getDailyBriefing());
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to load your daily briefing.",
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { briefing, isLoading, isRefreshing, refresh };
}
