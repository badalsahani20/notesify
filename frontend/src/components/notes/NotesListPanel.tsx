import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Clock, ArrowDownAz, ListFilter } from "lucide-react";
import NoteCard from "./NoteCard";
import FolderCard from "../folders/FolderCard";
import emptyNotesImg from "@/assets/empty-notes.png";
import emptyTrashImg from "@/assets/empty-trash.png";
import NoteDeleteDialog, { SKIP_NOTE_DELETE_CONFIRM_KEY } from "@/components/notes/NoteDeleteDialog";
import NotesPanelHeader from "@/components/notes/NotesPanelHeader";
import NotesPanelSearch from "@/components/notes/NotesPanelSearch";
import { NotesFilterBar } from "@/components/notes/NotesFilterBar";
import { useNotesFilter } from "@/hooks/notes/useNotesFilter";
import { useTagIndex } from "@/hooks/notes/useTagIndex";
import { useFolderStore } from "@/store/useFolderStore";
import { useNoteStore, type Note, type TrashFolder } from "@/store/useNoteStore";
import { NotesListSkeleton } from "@/components/ui/notesListSkeleton";
import { useNotesQuery, useTrashQuery, useArchivedQuery } from "@/hooks/notes/useNotesQuery";
import { useImportNotes } from "@/hooks/notes/useImportNotes";
import { usePullToRefresh } from "@/hooks/ui/usePullToRefresh";
import { PullToRefreshIndicator } from "@/components/ui/PullToRefreshIndicator";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useDeleteNoteMutation,
  usePermanentDeleteNoteMutation,
  useEmptyTrashMutation,
  useRestoreNoteMutation,
  useRestoreFolderMutation,
  usePermanentDeleteFolderMutation,
  useTogglePinMutation,
  useToggleArchiveMutation
} from "@/hooks/notes/useNotesMutations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const isRenderableNote = (value: unknown): value is Note => {
  if (!value || typeof value !== "object") return false;
  return typeof (value as Note)._id === "string";
};

// Preserves the rendered list window across navigation so returning to the list
// doesn't flash/collapse back to a small slice of notes.
let rememberedRenderLimit = 35;
const rememberedScrollPositions = new Map<string, number>();

