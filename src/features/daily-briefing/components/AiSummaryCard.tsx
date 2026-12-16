import { Loader2, RefreshCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { getAiSummary } from "../api/ai";

export function AiSummaryCard() {
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      setSummary((await getAiSummary()).summary);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to generate the summary.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl border border-primary-100 bg-gradient-to-r from-primary-50/70 via-white to-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-primary-600 ring-1 ring-primary-100">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Your day in a nutshell</h2>
            <p className="text-sm text-slate-500">A short AI plan built from your tasks, bills, documents and budgets.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={loading}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : summary ? <RefreshCcw className="h-4 w-4" /> : <Sparkles className="h-4 w-4 text-primary-600" />}
          {loading ? "Thinking…" : summary ? "Regenerate" : "Summarise my day"}
        </button>
      </div>
      {loading && !summary && (
        <div className="mt-4 space-y-2" aria-hidden>
          <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-slate-200" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
        </div>
      )}
      {summary && (
        <p className={`mt-4 whitespace-pre-line rounded-lg bg-white/80 p-4 text-sm leading-6 text-slate-700 ring-1 ring-slate-100 ${loading ? "opacity-50" : ""}`}>
          {summary}
        </p>
      )}
    </section>
  );
}
