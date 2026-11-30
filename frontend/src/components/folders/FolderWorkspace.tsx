import React, { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useFolderStore, type Folder } from "@/store/useFolderStore";
import { useNotesQuery } from "@/hooks/notes/useNotesQuery";
import {
  useCreateNoteMutation,
  useDeleteNoteMutation,
  useToggleArchiveMutation,
  useTogglePinMutation,
} from "@/hooks/notes/useNotesMutations";
import NoteCard from "@/components/notes/NoteCard";
import FolderHeader from "./FolderHeader";
import FolderToolbar from "./FolderToolbar";
import { Folder as FolderIcon, Plus, FileText, MoreHorizontal, Search, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFolderColor, type FolderColor } from "@/utils/folderColors";
import { FolderFormDialog } from "./FolderFormDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function formatCardDate(dateString?: string): string {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Recently";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const FolderWorkspace: React.FC = () => {
  const { folderId } = useParams<{ folderId?: string }>();
  const navigate = useNavigate();
  const { folders, addFolder, updateFolder, deleteFolder } = useFolderStore();
  const { data: notes = [] } = useNotesQuery();
  const { mutateAsync: createNote } = useCreateNoteMutation();
  const { mutateAsync: deleteNote } = useDeleteNoteMutation();
  const { mutateAsync: togglePin } = useTogglePinMutation();
  const { mutateAsync: toggleArchive } = useToggleArchiveMutation();
  const [stableNow] = useState(() => Date.now());

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortOrder, setSortOrder] = useState<"updatedAt" | "title">("updatedAt");
  const [notebookFilter, setNotebookFilter] = useState("");
  const [isNewFolderOpen, setIsNewFolderOpen] = useState(false);
  const [isSavingFolder, setIsSavingFolder] = useState(false);

  // Rename & Delete state
  const [renameTarget, setRenameTarget] = useState<Folder | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Folder | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isRoot = !folderId;

  // Fallback demo folders for offline preview if database hasn't loaded folders yet
  const demoFolders = useMemo(() => [
    {
      _id: "demo-personal",
      name: "Personal & Ideas",
      color: "blue",
      version: 1,
      isDeleted: false,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
    {
      _id: "demo-engineering",
      name: "Frontend Architecture",
      color: "violet",
      version: 1,
      isDeleted: false,
      updatedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
      createdAt: new Date().toISOString(),
    },
    {
      _id: "demo-interview",
      name: "Interview Prep",
      color: "emerald",
      version: 1,
      isDeleted: false,
      updatedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
      createdAt: new Date().toISOString(),
    },
    {
      _id: "demo-leetcode",
      name: "LeetCode BrainStorm",
      color: "amber",
      version: 1,
      isDeleted: false,
      updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
      createdAt: new Date().toISOString(),
    },
  ], []);

  const availableFolders = folders.length > 0 ? folders : demoFolders;

  const currentFolder = useMemo(() => {
    if (isRoot) return null;
    const found = availableFolders.find((f) => f._id === folderId);
    if (found) return found;
    return {
      _id: folderId || "preview",
      name: folderId && folderId !== "preview" ? `Notebook (${folderId})` : "General Notebook",
      color: "blue",
      version: 1,
      isDeleted: false,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
  }, [isRoot, availableFolders, folderId]);

  const folderNotes = useMemo(() => {
    if (isRoot) return [];
    const list = notes.filter((n) => n.folder === folderId && !n.isDeleted && !n.isArchived);
    return list.sort((a, b) => {
      if (sortOrder === "title") {
        return (a.title || "").localeCompare(b.title || "");
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [isRoot, notes, folderId, sortOrder]);

  const handleCreateNote = async () => {
    if (!folderId) return;
    try {
      const newNote = await createNote({ folderId });
      if (newNote?._id) {
        navigate(`/folders/${folderId}/note/${newNote._id}`);
      }
    } catch (err) {
      console.error("Failed to create note in notebook:", err);
    }
  };

  const handleCreateFolder = async (name: string, color: FolderColor) => {
    setIsSavingFolder(true);
    try {
      const newFolder = await addFolder(name, color);
      if (newFolder?._id) {
        setIsNewFolderOpen(false);
        navigate(`/folders/${newFolder._id}`);
      }
    } catch (err) {
      console.error("Failed to create notebook:", err);
    } finally {
      setIsSavingFolder(false);
    }
  };

  const handleRenameFolder = async (name: string, color: FolderColor) => {
    if (!renameTarget) return;
    setIsSavingFolder(true);
    try {
      await updateFolder(renameTarget._id, { name, color });
      setRenameTarget(null);
    } catch (err) {
      console.error("Failed to rename notebook:", err);
    } finally {
      setIsSavingFolder(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteFolder(deleteTarget._id);
      if (folderId === deleteTarget._id) {
        navigate("/folders");
      }
      setDeleteTarget(null);
    } catch (err) {
      console.error("Failed to delete notebook:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-transparent px-6 sm:px-8 py-7">
      <div className="mx-auto max-w-[1400px] flex flex-col gap-5">
        {/* 1. Header */}
        <FolderHeader
          isRoot={isRoot}
          folder={currentFolder}
          folderCount={availableFolders.length}
          noteCount={isRoot ? notes.filter((n) => !n.isDeleted && !n.isArchived).length : folderNotes.length}
          onNewNote={handleCreateNote}
          onNewFolder={() => setIsNewFolderOpen(true)}
          onNavigateRoot={() => navigate("/folders")}
          onMoreActions={currentFolder ? () => setRenameTarget(currentFolder) : undefined}
        />

        {/* 2. Content */}
        {isRoot ? (
          /* ── ALL NOTEBOOKS OVERVIEW ── */
          <div className="flex flex-col gap-3 mt-1 pb-24 sm:pb-6">
            {availableFolders.length > 0 && (
              <div className="flex items-center gap-2 rounded-sm border border-[var(--divider)] bg-[var(--surface-muted)] px-3 py-2">
                <Search size={15} className="shrink-0 text-[var(--muted-text)]" />
                <input
                  type="text"
                  value={notebookFilter}
                  onChange={(e) => setNotebookFilter(e.target.value)}
                  placeholder={`Filter ${availableFolders.length} notebooks...`}
                  className="w-full bg-transparent text-base sm:text-sm text-[var(--text-strong)] placeholder:text-[var(--muted-text)] focus:outline-none"
                />
              </div>
            )}

            {availableFolders.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--divider)] bg-[var(--surface-muted)] py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface-ghost)] border border-[var(--divider)] text-[var(--muted-text)]">
                  <FolderIcon className="h-6 w-6 text-blue-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[var(--text-strong)]">No notebooks yet</p>
                  <p className="mt-0.5 text-xs text-[var(--muted-text)]">Create a notebook to organize your workspace.</p>
                </div>
                <Button
                  onClick={() => setIsNewFolderOpen(true)}
                  size="sm"
                  className="mt-2 bg-white text-zinc-950 font-semibold hover:bg-zinc-200 rounded-lg text-xs dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Create Notebook
                </Button>
              </div>
            ) : (
              <div className="rounded-sm border border-[var(--divider)] bg-[var(--surface-muted)] divide-y divide-[var(--divider)] overflow-hidden">
                {availableFolders
                  .filter((f) =>
                    !notebookFilter.trim() ||
                    f.name.toLowerCase().includes(notebookFilter.trim().toLowerCase())
                  )
                  .map((f) => {
                    const color = getFolderColor(f.color);
                    const fNotes = notes.filter((n) => n.folder === f._id && !n.isDeleted && !n.isArchived);
                    const count = fNotes.length;
                    const validTitles = fNotes
                      .slice(0, 2)
                      .map((n) => n.title?.trim())
                      .filter(Boolean) as string[];
                    const previewSnippet = validTitles.length > 0 ? validTitles.join(", ") : null;

                    return (
                      <div
                        key={f._id}
                        onClick={() => navigate(`/folders/${f._id}`)}
                        className="group flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer transition-colors hover:bg-[var(--surface-ghost)]"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              backgroundColor: `${color}18`,
                              borderColor: `${color}30`,
                            }}
                          >
                            <FolderIcon className="h-4 w-4" style={{ color }} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold text-[var(--text-strong)] truncate">
                              {f.name}
                            </h3>
                            <p className="text-xs text-[var(--muted-text)] truncate mt-0.5">
                              {previewSnippet ? `${previewSnippet} · ` : ""}
                              Updated {formatCardDate(f.updatedAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <span className="rounded-full px-2 py-0.5 text-[11px] font-medium bg-[var(--surface-ghost)] text-[var(--muted-text)] border border-[var(--divider)] tabular-nums">
                            {count} {count === 1 ? "note" : "notes"}
                          </span>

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
                              <DropdownMenuItem onClick={() => navigate(`/folders/${f._id}`)}>
                                Open
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setRenameTarget(f)}>
                                Rename
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => setDeleteTarget(f)}
                                className="text-red-400 focus:text-red-400"
                              >
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <ChevronRight size={14} className="text-[var(--muted-text)] opacity-60 hidden sm:block" />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        ) : (
          /* ── INSIDE SINGLE NOTEBOOK WORKSPACE ── */
          <div className="flex flex-col gap-4 mt-1">
            {/* Toolbar */}
            <FolderToolbar
              noteCount={folderNotes.length}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              sortLabel={sortOrder === "updatedAt" ? "Last updated" : "Title"}
              onSortChange={() =>
                setSortOrder((prev) => (prev === "updatedAt" ? "title" : "updatedAt"))
              }
            />

            {/* Notes Section */}
            {folderNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.01] py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.03] border border-white/[0.06] text-zinc-500">
                  <FileText className="h-6 w-6 text-zinc-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-300">No notes in this notebook</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Click &quot;+ New Note&quot; above to create your first note.
                  </p>
                </div>
                <Button
                  onClick={handleCreateNote}
                  size="sm"
                  className="mt-2 bg-white text-zinc-950 font-semibold hover:bg-zinc-200 rounded-lg text-xs dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Create Note
                </Button>
              </div>
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3"
                    : "flex flex-col gap-2"
                }
              >
                {folderNotes.map((note) => (
                  <NoteCard
                    key={note._id}
                    note={note}
                    isActive={false}
                    stableNow={stableNow}
                    onClick={() => navigate(`/folders/${folderId}/note/${note._id}`)}
                    onTogglePin={(id) => void togglePin({ noteId: id, version: note.version })}
                    onToggleArchive={(id) => void toggleArchive({ noteId: id, version: note.version })}
                    onDelete={(id) => void deleteNote({ noteId: id, version: note.version })}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* New Notebook Modal */}
      <FolderFormDialog
        open={isNewFolderOpen}
        mode="create"
        isSaving={isSavingFolder}
        onClose={() => setIsNewFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      {/* Rename Notebook Modal */}
      {renameTarget && (
        <FolderFormDialog
          open={Boolean(renameTarget)}
          mode="rename"
          initialValue={renameTarget.name}
          initialColor={renameTarget.color}
          isSaving={isSavingFolder}
          onClose={() => setRenameTarget(null)}
          onSubmit={handleRenameFolder}
        />
      )}

      {/* Delete Notebook Dialog */}
      {deleteTarget && (
        <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Delete Notebook</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete &quot;{deleteTarget.name}&quot;? Notes in this notebook will not be deleted, but will become unassigned.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete Notebook"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default FolderWorkspace;