const NotesListPanel = () => {
  const { searchQuery, setSearchQuery } = useNoteStore();

  const { mutateAsync : deleteNoteAsync, isPending : isDeleteNotePending } = useDeleteNoteMutation();
  const { mutateAsync : togglePinning } = useTogglePinMutation();
  const { mutateAsync : restoreNote } = useRestoreNoteMutation();
  const { mutateAsync : permanentDeleteNote } = usePermanentDeleteNoteMutation();
  const { mutateAsync : emptyTrash } = useEmptyTrashMutation();
  const { mutateAsync : toggleArchive } = useToggleArchiveMutation();

  const { mutateAsync : restoreFolder } = useRestoreFolderMutation();
  const { mutateAsync : permanentDeleteFolder } = usePermanentDeleteFolderMutation();

  const { folders, hasFetched: hasFetchedFolders } = useFolderStore();
  const queryClient = useQueryClient();
  const { noteId, folderId } = useParams();
  const { importFiles: handleImportFiles, isImporting } = useImportNotes(folderId);
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isFocusMode = searchParams.get("focus") === "1";
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingDeleteNoteId, setPendingDeleteNoteId] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"updatedAt" | "title">("updatedAt");
  const [isRecentView, setIsRecentView] = useState(false);

  const isTrashRoute = location.pathname.startsWith("/trash");
  const isArchiveRoute = location.pathname.startsWith("/archive");

  const { data: queryNotes = [], isLoading: isNotesLoading, isError: isNoteError, error: notesError } = useNotesQuery();
  const { data: trashData, isLoading: isTrashLoading } = useTrashQuery(isTrashRoute);
  const { data: archivedNotes = [], isLoading: isArchiveLoading } = useArchivedQuery(isArchiveRoute);

  const trash = useMemo(() => {
    return Array.isArray(trashData?.notes) ? trashData.notes : [];
  }, [trashData]);

  const trashFolders = useMemo<TrashFolder[]>(() => {
    return Array.isArray(trashData?.folders) ? (trashData.folders as TrashFolder[]) : [];
  }, [trashData]);

  const closeNoteList = () => {
    const next = new URLSearchParams(location.search);
    next.set("focus", "2");
    navigate(`${location.pathname}?${next.toString()}`, { replace: true });
  };

  const safeNotes = queryNotes.filter(isRenderableNote);
  const { sorted: tagEntries } = useTagIndex(safeNotes);
  const {
    filteredNotes,
    panelTitle,
    breadcrumbRoot,
    currentFolderName,
    isFavoritesRoute,
    isTagsRoute,
    activeTag,
  } = useNotesFilter(safeNotes, folders, searchQuery, trash, archivedNotes);

  const processedNotes = useMemo(() => {
    const notes = [...filteredNotes];

    if (isRecentView && !isFavoritesRoute && !isTrashRoute && !isArchiveRoute) {
      const getActivityTime = (n: Note) =>
        Math.max(
          new Date(n.updatedAt || 0).getTime(),
          n.lastAccessedAt ? new Date(n.lastAccessedAt).getTime() : 0
        );
      notes.sort((a, b) => getActivityTime(b) - getActivityTime(a));
      return notes.slice(0, 20);
    }

    // Favorited first, then by sortOrder
    notes.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      
      if (sortOrder === "title") {
        return (a.title || "").localeCompare(b.title || "");
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return notes;
  }, [filteredNotes, sortOrder, isRecentView, isFavoritesRoute, isTrashRoute, isArchiveRoute]);

  const isInitialNotesLoad = isTrashRoute
    ? isTrashLoading
    : isArchiveRoute
      ? isArchiveLoading
      : isNotesLoading || !hasFetchedFolders;

  const currentSelectedNote = useMemo(
    () => [...safeNotes, ...archivedNotes, ...trash].find((item) => item._id === noteId) ?? null,
    [archivedNotes, noteId, safeNotes, trash]
  );

  const headerBreadcrumbRoot = currentFolderName ?? breadcrumbRoot;

  const headerPanelTitle = currentFolderName && currentSelectedNote?.title
    ? currentSelectedNote.title || "Untitled note"
    : panelTitle;

  const headerShowChevron = Boolean(
    currentFolderName ||
    isFavoritesRoute ||
    isArchiveRoute ||
    isTrashRoute ||
    isTagsRoute
  );

  const filteredTrashFolders = useMemo(() => {
    if (!isTrashRoute) return [];
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) return trashFolders;
    return trashFolders.filter((folder: TrashFolder) => folder.name.toLowerCase().includes(normalizedQuery));
  }, [isTrashRoute, searchQuery, trashFolders]);


  const combinedTrashItems = useMemo(() => {
    if (!isTrashRoute) return [];
    return [
      ...filteredNotes.map((note) => ({ type: "note" as const, updatedAt: note.updatedAt, item: note })),
      ...filteredTrashFolders.map((folder: TrashFolder) => ({ type: "folder" as const, updatedAt: folder.updatedAt, item: folder })),
    ].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [filteredNotes, filteredTrashFolders, isTrashRoute]);

  const totalTrashCount = (trash?.length || 0) + (trashFolders?.length || 0);
  const currentNoteIndex = useMemo(
    () => processedNotes.findIndex((item) => item._id === noteId),
    [processedNotes, noteId]
  );

  const handleCreateNote = () => {
    const basePath = folderId ? `/folders/${folderId}/note/new` : `/note/new`;
    navigate(`${basePath}${location.search}`);
  };

  const stampAccess = (id: string) => {
    const now = new Date().toISOString();
    queryClient.setQueryData<Note[]>(["notes"], (old) =>
      old?.map((n) => (n._id === id ? { ...n, lastAccessedAt: now } : n))
    );
  };

  const performDeleteNote = async (id: string) => {
    const noteToDelete = safeNotes.find((n) => n._id === id);
    if (noteToDelete) {
      await deleteNoteAsync({ noteId: id, version: noteToDelete.version });
    }
    if (noteId === id) {
      navigate(
        folderId
          ? `/folders/${folderId}`
          : isArchiveRoute
            ? "/archive"
            : isFavoritesRoute
              ? "/favorites"
              : isTagsRoute && activeTag
                ? `/tags/${encodeURIComponent(activeTag)}`
                : "/"
      );
    }
  };

  const handleDeleteNote = async (id: string) => {
    const skipConfirm = window.localStorage.getItem(SKIP_NOTE_DELETE_CONFIRM_KEY) === "true";
    if (skipConfirm) {
      await performDeleteNote(id);
    } else {
      setPendingDeleteNoteId(id);
    }
  };

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDeleteNoteId) return;
    await performDeleteNote(pendingDeleteNoteId);
    setPendingDeleteNoteId(null);
  }, [pendingDeleteNoteId, performDeleteNote]);

  const [stableNow, setStableNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setStableNow(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

 const [renderLimit, setRenderLimit] = useState(rememberedRenderLimit);
const notesScrollRafRef = useRef<number | null>(null);
const notesScrollContainerRef = useRef<HTMLDivElement | null>(null);

const handlePullRefresh = useCallback(async () => {
  const { SyncService } = await import("@/services/SyncService");
  await SyncService.pullServerChanges();
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["notes"] }),
    queryClient.invalidateQueries({ queryKey: ["folders"] }),
    queryClient.invalidateQueries({ queryKey: ["todos"] }),
  ]);
}, [queryClient]);

