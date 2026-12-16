import { forwardRef, useRef } from "react";
import { Plus, Search, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useMediaQuery } from "@/hooks/ui/useMediaQuery";

type NotesPanelSearchProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onCreateNote: () => void;
  onImportFiles?: (files: FileList) => void;
  isPending: boolean;
};

/**
 * The search bar row inside the notes list panel.
 * Contains the search icon, the text input, and the "+" create-note button.
 *
 * Completely stateless — parent owns the query value and the create action.
 */
const NotesPanelSearch = forwardRef<HTMLInputElement, NotesPanelSearchProps>(({
  query,
  onQueryChange,
  onCreateNote,
  onImportFiles,
  isPending,
}, ref) => {
  const isMobile = useMediaQuery("(max-width: 960px)");
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="px-4 py-3">
      <div className="notes-panel-search">
        <Search size={16} className="text-[var(--muted-text)]" />
        <Input
          ref={ref}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search notes..."
          className="notes-panel-search-input"
        />
        {isMobile && onImportFiles ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt,.html,.htm"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportFiles(e.target.files);
                  e.target.value = "";
                }
              }}
            />
            <button
              type="button"
              className="inline-flex h-[1.85rem] w-[1.85rem] shrink-0 items-center justify-center rounded-[0.7rem] border border-[var(--divider)] text-[var(--muted-text)] transition-colors hover:bg-[var(--surface-ghost)] hover:text-[var(--text-strong)] dark:bg-white dark:text-zinc-950 dark:border-white/20 dark:hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
              aria-label="Import notes (.md, .txt, .html)"
              title="Import notes (.md, .txt, .html)"
              onClick={() => fileInputRef.current?.click()}
              disabled={isPending}
            >
              <Upload size={14} />
            </button>
          </>
        ) : null}
        {!isMobile && (
          <button
            type="button"
            className="notes-panel-plus-button cursor-pointer"
            aria-label="Create note"
            onClick={onCreateNote}
            disabled={isPending}
          >
            <Plus size={15} />
          </button>
        )}
      </div>
    </div>
  );
});

NotesPanelSearch.displayName = "NotesPanelSearch";
export default NotesPanelSearch;
