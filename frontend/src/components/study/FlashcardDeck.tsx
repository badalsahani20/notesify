import { useEffect, useState } from "react";
import { Check, Hand, Loader2, RefreshCw, RotateCcw, X } from "lucide-react";
import type { Flashcard } from "@/hooks/study/useStudy";

interface FlashcardDeckProps {
  cards: Flashcard[];
  isGenerating: boolean;
  onGenerate: () => void;
  onRegenerate: () => void;
  onMasteryChange?: (mastered: number, total: number) => void;
}

const FlashcardDeck = ({
  cards,
  isGenerating,
  onGenerate,
  onRegenerate,
  onMasteryChange,
}: FlashcardDeckProps) => {
  const [queue, setQueue] = useState<number[]>([]);
  const [cursor, setCursor] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [mastered, setMastered] = useState<Set<number>>(new Set());

  // Reset queue whenever a new deck is loaded
  useEffect(() => {
    setQueue(cards.map((_, i) => i));
    setCursor(0);
    setIsFlipped(false);
    setMastered(new Set());
  }, [cards]);

  useEffect(() => {
    onMasteryChange?.(mastered.size, cards.length);
  }, [mastered.size, cards.length, onMasteryChange]);

  const cardIdx = queue[cursor];
  const card = cardIdx !== undefined ? cards[cardIdx] : undefined;
  const isComplete = cards.length > 0 && mastered.size >= cards.length;
  const progressPct = cards.length > 0 ? (mastered.size / cards.length) * 100 : 0;

  const handleGotIt = () => {
    if (cardIdx === undefined) return;
    const nextMastered = new Set(mastered);
    nextMastered.add(cardIdx);
    setMastered(nextMastered);
    setIsFlipped(false);
    if (cursor + 1 < queue.length) {
      setCursor((c) => c + 1);
    }
  };

  const handleMissed = () => {
    if (cardIdx === undefined) return;
    setIsFlipped(false);
    // Re-queue missed card to the end of the session
    setQueue((prev) => [...prev, cardIdx]);
    setCursor((c) => c + 1);
  };

  const handleRestart = () => {
    setQueue(cards.map((_, i) => i));
    setCursor(0);
    setIsFlipped(false);
    setMastered(new Set());
  };

  // Keyboard shortcuts: Space/Enter to flip, 1 = Missed, 2 = Got it
  useEffect(() => {
    if (cards.length === 0 || isComplete) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setIsFlipped((v) => !v);
      } else if (e.key === "1") {
        e.preventDefault();
        handleMissed();
      } else if (e.key === "2") {
        e.preventDefault();
        handleGotIt();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (isGenerating) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-12 text-center">
        <Loader2 size={24} className="animate-spin text-indigo-400" />
        <p className="text-sm font-semibold text-[var(--text-strong)]">
          Generating flashcards...
        </p>
        <p className="text-xs text-[var(--muted-text)] max-w-[240px]">
          Iris is reading your note and building your deck.
        </p>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
        <p className="text-sm font-semibold text-[var(--text-strong)]">
          No flashcards yet
        </p>
        <p className="text-xs text-[var(--muted-text)] max-w-[250px]">
          Generate a deck from this note. Your chat history will be used to target weak spots.
        </p>
        <button
          type="button"
          onClick={onGenerate}
          className="mt-1 inline-flex h-9 items-center justify-center rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-[#f3f1ec] dark:text-zinc-950 dark:hover:bg-white px-4 text-xs font-semibold transition-colors cursor-pointer"
        >
          Generate Flashcards
        </button>
      </div>
    );
  }

  if (isComplete) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
          <Check size={20} />
        </div>
        <div>
          <p className="text-base font-semibold text-[var(--text-strong)]">
            All {cards.length} cards mastered
          </p>
          <p className="mt-1 text-xs text-[var(--muted-text)]">
            Review the deck again or generate a fresh set of questions.
          </p>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] px-3.5 text-xs font-semibold text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Practice again</span>
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-[#f3f1ec] dark:text-zinc-950 dark:hover:bg-white px-3.5 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>New deck</span>
          </button>
        </div>
      </div>
    );
  }

  const displayCardNumber = Math.min((cardIdx ?? 0) + 1, cards.length);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Progress & Counter */}
      <div className="mb-3 space-y-2 shrink-0">
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--muted-text)]">
          <span>
            Card {displayCardNumber} of {cards.length}
          </span>
          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex items-center gap-1 text-[11px] text-[var(--muted-text)] hover:text-[var(--text-strong)] transition-colors cursor-pointer"
            title="Regenerate deck"
          >
            <RefreshCw size={11} />
            <span>New deck</span>
          </button>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--surface-ghost)]">
          <div
            className="h-full rounded-full bg-indigo-500 dark:bg-indigo-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Card */}
      {card && (
        <button
          type="button"
          onClick={() => setIsFlipped((v) => !v)}
          className="group relative flex flex-1 min-h-[210px] w-full flex-col items-center justify-center rounded-2xl border border-[var(--divider)] bg-[var(--surface-muted)] p-5 sm:p-6 text-center transition-colors hover:border-[var(--border-strong)] cursor-pointer overflow-y-auto"
        >
          {!isFlipped ? (
            <>
              <p className="text-base sm:text-[15px] font-medium leading-relaxed text-[var(--text-strong)]">
                {card.front}
              </p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[11.5px] text-[var(--muted-text)]">
                <Hand size={13} className="opacity-75" />
                <span>Tap card to reveal answer</span>
              </span>
            </>
          ) : (
            <div className="w-full space-y-3 text-left">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted-text)]">
                {card.front}
              </div>
              <div className="border-t border-[var(--divider)] pt-3 text-[13.5px] leading-relaxed text-[var(--text-strong)]">
                {card.back}
              </div>
            </div>
          )}
        </button>
      )}

      {/* Bottom Sticky Grading Bar */}
      <div className="mt-4 pt-3 border-t border-[var(--divider)] grid grid-cols-2 gap-2.5 shrink-0">
        <button
          type="button"
          onClick={handleMissed}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/[0.08] px-3 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
        >
          <X size={13} />
          <span>Missed</span>
          <kbd className="hidden sm:inline-flex ml-1 rounded border border-rose-500/25 bg-[var(--surface-ghost)] px-1.5 py-0.5 text-[10px] font-mono text-rose-700/80 dark:text-rose-200/80">
            1
          </kbd>
        </button>
        <button
          type="button"
          onClick={handleGotIt}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-[#f3f1ec] dark:text-zinc-950 dark:hover:bg-white sm:bg-emerald-500/15 sm:border sm:border-emerald-500/35 sm:text-emerald-700 dark:sm:bg-emerald-500/15 dark:sm:text-emerald-300 sm:hover:bg-emerald-500/25 dark:sm:hover:bg-emerald-500/25 px-3 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Check size={13} />
          <span>Got it</span>
          <kbd className="hidden sm:inline-flex ml-1 rounded border border-emerald-500/25 bg-[var(--surface-ghost)] px-1.5 py-0.5 text-[10px] font-mono text-emerald-700/80 dark:text-emerald-200/80">
            2
          </kbd>
        </button>
      </div>
    </div>
  );
};

export default FlashcardDeck;
