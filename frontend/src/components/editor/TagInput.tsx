import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Note } from "@/store/useNoteStore";
import { useUpdateNoteMutation } from "@/hooks/notes/useNotesMutations";
import { db } from "@/database/database";
import { MAX_TAGS, normalizeTag } from "@/utils/normalizeTags";

interface TagInputProps {
  note: Note;
  className?: string;
  addTrigger?: number;
}

export const TagInput = ({ note, className = "", addTrigger = 0 }: TagInputProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { mutate, isPending } = useUpdateNoteMutation();

  useEffect(() => {
    if (addTrigger > 0) {
      setIsAdding(true);
    }
  }, [addTrigger]);

  useEffect(() => {
    if (isAdding) {
      inputRef.current?.focus();
    }
  }, [isAdding]);

  if (!note || note._id === "new") return null;

  const tags = note.tags ?? [];
  const atLimit = tags.length >= MAX_TAGS;

  if (tags.length === 0 && !isAdding && !feedback) return null;

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const commitTags = async (nextTags: string[]) => {
    const latest = await db.notes.get(note._id);
    mutate({
      noteId: note._id,
      updates: { tags: nextTags },
      version: latest?.version ?? note.version,
    });
  };

  const addTag = (raw: string, { keepOpen = true }: { keepOpen?: boolean } = {}) => {
    const cleaned = normalizeTag(raw);
    setDraft("");

    if (!cleaned) {
      if (!keepOpen) setIsAdding(false);
      return;
    }
    if (tags.includes(cleaned)) {
      showFeedback(`"${cleaned}" is already added`);
      if (!keepOpen) setIsAdding(false);
      return;
    }
    if (atLimit) {
      showFeedback(`Max ${MAX_TAGS} tags per note`);
      setIsAdding(false);
      return;
    }

    setFeedback(null);
    const nextTags = [...tags, cleaned];
    commitTags(nextTags);

    if (!keepOpen || nextTags.length >= MAX_TAGS) {
      setIsAdding(false);
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFeedback(null);
    commitTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    // Android soft keyboards often report e.key === "Unidentified" onKeyDown,
    // so detecting commas in onChange ensures "," commits reliably on mobile.
    if (val.includes(",")) {
      const parts = val.split(",");
      const toCommit = parts[0];
      const remainder = parts.slice(1).join("");
      if (toCommit.trim()) {
        addTag(toCommit, { keepOpen: true });
      }
      setDraft(remainder);
      return;
    }
    if (feedback) setFeedback(null);
    setDraft(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!draft.trim()) {
        setIsAdding(false);
        return;
      }
      addTag(draft, { keepOpen: true });
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDraft("");
      setFeedback(null);
      setIsAdding(false);
    } else if (e.key === "Backspace" && draft === "" && tags.length > 0) {
      e.preventDefault();
      removeTag(tags[tags.length - 1]);
    }
  };

  return (
    <div className={`inline-flex flex-nowrap sm:flex-wrap items-center gap-1.5 shrink-0 sm:shrink sm:min-w-0 max-w-full ${className}`}>
      {tags.map((tag) => (
        <span
          key={tag}
          className={[
            "group inline-flex items-center gap-0.5 max-w-full rounded-md",
            "bg-transparent border border-transparent",
            "px-1 py-0.5 text-xs leading-snug text-[var(--muted-text)]",
            "hover:bg-[var(--surface-ghost)] hover:border-[var(--divider)] hover:text-[var(--text-main)]",
            "transition-colors",
          ].join(" ")}
        >
          <span className="truncate max-w-[160px] sm:max-w-[200px]">
            <span className="opacity-60">#</span>
            {tag}
          </span>
          <button
            type="button"
            onClick={() => removeTag(tag)}
            className={[
              "inline-flex items-center justify-center shrink-0 rounded-sm",
              "min-h-[22px] min-w-[22px] sm:min-h-0 sm:min-w-0 p-0.5 sm:p-0",
              "text-[var(--muted-text)] sm:opacity-0 sm:group-hover:opacity-100",
              "hover:text-[var(--text-strong)] active:scale-95",
              "focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--accent-strong)]",
              "transition-all touch-manipulation cursor-pointer",
            ].join(" ")}
            aria-label={`Remove ${tag} tag`}
            title={`Remove ${tag}`}
          >
            <X size={11} aria-hidden="true" />
          </button>
        </span>
      ))}

      {!atLimit && isAdding && (
        <div
          className={[
            "inline-flex items-center rounded-md px-2 py-0.5",
            "border bg-[color-mix(in_srgb,var(--surface-ghost)_60%,transparent)]",
            feedback
              ? "border-[var(--destructive)]"
              : "border-[color-mix(in_srgb,var(--accent-strong)_35%,var(--divider))]",
          ].join(" ")}
        >
          <span className="text-xs text-[var(--muted-text)] opacity-60 mr-0.5" aria-hidden="true">
            #
          </span>
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={() => addTag(draft, { keepOpen: false })}
            enterKeyHint="done"
            inputMode="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Add a tag"
            placeholder="tag..."
            className="w-24 sm:w-24 bg-transparent text-base sm:text-xs leading-snug text-[var(--text-main)] placeholder:text-[var(--muted-text)] focus:outline-none"
          />
        </div>
      )}

      {isPending && (
        <span className="text-[11px] text-[var(--muted-text)] opacity-70" aria-live="polite">
          Saving…
        </span>
      )}

      {feedback && (
        <span
          role="status"
          aria-live="polite"
          className="text-[11px] text-[var(--destructive)]"
        >
          {feedback}
        </span>
      )}
    </div>
  );
};
