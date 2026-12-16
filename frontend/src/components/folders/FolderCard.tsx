import type { Folder } from "@/store/useFolderStore";
import { cn } from "@/lib/utils";
import { ChevronRight, Folder as FolderIcon, MoreHorizontal, RotateCcw, X } from "lucide-react";
import { getFolderColor } from "@/utils/folderColors";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";

function formatCardDate(dateString?: string): string {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Recently";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

type FolderCardProps = {
  folder?: Folder;
  isActive: boolean;
  onClick: () => void;
  onOpen?: () => void;
  onRename?: () => void;
  onDelete?: () => void;
  onRestore?: () => void;
  onPermanentDelete?: () => void;
  isTrashView?: boolean;
  variant?: "card" | "row";
  noteCount?: number;
  previewSnippet?: string | null;
  onDropNote?: (noteId: string, version: number) => void;
};

const FolderCard = ({
  folder,
  isActive,
  onClick,
  onOpen,
  onRename,
  onDelete,
  onRestore,
  onPermanentDelete,
  isTrashView = false,
  variant = "card",
  noteCount,
  previewSnippet,
  onDropNote,
}: FolderCardProps) => {
  const [isDragOver, setIsDragOver] = useState(false);

  if (!folder) return null;

  const folderColor = getFolderColor(folder.color);
  const subtitle = isTrashView
    ? `Notebook · Updated ${formatCardDate(folder.updatedAt)}`
    : `${previewSnippet ? `${previewSnippet} · ` : ""}Updated ${formatCardDate(folder.updatedAt)}`;

  return (
    <div
      onClick={onClick}
      onDragOver={(e) => {
        if (!onDropNote || isTrashView) return;
        if (!e.dataTransfer.types.includes("application/notesify-note")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={() => {
        if (isDragOver) setIsDragOver(false);
      }}
      onDrop={(e) => {
        if (!onDropNote || isTrashView) return;
        e.preventDefault();
        setIsDragOver(false);
        const raw = e.dataTransfer.getData("application/notesify-note");
        if (!raw) return;
        try {
          const { noteId, version } = JSON.parse(raw);
          if (noteId && typeof version === "number") {
            onDropNote(noteId, version);
          }
        } catch {
          // Ignore malformed drag data
        }
      }}
      className={cn(
        "group flex items-center justify-between gap-3 px-3.5 py-3 transition-colors",
        variant === "card" && "rounded-lg border border-[var(--divider)] bg-[var(--surface-muted)]",
        isActive && variant === "card" && "border-primary/50",
        isTrashView
          ? "cursor-default opacity-85"
          : "cursor-pointer hover:bg-[var(--surface-ghost)]",
        isDragOver && "bg-[var(--surface-ghost)] ring-1 ring-inset ring-[var(--accent-strong)]"
      )}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
          style={{
            backgroundColor: `${folderColor}18`,
            borderColor: `${folderColor}30`,
          }}
        >
          <FolderIcon className={cn("h-4 w-4", isTrashView && "opacity-70")} style={{ color: folderColor }} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className={cn("text-sm font-semibold text-[var(--text-strong)] truncate", isTrashView && "opacity-80")}>
            {folder.name || "Untitled"}
          </h3>
          <p className="text-xs text-[var(--muted-text)] truncate mt-0.5">
            {subtitle}
          </p>
        </div>
      </div>

      {isTrashView ? (
        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onRestore?.()}
            className="p-1.5 text-emerald-500 hover:bg-emerald-500/10 rounded-md transition-colors cursor-pointer"
            title="Restore"
            aria-label={`Restore ${folder.name || "notebook"}`}
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={() => onPermanentDelete?.()}
            className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
            title="Delete permanently"
            aria-label={`Delete ${folder.name || "notebook"} permanently`}
          >
            <X size={15} />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          {typeof noteCount === "number" && (
            <span className="rounded-full px-2 py-0.5 text-[11px] font-medium bg-[var(--surface-ghost)] text-[var(--muted-text)] border border-[var(--divider)] tabular-nums">
              {noteCount} {noteCount === 1 ? "note" : "notes"}
            </span>
          )}

          {(onOpen || onRename || onDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-all cursor-pointer"
                  aria-label="Notebook options"
                >
                  <MoreHorizontal size={14} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-32">
                {onOpen && (
                  <DropdownMenuItem onClick={onOpen}>
                    Open
                  </DropdownMenuItem>
                )}
                {onRename && (
                  <DropdownMenuItem onClick={onRename}>
                    Rename
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <>
                    {(onOpen || onRename) && <DropdownMenuSeparator />}
                    <DropdownMenuItem
                      onClick={onDelete}
                      className="text-red-400 focus:text-red-400"
                    >
                      Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <ChevronRight size={14} className="text-[var(--muted-text)] opacity-60 hidden sm:block" />
        </div>
      )}
    </div>
  );
};

export default FolderCard;