const {
  pullDistance,
  isRefreshing: isPullRefreshing,
  isReady: isPullReady,
  touchHandlers,
} = usePullToRefresh({
  scrollRef: notesScrollContainerRef,
  onRefresh: handlePullRefresh,
});
const restoredScrollKeyRef = useRef<string | null>(null);
const scrollKey = isRecentView ? `${location.pathname}?recent=1` : location.pathname;

useLayoutEffect(() => {
  if (isInitialNotesLoad) return;
  if (restoredScrollKeyRef.current === scrollKey) return;
  const el = notesScrollContainerRef.current;
  if (!el) return;
  restoredScrollKeyRef.current = scrollKey;
  const savedTop = rememberedScrollPositions.get(scrollKey) ?? 0;
  if (savedTop > 0) {
    el.scrollTop = savedTop;
  }
}, [isInitialNotesLoad, scrollKey]);

const handleNotesScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
  const el = e.currentTarget;
  if (notesScrollRafRef.current !== null) return;
  notesScrollRafRef.current = window.requestAnimationFrame(() => {
    notesScrollRafRef.current = null;
    rememberedScrollPositions.set(scrollKey, el.scrollTop);
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight - scrollTop - clientHeight >= 200) return;
    setRenderLimit((prev) => {
      const next = Math.min(prev + 25, processedNotes.length);
      if (next === prev) return prev;
      rememberedRenderLimit = next;
      return next;
    });
  });
}, [processedNotes.length, scrollKey]);

