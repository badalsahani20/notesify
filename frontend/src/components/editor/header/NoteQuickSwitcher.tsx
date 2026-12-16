import React from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronDown, FileText, Search, X } from "lucide-react";
import type { Note } from "@/store/useNoteStore";
import { useNotesQuery } from "@/hooks/notes/useNotesQuery";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type NoteQuickSwitcherProps = {
  activeNoteId: string | null;
  activeNoteTitle?: string;
  draftTitle: string;
  currentFolderId: string | null;
  currentFolderName: string;
};

/**
 * Searchable dropdown in the editor header for jumping between notes.
 */
export const NoteQuickSwitcher = ({
  activeNoteId,
  activeNoteTitle,
  draftTitle,
  currentFolderId,
  currentFolderName,
}: NoteQuickSwitcherProps) => {
  const navigate = useNavigate();
  const [searchNoteQuery, setSearchNoteQuery] = React.useState("");
  const { data: allNotes = [] } = useNotesQuery();

  const inCurrentFolderNotes = React.useMemo(() => {
    if (!currentFolderId) return [];
    return allNotes.filter((n) => n.folder === currentFolderId && n._id !== activeNoteId);
  }, [allNotes, currentFolderId, activeNoteId]);

  const otherNotes = React.useMemo(() => {
    return allNotes.filter((n) => n.folder !== currentFolderId && n._id !== activeNoteId);
  }, [allNotes, currentFolderId, activeNoteId]);

  const filterNotesByQuery = (notesList: Note[]) => {
    if (!searchNoteQuery.trim()) return notesList;
    const q = searchNoteQuery.trim().toLowerCase();
    return notesList.filter((n) => n.title.toLowerCase().includes(q));
  };

  const filteredInFolder = filterNotesByQuery(inCurrentFolderNotes);
  const filteredOther = filterNotesByQuery(otherNotes);

  const handleSelectNote = (targetNote: Note) => {
    if (targetNote._id === activeNoteId) return;
    if (targetNote.folder) {
      navigate(`/folders/${targetNote.folder}/note/${targetNote._id}`);
    } else {
      navigate(`/note/${targetNote._id}`);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] active:bg-[var(--accent-soft)] transition-colors shrink-0 cursor-pointer"
          aria-label="Quick switch note"
          title="Switch note"
        >
          <ChevronDown size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-80 bg-[var(--panel-bg-strong)] border-[var(--divider)] text-[var(--text-strong)] shadow-[0_8px_30px_rgba(0,0,0,0.35)] max-h-96 overflow-y-auto custom-scrollbar p-1"
      >
        <div className="p-1.5 sticky top-0 bg-[var(--panel-bg-strong)] z-10">
          <div className="relative flex items-center">
            <Search size={13} className="absolute left-2.5 text-[var(--muted-text)] pointer-events-none" />
            <input
              type="text"
              value={searchNoteQuery}
              onChange={(e) => setSearchNoteQuery(e.target.value)}
              placeholder="Search notes..."
              className="w-full bg-[var(--surface-ghost)] border border-[var(--divider)] rounded-md pl-8 pr-7 py-1.5 text-xs text-[var(--text-strong)] placeholder:text-[var(--muted-text)] focus:outline-none focus:border-[var(--accent-strong)] transition-colors"
            />
            {searchNoteQuery && (
              <button
                type="button"
                onClick={() => setSearchNoteQuery("")}
                className="absolute right-2 text-[var(--muted-text)] hover:text-[var(--text-strong)]"
                aria-label="Clear note search"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="px-2 py-1 text-[10px] font-semibold text-[var(--muted-text)] uppercase tracking-wider">
          Current
        </div>
        <DropdownMenuItem className="cursor-default bg-[var(--surface-ghost)] text-[13px] text-[var(--text-strong)] font-medium flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md">
          <div className="flex items-center gap-2 truncate min-w-0">
            <FileText size={14} className="text-[var(--accent-strong)] shrink-0" />
            <span className="truncate">{draftTitle || activeNoteTitle || "Untitled Note"}</span>
          </div>
          <Check size={14} className="text-[var(--accent-strong)] shrink-0" />
        </DropdownMenuItem>

        {currentFolderId && (
          <>
            <DropdownMenuSeparator className="my-1 bg-[var(--divider)]" />
            <div className="px-2 py-1 text-[10px] font-semibold text-[var(--muted-text)] uppercase tracking-wider">
              In {currentFolderName}
            </div>
            {filteredInFolder.length > 0 ? (
              filteredInFolder.map((n) => (
                <DropdownMenuItem
                  key={n._id}
                  onSelect={() => handleSelectNote(n)}
                  className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md"
                >
                  <div className="flex items-center gap-2 truncate min-w-0">
                    <FileText size={14} className="opacity-50 shrink-0" />
                    <span className="truncate">{n.title || "Untitled Note"}</span>
                  </div>
                </DropdownMenuItem>
              ))
            ) : (
              <div className="px-2 py-1 text-xs text-[var(--muted-text)] italic">No other notes in folder</div>
            )}
          </>
        )}

        <DropdownMenuSeparator className="my-1 bg-[var(--divider)]" />
        <div className="px-2 py-1 text-[10px] font-semibold text-[var(--muted-text)] uppercase tracking-wider">
          {currentFolderId ? "Other Notes" : "All Notes"}
        </div>
        {filteredOther.length > 0 ? (
          filteredOther.map((n) => (
            <DropdownMenuItem
              key={n._id}
              onSelect={() => handleSelectNote(n)}
              className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md"
            >
              <div className="flex items-center gap-2 truncate min-w-0">
                <FileText size={14} className="opacity-50 shrink-0" />
                <span className="truncate">{n.title || "Untitled Note"}</span>
              </div>
            </DropdownMenuItem>
          ))
        ) : (
          <div className="px-2 py-1 text-xs text-[var(--muted-text)] italic">No other notes</div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
