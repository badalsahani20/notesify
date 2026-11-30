import React, { useMemo, useRef, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Archive, RotateCcw, Star, Trash2, X, MoreHorizontal, AlertTriangle, FileDown } from "lucide-react";
import { stripHtml } from "@/utils/stripHtml";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import type { Note } from "@/store/useNoteStore";
import { getRelativeUpdatedLabel } from "@/utils/getRelativeUpdatedLabel";
import { fetchNote } from "@/hooks/notes/useNotesQuery";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

type NoteCardProps = {
  note: Note;
  isActive: boolean;
  /** When true, shows Restore + Delete Permanently buttons instead of the normal trash icon */
  isTrashView?: boolean;
  isArchiveView?: boolean;
  onClick: () => void;
  onDelete?: (noteId: string) => void;
  onRestore?: (noteId: string) => void;
  onPermanentDelete?: (noteId: string) => void;
  onTogglePin?: (noteId: string) => void;
  onToggleArchive?: (noteId: string) => void;
  stableNow: number;
};

const NoteCard = ({
  note,
  isActive,
  isTrashView = false,
  isArchiveView = false,
  onClick,
  onDelete,
  onRestore,
  onPermanentDelete,
  onTogglePin,
  onToggleArchive,
  stableNow,
}: NoteCardProps) => {
  const preview = useMemo(() => stripHtml(note.content || ""), [note.content]);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleHoverStart = useCallback((noteId: string) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    // If note is already in query cache, skip prefetch
    if (queryClient.getQueryData(["note", noteId])) return;

    hoverTimeoutRef.current = setTimeout(() => {
      // Pre-warm NoteEditor bundle on hover
      void import("@/pages/NoteEditor");

      queryClient.prefetchQuery({
        queryKey: ["note", noteId],
        queryFn: () => fetchNote(noteId),
        staleTime: 1000 * 60 * 5,
      });
    }, 150);
  }, [queryClient]);

  const handleHoverEnd = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  }, []);

  // Cleanup timeout on component unmount to prevent leaks
  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading("Generating PDF...");

    try {
      // Loaded on demand: pulls in jspdf + html2canvas + mermaid (~4 MB).
      const { PdfExportService } = await import("@/services/pdf/PdfExportService");
      const result = await PdfExportService.exportNote(
        {
          title: note.title,
          content: note.content,
          updatedAt: note.updatedAt,
        },
        {
          theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
        }
      );

      if (result.diagnostics.missingImages.length > 0) {
        toast.warning(
          `PDF exported (${result.diagnostics.missingImages.length} image(s) unavailable offline)`,
          { id: toastId }
        );
      } else {
        toast.success("PDF exported successfully!", { id: toastId });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to export PDF", { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  const hasTags = (note.tags?.length ?? 0) > 0;

  const actionsMenu = isTrashView ? (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onRestore?.(note._id);
        }}
        className="note-row-delete text-green-500 hover:text-green-400"
        aria-label="Restore note"
      >
        <RotateCcw size={14} />
      </button>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onPermanentDelete?.(note._id);
        }}
        className="note-row-delete text-red-500 hover:text-red-400"
        aria-label="Permanently delete note"
      >
        <X size={14} />
      </button>
    </div>
  ) : (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className="cursor-pointer note-row-delete sm:opacity-60 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 hover:bg-[var(--surface-ghost)] rounded-md text-[var(--muted-text)] hover:text-[var(--text-strong)] touch-manipulation"
          aria-label="More actions"
        >
          <MoreHorizontal size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem className="cursor-pointer" onClick={handleExport} disabled={isExporting}>
          <FileDown size={14} className="mr-2" />
          {isExporting ? "Exporting..." : "Export as PDF"}
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onClick={() => onToggleArchive?.(note._id)}>
          <Archive size={14} className="mr-2" />
          {isArchiveView ? "Unarchive" : "Archive"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onDelete?.(note._id)} className="text-red-500 focus:text-red-500 cursor-pointer">
          <Trash2 size={14} className="mr-2" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <article
      onClick={onClick}
      onMouseEnter={() => handleHoverStart(note._id)}
      onMouseLeave={handleHoverEnd}
      draggable={!isTrashView}
      onDragStart={(e: React.DragEvent<HTMLElement>) => {
        if (isTrashView) return;
        e.dataTransfer.setData("application/notesify-note", JSON.stringify({ 
          noteId: note._id, 
          version: note.version 
        }));
        e.dataTransfer.effectAllowed = "move";
        triggerSelectionHaptic();
      }}
      className={cn(
        "note-list-row group",
        !isTrashView && "cursor-grab active:cursor-grabbing",
        isActive && "note-list-row-active",
        isTrashView && "cursor-default opacity-80"
      )}
    >
      <div className="flex w-full min-w-0 flex-col gap-1">
        {/* Row 1: Title (left, clamped) + Star (right) */}
        <div className="flex w-full items-start justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text-strong)]">
              {note.title || "Untitled note"}
            </h3>
            {note.isConflicted && (
              <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                <AlertTriangle size={10} /> Conflict
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0 -mr-1 -mt-0.5">
            {!hasTags && actionsMenu}
            {!isTrashView && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onTogglePin?.(note._id);
                }}
                className="shrink-0 transition focus:outline-none cursor-pointer touch-manipulation"
                aria-label={note.pinned ? "Unfavorite note" : "Favorite note"}
              >
                <div
                  className={cn(
                    "flex items-center justify-center rounded-full p-1 transition-all duration-200 hover:scale-110 active:scale-90",
                    note.pinned
                      ? "hover:bg-amber-500/20 text-amber-500"
                      : "hover:bg-[var(--surface-ghost)] text-[var(--muted-text)] hover:text-[var(--text-strong)]"
                  )}
                >
                  <Star size={15} fill={note.pinned ? "currentColor" : "none"} strokeWidth={note.pinned ? 2 : 1.5} />
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Updated date */}
        <div className="text-xs text-[var(--muted-text)] leading-none">
          {getRelativeUpdatedLabel(note.updatedAt, stableNow)}
        </div>

        {/* Row 3: Snippet preview */}
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-5 text-[var(--muted-text)]">
          {preview || "No content yet."}
        </p>

        {/* Row 4: Tag chips (left) + Actions (bottom-right) — hidden completely when note has no tags */}
        {hasTags && (
          <div className="mt-0.5 flex w-full items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 min-w-0 flex-1">
              {(note.tags ?? []).slice(0, 3).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/tags/${encodeURIComponent(tag)}`);
                  }}
                  className="inline-flex items-center rounded-full border border-[var(--divider)] bg-[var(--surface-ghost)] px-2 py-0.5 text-[11px] leading-tight text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:border-[color-mix(in_srgb,var(--accent-strong)_28%,var(--divider))] transition-colors truncate max-w-[120px] cursor-pointer touch-manipulation"
                >
                  #{tag}
                </button>
              ))}
              {(note.tags?.length ?? 0) > 3 && (
                <span className="text-[11px] text-[var(--muted-text)] px-1">
                  +{(note.tags?.length ?? 0) - 3}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center ml-auto">
              {actionsMenu}
            </div>
          </div>
        )}
      </div>
    </article>
  );
};


export default React.memo(NoteCard, (prev, next) => {
  return (
    prev.isActive === next.isActive &&
    prev.isTrashView === next.isTrashView &&
    prev.isArchiveView === next.isArchiveView &&
    prev.stableNow === next.stableNow &&
    prev.note._id === next.note._id &&
    prev.note.version === next.note.version &&
    prev.note.title === next.note.title &&
    prev.note.content === next.note.content &&
    prev.note.pinned === next.note.pinned &&
    prev.note.updatedAt === next.note.updatedAt &&
    prev.note.tags === next.note.tags
  );
});

