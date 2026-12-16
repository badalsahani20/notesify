import { Loader2, RefreshCw, AlertTriangle, CheckCircle2, BookMarked } from "lucide-react";
import type { CheatSheetData } from "@/hooks/study/useStudy";

interface CheatSheetViewProps {
  cheatSheet: CheatSheetData | null;
  isGenerating: boolean;
  onGenerate: () => void;
}

export default function CheatSheetView({
  cheatSheet,
  isGenerating,
  onGenerate,
}: CheatSheetViewProps) {
  if (isGenerating) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-12 text-center">
        <Loader2 size={24} className="animate-spin text-violet-400" />
        <p className="text-sm font-semibold text-[var(--text-strong)]">
          Building cheat sheet...
        </p>
        <p className="text-xs text-[var(--muted-text)] max-w-[240px]">
          Distilling key terms, takeaways, and edge cases from your note.
        </p>
      </div>
    );
  }

  if (!cheatSheet) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] text-violet-600 dark:text-violet-300">
          <BookMarked size={18} />
        </div>
        <div>
          <p className="text-sm font-semibold text-[var(--text-strong)]">
            No cheat sheet yet
          </p>
          <p className="mt-1 text-xs text-[var(--muted-text)] max-w-[250px]">
            Extract a one-page summary with core definitions, takeaways, and pitfalls.
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          className="mt-1 inline-flex h-9 items-center justify-center rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-[#f3f1ec] dark:text-zinc-950 dark:hover:bg-white px-4 text-xs font-semibold transition-colors cursor-pointer"
        >
          Generate Cheat Sheet
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-0.5">
        {cheatSheet.summary && (
          <div className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-3.5">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--muted-text)]">
              Summary
            </div>
            <p className="text-[13px] leading-relaxed text-[var(--text-strong)]">
              {cheatSheet.summary}
            </p>
          </div>
        )}

        {cheatSheet.keyTerms.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--muted-text)] px-0.5">
              Key terms
            </div>
            <div className="space-y-2">
              {cheatSheet.keyTerms.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-3"
                >
                  <div className="text-xs font-semibold text-[var(--text-strong)]">
                    {item.term}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted-text)]">
                    {item.definition}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {cheatSheet.takeaways.length > 0 && (
          <div className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 size={13} />
              <span>Core takeaways</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-strong)]">
              {cheatSheet.takeaways.map((t, idx) => (
                <li key={idx} className="flex gap-1.5">
                  <span className="text-[var(--muted-text)]">•</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {cheatSheet.pitfalls.length > 0 && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle size={13} />
              <span>Watch out for</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-strong)]">
              {cheatSheet.pitfalls.map((p, idx) => (
                <li key={idx} className="flex gap-1.5">
                  <span className="text-amber-600/70 dark:text-amber-400/70">•</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--divider)] shrink-0">
        <button
          type="button"
          onClick={onGenerate}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] px-4 text-xs font-medium text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
        >
          <RefreshCw size={12} />
          <span>Regenerate cheat sheet</span>
        </button>
      </div>
    </div>
  );
}
