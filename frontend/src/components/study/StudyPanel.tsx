import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, X } from "lucide-react";
import { useStudy } from "@/hooks/study/useStudy";
import FlashcardDeck from "./FlashcardDeck";
import QuizSession from "./QuizSession";
import TeachBackView from "./TeachBackView";
import CheatSheetView from "./CheatSheetView";
import type { ChatHistoryMessage } from "@/components/ai/types";
import type { QuizType } from "@/hooks/study/useStudy";

interface StudyPanelProps {
  noteId: string;
  noteTitle?: string;
  chatHistory: ChatHistoryMessage[];
  onClose: () => void;
  mobileMode?: boolean;
}

type Tab = "flashcards" | "quiz" | "teach_back" | "cheat_sheet";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "flashcards", label: "Flashcards" },
  { id: "quiz", label: "Quiz" },
  { id: "teach_back", label: "Teach Back" },
  { id: "cheat_sheet", label: "Cheat Sheet" },
];

const StudyPanel = ({
  noteId,
  noteTitle = "Study",
  chatHistory,
  onClose,
  mobileMode = false,
}: StudyPanelProps) => {
  const [tab, setTab] = useState<Tab>("flashcards");
  const [mastery, setMastery] = useState<{ mastered: number; total: number }>({
    mastered: 0,
    total: 0,
  });

  const {
    cards,
    isGeneratingCards,
    cardsFetched,
    generateFlashcards,
    fetchFlashcards,
    questions,
    attempts,
    isGeneratingQuiz,
    quizFetched,
    generateQuiz,
    fetchQuiz,
    saveAttempt,
    teachBackResult,
    isEvaluatingTeachBack,
    evaluateTeachBack,
    resetTeachBack,
    cheatSheet,
    isGeneratingCheatSheet,
    generateCheatSheet,
  } = useStudy(noteId, chatHistory);

  useEffect(() => {
    if (tab === "flashcards" && !cardsFetched) {
      void fetchFlashcards();
    }
    if (tab === "quiz" && !quizFetched) {
      void fetchQuiz();
    }
  }, [tab, cardsFetched, quizFetched, fetchFlashcards, fetchQuiz]);

  const handleGenerateQuiz = async (count: number, types: QuizType[]) => {
    await generateQuiz(count, types);
  };

  const handleMasteryChange = useCallback((mastered: number, total: number) => {
    setMastery({ mastered, total });
  }, []);

  return (
    <aside
      className={
        mobileMode
          ? "flex h-full w-full flex-col bg-[var(--window-bg)] text-[var(--text-strong)] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]"
          : "flex h-full w-full flex-col bg-[var(--panel-bg)] text-[var(--text-strong)] border-r border-[var(--divider)]"
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {mobileMode && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] cursor-pointer"
              aria-label="Back to note"
            >
              <ChevronLeft size={17} />
            </button>
          )}
          <span className="truncate text-sm font-semibold tracking-tight text-[var(--text-strong)]">
            {mobileMode ? noteTitle : "Study"}
          </span>

          {tab === "teach_back" ? (
            <span className="shrink-0 rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10.5px] font-medium text-violet-700 dark:text-violet-300">
              Feynman
            </span>
          ) : mastery.total > 0 ? (
            <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {mobileMode
                ? `${mastery.mastered}/${mastery.total}`
                : `${mastery.mastered} / ${mastery.total} mastered`}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
          aria-label="Close study panel"
        >
          <X size={15} />
        </button>
      </div>

      {/* 4-Tab Segmented Bar */}
      <div className="px-3.5 pb-3 shrink-0">
        <div
          className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-1"
          role="tablist"
          aria-label="Study modes"
        >
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                id={`study-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-1.5 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[var(--surface-ghost)] text-[var(--text-strong)] shadow-xs"
                    : "text-[var(--muted-text)] hover:text-[var(--text-strong)]"
                }`}
              >
                {item.id === "teach_back" && active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 min-h-0 flex-col px-3.5 pb-3.5 overflow-hidden">
        {tab === "flashcards" && (
          <FlashcardDeck
            cards={cards}
            isGenerating={isGeneratingCards}
            onGenerate={() => void generateFlashcards()}
            onRegenerate={() => void generateFlashcards()}
            onMasteryChange={handleMasteryChange}
          />
        )}

        {tab === "quiz" && (
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <QuizSession
              questions={questions}
              attempts={attempts}
              isGenerating={isGeneratingQuiz}
              onGenerate={handleGenerateQuiz}
              onSaveAttempt={(score, total) => void saveAttempt(score, total)}
            />
          </div>
        )}

        {tab === "teach_back" && (
          <TeachBackView
            evaluation={teachBackResult}
            isEvaluating={isEvaluatingTeachBack}
            onEvaluate={evaluateTeachBack}
            onReset={resetTeachBack}
          />
        )}

        {tab === "cheat_sheet" && (
          <CheatSheetView
            cheatSheet={cheatSheet}
            isGenerating={isGeneratingCheatSheet}
            onGenerate={() => void generateCheatSheet()}
          />
        )}
      </div>
    </aside>
  );
};

export default StudyPanel;