useEffect(() => () => {
  if (notesScrollRafRef.current !== null) {
    window.cancelAnimationFrame(notesScrollRafRef.current);
    notesScrollRafRef.current = null;
  }
}, []);


  const handleNoteClick = useCallback((id: string) => {
    stampAccess(id);
    const targetNote = [...safeNotes, ...archivedNotes, ...trash].find(n => n._id === id);
    if (!targetNote) return;

    const basePath = folderId
      ? `/folders/${folderId}/note/${id}`
      : isArchiveRoute
        ? `/archive/note/${id}`
        : isFavoritesRoute
          ? `/favorites/note/${id}`
          : isTagsRoute && activeTag
            ? `/tags/${encodeURIComponent(activeTag)}/note/${id}`
            : `/note/${id}`;
    navigate(`${basePath}${location.search}`);
  }, [safeNotes, archivedNotes, trash, folderId, isArchiveRoute, isFavoritesRoute, isTagsRoute, activeTag, navigate, location.search]);

  const handleTogglePinStable = useCallback((id: string) => {
    const note = [...safeNotes, ...archivedNotes].find(n => n._id === id);
    if (note) {
      void togglePinning({ noteId: id, version: note.version });
    }
  }, [safeNotes, archivedNotes, togglePinning]);

  const handleToggleArchiveStable = useCallback((id: string) => {
    const note = [...safeNotes, ...archivedNotes].find(n => n._id === id);
    if (note) {
      void toggleArchive({ noteId: id, version: note.version });
    }
  }, [safeNotes, archivedNotes, toggleArchive]);

  const handleRestoreStable = useCallback((id: string) => {
    void restoreNote(id);
  }, [restoreNote]);

  const handlePermanentDeleteStable = useCallback((id: string) => {
    void permanentDeleteNote(id);
  }, [permanentDeleteNote]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest("input, textarea, [contenteditable='true'], .ProseMirror"));
    };

    const openNoteAtIndex = (index: number) => {
      const target = processedNotes[index];
      if (!target || isTrashRoute) return;

      const basePath = folderId
        ? `/folders/${folderId}/note/${target._id}`
        : isArchiveRoute
          ? `/archive/note/${target._id}`
          : isFavoritesRoute
            ? `/favorites/note/${target._id}`
            : isTagsRoute && activeTag
              ? `/tags/${encodeURIComponent(activeTag)}/note/${target._id}`
              : `/note/${target._id}`;
      navigate(`${basePath}${location.search}`);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (isTypingTarget(event.target) || processedNotes.length === 0 || isTrashRoute) {
        return;
      }

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const nextIndex = currentNoteIndex >= 0
          ? Math.min(processedNotes.length - 1, Math.max(0, currentNoteIndex + delta))
          : delta > 0
            ? 0
            : processedNotes.length - 1;
        openNoteAtIndex(nextIndex);
        return;
      }

      if (event.key === "Enter" && currentNoteIndex >= 0) {
        event.preventDefault();
        openNoteAtIndex(currentNoteIndex);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentNoteIndex,
    filteredNotes,
    folderId,
    isArchiveRoute,
    isFavoritesRoute,
    isTrashRoute,
    location.search,
    navigate,
    processedNotes,
  ]);

  const shouldShowNotesError = isNoteError && !isTrashRoute && !isArchiveRoute && !isFavoritesRoute;
  const notesErrorMessage = notesError instanceof Error ? notesError.message : "Failed to load notes";
  return (
    <>
      <aside className="desktop-pane mobile-notes-pane">
        <NotesPanelHeader
          breadcrumbRoot={headerBreadcrumbRoot}
          panelTitle={headerPanelTitle}
          showChevron={headerShowChevron}
          isFocusMode={isFocusMode}
          actionLabel={isTrashRoute && totalTrashCount > 0 ? "Clear All" : undefined}
          onAction={isTrashRoute && totalTrashCount > 0 ? () => void emptyTrash() : undefined}
          onRefresh={() => void handlePullRefresh()}
          isRefreshing={isPullRefreshing}
          onClose={closeNoteList}
          onBack={folderId ? () => navigate(`/folders/${folderId}`) : undefined}
        />

        <NotesPanelSearch
          ref={searchInputRef}
          query={searchQuery}
          onQueryChange={setSearchQuery}
          onCreateNote={handleCreateNote}
          onImportFiles={!isTrashRoute && !isArchiveRoute ? handleImportFiles : undefined}
          isPending={isImporting}
        />

        {/* Quick filter chips */}
        {!isTrashRoute && !isArchiveRoute && (
          <NotesFilterBar
            isFavoritesRoute={isFavoritesRoute}
            isRecentView={isRecentView}
            isTagsRoute={isTagsRoute}
            activeTag={activeTag}
            folderId={folderId}
            tagEntries={tagEntries}
            onSelectRecent={() => setIsRecentView(true)}
            onClearRecent={() => setIsRecentView(false)}
            onResetSort={() => setSortOrder("updatedAt")}
          />
        )}

        <div className="px-4 mb-2.5 flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--muted-text)]">
            {isTrashRoute 
               ? `Trash (${combinedTrashItems?.length || 0})` 
               : `Notes (${processedNotes?.length || 0})`}
          </span>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className={`flex items-center gap-1.5 p-1.5 cursor-pointer rounded-md transition-colors text-xs font-medium ${
                  sortOrder === "title"
                    ? "text-[var(--accent-strong)] bg-[var(--accent-strong)]/8"
                    : "text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]"
                }`}
                title="Sort notes"
              >
                <ListFilter size={14} />
                <span className="hidden sm:inline">{sortOrder === "title" ? "Alphabetical" : "Last Updated"}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-44 bg-[var(--panel-bg-strong)] border-[var(--divider)] text-[var(--text-strong)] shadow-[0_8px_30px_rgba(0,0,0,0.25)]"
            >
              <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-widest text-[var(--muted-text)] pb-1">Sort by</DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-[var(--divider)]" />
              <DropdownMenuRadioGroup value={sortOrder} onValueChange={(v) => setSortOrder(v as any)}>
                <DropdownMenuRadioItem
                  className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] data-[state=checked]:text-[var(--accent-strong)]"
                  value="updatedAt"
                >
                  <Clock size={13} className="mr-2 opacity-60" />
                  Last Updated
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem
                  className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] data-[state=checked]:text-[var(--accent-strong)]"
                  value="title"
                >
                  <ArrowDownAz size={13} className="mr-2 opacity-60" />
                  Alphabetical
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div
          ref={notesScrollContainerRef}
          onScroll={handleNotesScroll}
          {...touchHandlers}
          className="custom-scrollbar mobile-notes-scroll gpu-scroll overscroll-y-contain flex-1 space-y-3 overflow-y-auto px-3 pb-4"
        >
          <PullToRefreshIndicator
            pullDistance={pullDistance}
            isRefreshing={isPullRefreshing}
            isReady={isPullReady}
          />
          {isInitialNotesLoad ? (
            <NotesListSkeleton />
          ) : shouldShowNotesError ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {notesErrorMessage}
            </motion.div>
          ) : (isTrashRoute ? combinedTrashItems.length === 0 : processedNotes.length === 0) ? (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="empty-pane-message flex flex-col items-center justify-center gap-3.5 py-10 px-4 text-center"
            >
              <div className="h-44 w-44 sm:h-48 sm:w-48 select-none">
                <img
                  src={isTrashRoute ? emptyTrashImg : emptyNotesImg}
                  alt={isTrashRoute ? "Empty trash illustration" : "Empty notes illustration"}
                  className="h-full w-full object-contain select-none"
                  draggable={false}
                />
              </div>
              <div className="max-w-[240px]">
                <p className="text-sm font-semibold text-[var(--text-strong)]">
                  {isTrashRoute
                    ? "Trash is empty"
                    : isFavoritesRoute
                      ? "No favorites yet"
                      : isArchiveRoute
                        ? "Archive is empty"
                        : "No notes yet"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted-text)]">
                  {isTrashRoute
                    ? "Deleted notes and notebooks will appear here."
                    : isFavoritesRoute
                      ? "Star a note to keep it here."
                      : isArchiveRoute
                        ? "Archive a note to keep it out of your main workspace."
                        : "No notes match this view yet. Create one to start filling the workspace."}
                </p>
              </div>
            </motion.div>
          ) : (
            <div key={`${location.pathname}-${sortOrder}`} className="flex flex-col gap-3">
              {isTrashRoute
                ? combinedTrashItems.map((entry) =>
                  entry.type === "note" ? (
                    <NoteCard
                      key={`trash-note-${entry.item._id}`}
                      note={entry.item}
                      isActive={false}
                      isTrashView
                      isArchiveView={false}
                      stableNow={stableNow}
                      onClick={() => { }}
                      onRestore={(id: string) => restoreNote(id)}
                      onPermanentDelete={(id: string) => permanentDeleteNote(id)}
                    />
                  ) : (
                    <FolderCard
                      key={`trash-folder-${entry.item._id}`}
                      folder={entry.item as TrashFolder}
                      isActive={false}
                      isTrashView
                      onClick={() => { }}
                      onRestore={() => void restoreFolder(entry.item._id)}
                      onPermanentDelete={() => void permanentDeleteFolder(entry.item._id)}
                    />
                  )
                )
                : processedNotes.slice(0, renderLimit).map((note) => (
                    <NoteCard
                      key={note._id}
                      note={note}
                      isActive={noteId === note._id}
                      isTrashView={false}
                      isArchiveView={isArchiveRoute}
                      stableNow={stableNow}
                      onClick={() => handleNoteClick(note._id)}
                      onDelete={handleDeleteNote}
                      onRestore={handleRestoreStable}
                      onPermanentDelete={handlePermanentDeleteStable}
                      onTogglePin={handleTogglePinStable}
                      onToggleArchive={handleToggleArchiveStable}
                    />
                ))}
            </div>
          )}
        </div>
      </aside>

      <NoteDeleteDialog
        noteId={pendingDeleteNoteId}
        noteTitle={processedNotes.find((n) => n._id === pendingDeleteNoteId)?.title || "this note"}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDeleteNoteId(null)}
        isPending={isDeleteNotePending}
      />
    </>
  );
};

export default NotesListPanel;
