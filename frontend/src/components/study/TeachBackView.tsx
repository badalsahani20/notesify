import { useState } from "react";
import { Loader2, RotateCcw, ArrowRight } from "lucide-react";
import type { TeachBackEvaluation } from "@/hooks/study/useStudy";

interface TeachBackViewProps {
  evaluation: TeachBackEvaluation | null;
  isEvaluating: boolean;
  onEvaluate: (explanation: string, conceptPrompt?: string) => Promise<TeachBackEvaluation | null>;
  onReset: () => void;
}

const DEFAULT_PROMPT = "Explain the core idea in 2-4 sentences without peeking.";

export default function TeachBackView({
  evaluation,
  isEvaluating,
  onEvaluate,
  onReset,
}: TeachBackViewProps) {
  const [explanation, setExplanation] = useState("");
  const [conceptPrompt, setConceptPrompt] = useState(DEFAULT_PROMPT);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!explanation.trim() || isEvaluating) return;
    await onEvaluate(explanation, conceptPrompt === DEFAULT_PROMPT ? "" : conceptPrompt);
  };

  const handleRetry = () => {
    onReset();
  };

  const handleNextConcept = () => {
    if (evaluation?.nextConcept) {
      setConceptPrompt(evaluation.nextConcept);
    }
    setExplanation("");
    onReset();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-0.5">
        <p className="text-[13px] leading-relaxed text-[var(--muted-text)]">
          {conceptPrompt}
        </p>

        {/* Your Explanation Box */}
        <div className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-3.5">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--muted-text)]">
            Your explanation
          </div>
          <textarea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Write what you remember in plain words..."
            rows={4}
            disabled={isEvaluating}
            className="w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-[var(--text-strong)] placeholder:text-[var(--muted-text)]/60 focus:outline-none"
          />
        </div>

        {/* Iris Feedback Card */}
        {evaluation && (
          <div className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-violet-500/20">
                <span className="h-2 w-2 rounded-full bg-violet-500 dark:bg-violet-400" />
              </span>
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-strong)] leading-tight">
                  Iris Feedback
                </div>
                <div className="text-[11px] text-[var(--muted-text)]">
                  Feynman Evaluation
                </div>
              </div>
            </div>

            {evaluation.nailed.length > 0 && (
              <div className="border-l-2 border-emerald-500 pl-3 space-y-1">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  What you nailed
                </div>
                <ul className="space-y-1 text-[13px] leading-relaxed text-[var(--text-strong)]">
                  {evaluation.nailed.map((item, idx) => (
                    <li key={idx} className="flex gap-1.5">
                      <span className="text-[var(--muted-text)]">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {evaluation.gaps.length > 0 && (
              <div className="border-l-2 border-amber-500 pl-3 space-y-1">
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  Gap to fill
                </div>
                <ul className="space-y-1 text-[13px] leading-relaxed text-[var(--text-strong)]">
                  {evaluation.gaps.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Sticky Controls */}
      <div className="mt-4 pt-3 border-t border-[var(--divider)] shrink-0">
        {evaluation ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] px-4 text-xs font-semibold text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={handleNextConcept}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-[#f3f1ec] dark:text-zinc-950 dark:hover:bg-white px-4 text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Next concept</span>
              <ArrowRight size={13} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={explanation.trim().length < 15 || isEvaluating}
            onClick={() => void handleSubmit()}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-[#f3f1ec] dark:text-zinc-950 dark:hover:bg-white px-4 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isEvaluating ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Checking explanation...</span>
              </>
            ) : (
              <span>Check my explanation</span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
