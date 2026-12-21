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
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to generate the summary.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50/70 via-white to-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-primary-600 shadow-xs ring-1 ring-primary-100">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                Your day in a nutshell
              </h2>
              <span className="rounded-full bg-primary-100/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-700">
                AI Brief
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              A concise AI plan built from your tasks, bills, documents and
              budgets.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={loading}
          className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary-600" />
          ) : summary ? (
            <RefreshCcw className="h-4 w-4 text-slate-500" />
          ) : (
            <Sparkles className="h-4 w-4 text-primary-600" />
          )}
          {loading
            ? "Thinking…"
            : summary
              ? "Regenerate"
              : "Summarise my day"}
        </button>
      </div>

      {loading && !summary && (
        <div
          className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-white/80 p-4"
          aria-hidden
        >
          <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-slate-200" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
        </div>
      )}

      {summary && (
        <div
          className={`mt-4 rounded-xl border border-primary-100/80 bg-white/90 p-4 text-sm leading-6 text-slate-700 shadow-xs transition-opacity ${
            loading ? "opacity-50" : ""
          }`}
        >
          <p className="whitespace-pre-line">{summary}</p>
        </div>
      )}
    </section>
  );
}
