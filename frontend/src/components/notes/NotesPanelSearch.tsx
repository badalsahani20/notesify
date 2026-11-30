import { forwardRef } from "react";
import { Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useMediaQuery } from "@/hooks/ui/useMediaQuery";

type NotesPanelSearchProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onCreateNote: () => void;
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
  isPending,
}, ref) => {
  const isMobile = useMediaQuery("(max-width: 960px)");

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
