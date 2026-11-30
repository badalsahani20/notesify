import React from "react";
import { ArrowLeft, MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Folder } from "@/store/useFolderStore";

interface FolderHeaderProps {
  folder?: Folder | null;
  isRoot?: boolean;
  folderCount?: number;
  noteCount: number;
  onNewNote?: () => void;
  onNewFolder?: () => void;
  onMoreActions?: () => void;
  onNavigateRoot?: () => void;
}

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Recently";
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffInSeconds < 60) return "Just now";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) return `${diffInDays}d ago`;
  return date.toLocaleDateString();
}

export const FolderHeader: React.FC<FolderHeaderProps> = ({
  folder,
  isRoot = false,
  folderCount = 0,
  noteCount,
  onNewNote,
  onNewFolder,
  onMoreActions,
  onNavigateRoot,
}) => {
  return (
    <div className="flex flex-col gap-3">
      {/* 1. Breadcrumbs / Navigation (only inside a specific notebook) */}
      {!isRoot && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted-text)]">
          <button
            type="button"
            onClick={onNavigateRoot}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-text)] hover:text-[var(--text-strong)] transition-colors cursor-pointer group py-0.5"
            title="Back to All Notebooks"
          >
            <ArrowLeft size={13} className="group-hover:-translate-x-0.5 transition-transform shrink-0" />
            <span>All Notebooks</span>
          </button>
        </nav>
      )}

      {/* 2. Folder Info & Actions */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-strong)] truncate">
            {isRoot ? "Notebooks" : (folder?.name || "Untitled Notebook")}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--muted-text)]">
            {isRoot ? (
              <>
                {folderCount} {folderCount === 1 ? "notebook" : "notebooks"} · {noteCount} {noteCount === 1 ? "note" : "notes"}
              </>
            ) : (
              <>
                {noteCount} {noteCount === 1 ? "note" : "notes"}
                {folder?.updatedAt && ` · Updated ${formatRelativeTime(folder.updatedAt)}`}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isRoot && onMoreActions && (
            <Button
              variant="outline"
              size="icon"
              onClick={onMoreActions}
              className="h-8 w-8 rounded-lg border-[var(--divider)] bg-[var(--surface-muted)] text-[var(--muted-text)] hover:bg-[var(--surface-ghost)] hover:text-[var(--text-strong)]"
            >
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">Notebook options</span>
            </Button>
          )}

          <Button
            onClick={isRoot ? onNewFolder : onNewNote}
            variant="outline"
            className="h-8 rounded-sm border-[var(--divider)] bg-[var(--surface-muted)] px-3 text-xs font-medium text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-all active:scale-[0.98]"
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            New
          </Button>
        </div>
      </div>
    </div>
  );
};

export default FolderHeader;
