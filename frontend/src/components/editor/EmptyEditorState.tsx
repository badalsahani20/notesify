import { useMemo, useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { IconPlus, IconFolder, IconFileText, IconClock, IconUpload } from "@tabler/icons-react";
import { ArrowRight, Check, ListTodo, Plus } from "lucide-react";
import { useNotesQuery } from "@/hooks/notes/useNotesQuery";
import { useImportNotes } from "@/hooks/notes/useImportNotes";
import { useTodosQuery } from "@/hooks/todos/useTodosQuery";
import { useCreateTodoMutation, useUpdateTodoMutation } from "@/hooks/todos/useTodosMutation";
import { useFolderStore } from "@/store/useFolderStore";
import type { Note } from "@/store/useNoteStore";
import { getRelativeUpdatedLabel } from "@/utils/getRelativeUpdatedLabel";
import { getFolderIcon } from "@/utils/getFolderIcons";
import { getFolderColor } from "@/utils/folderColors";
import { NoteEditorSkeleton } from "@/components/ui/noteEditorSkeleton";

const EmptyEditorState = () => {
  const { folderId } = useParams<{ folderId?: string }>();
  const navigate = useNavigate();
  const { data: notes = [], isLoading } = useNotesQuery();
  const { importFiles: handleImportFiles, isImporting } = useImportNotes(folderId);
  const { data: todos = [] } = useTodosQuery();
  const { mutate: createTodo, isPending: isCreatingTodo } = useCreateTodoMutation();
  const { mutate: updateTodo } = useUpdateTodoMutation();
  const { folders } = useFolderStore();

  const [stableNow, setStableNow] = useState(Date.now());
  const [quickTodoTitle, setQuickTodoTitle] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pendingTodos = useMemo(
    () => todos.filter((t) => !t.completed).slice(0, 4),
    [todos]
  );

  const handleQuickAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTodoTitle.trim();
    if (!trimmed || isCreatingTodo) return;
    createTodo({ title: trimmed });
    setQuickTodoTitle("");
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setStableNow(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const currentFolder = useMemo(
    () => (folderId ? folders.find((f) => f._id === folderId) : null),
    [folders, folderId]
  );

  const folderNotes = useMemo(
    () => (folderId ? notes.filter((n) => !n.isDeleted && !n.isArchived && n.folder === folderId) : []),
    [notes, folderId]
  );

  const isFolderRoute = Boolean(folderId);
  const isEmptyFolder = isFolderRoute && currentFolder && folderNotes.length === 0;

  // Effective access time for recent notes sorting
  const getEffectiveTime = (n: Note) => new Date(n.lastAccessedAt || n.updatedAt).getTime();

  const candidateNotes = useMemo(() => {
    if (isFolderRoute) return folderNotes;
    return notes.filter((n) => !n.isDeleted && !n.isArchived);
  }, [isFolderRoute, folderNotes, notes]);

  const recentNotes = useMemo(
    () =>
      [...candidateNotes]
        .sort((a, b) => getEffectiveTime(b) - getEffectiveTime(a))
        .slice(0, 4),
    [candidateNotes]
  );

  const folderMap = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f) => map.set(f._id, f.name));
    return map;
  }, [folders]);

  const handleCreateNote = () => {
    navigate(folderId ? `/folders/${folderId}/note/new` : `/note/new`);
  };

  const handleSelectNote = (note: Note) => {
    if (note.folder) {
      navigate(`/folders/${note.folder}/note/${note._id}`);
    } else {
      navigate(`/note/${note._id}`);
    }
  };

  if (isLoading) {
    return <NoteEditorSkeleton />;
  }

  const FolderIconComponent = currentFolder ? getFolderIcon(currentFolder.name) : IconFolder;

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-y-auto custom-scrollbar bg-[var(--window-bg)]">
      <div className="flex flex-1 flex-col items-center justify-center p-6 md:p-12 text-center max-w-3xl mx-auto w-full my-auto">
        {/* Badge / Indicator */}
        <div className="mb-4 flex items-center justify-center">
          {isEmptyFolder ? (
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 shadow-lg"
              style={{
                backgroundColor: `${getFolderColor(currentFolder?.color)}22`,
                color: getFolderColor(currentFolder?.color),
              }}
            >
              <FolderIconComponent size={24} stroke={2} />
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--divider)] bg-[var(--surface-ghost)] text-xs font-semibold text-[var(--text-strong)] shadow-sm">
              <div className="iris-orb shrink-0" style={{ width: "12px", height: "12px", borderWidth: "1px", boxShadow: "none" }} />
              <span>Workspace</span>
            </div>
          )}
        </div>

        {/* Hero Title & Subtitle */}
        <h2 className="text-3xl md:text-4xl font-bold tracking-[-0.02em] text-[var(--text-strong)]">
          {isEmptyFolder ? currentFolder?.name || "Folder" : "What are you working on?"}
        </h2>
        <p className="mt-2 text-sm md:text-base text-[var(--muted-text)] max-w-md">
          {isEmptyFolder
            ? "This folder doesn't have any notes yet."
            : "Pick up where you left off, or start something new."}
        </p>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 w-full max-w-sm">
          <button
            type="button"
            onClick={handleCreateNote}
            className="ignite-button !bg-white !text-zinc-950 font-semibold border-white/20 hover:!bg-zinc-200 flex-1 justify-center min-w-[140px] shadow-sm transition-all"
          >
            <IconPlus size={18} stroke={2} className="text-zinc-950" />
            <span className="text-zinc-950 font-semibold">New Note</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,.html,.htm"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void handleImportFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />

          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] hover:border-[var(--accent-strong)]/40 dark:bg-white dark:text-zinc-950 dark:border-white/20 dark:hover:bg-zinc-200 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 text-xs font-medium cursor-pointer shadow-sm hover:shadow-md min-w-[140px] flex-1 disabled:opacity-50"
          >
            <IconUpload size={17} stroke={2} className="text-[var(--muted-text)] dark:text-zinc-950" />
            <span>{isImporting ? "Importing..." : "Import notes"}</span>
          </button>
        </div>

        {/* Recent Notes Section */}
        {!isEmptyFolder && recentNotes.length > 0 && (
          <div className="mt-12 w-full text-left">
            <div className="flex items-center gap-2 mb-3 px-1 text-xs font-semibold text-[var(--muted-text)] uppercase tracking-wider">
              <IconClock size={15} stroke={2} />
              <span>{isFolderRoute ? "Recent notes in folder" : "Recently opened"}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              {recentNotes.map((note) => {
                const folderName = note.folder ? folderMap.get(note.folder) : null;
                return (
                  <button
                    key={note._id}
                    type="button"
                    onClick={() => handleSelectNote(note)}
                    className="group flex flex-col justify-between p-3.5 rounded-xl border border-[var(--divider)] bg-[var(--note-surface)] hover:bg-[var(--note-surface-hover)] hover:border-[var(--border-strong)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 ease-out text-left shadow-sm hover:shadow-md cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex items-center gap-2 min-w-0">
                        <IconFileText size={18} stroke={2} className="text-[var(--muted-text)] shrink-0 transition-colors duration-200 group-hover:text-[var(--text-strong)]" />
                        <h4 className="font-semibold text-sm text-[var(--text-strong)] truncate leading-tight">
                          {note.title || "Untitled Note"}
                        </h4>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-[var(--muted-text)] w-full">
                      <span>{getRelativeUpdatedLabel(note.updatedAt, stableNow)}</span>
                      {folderName && !isFolderRoute && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[var(--surface-ghost)] border border-[var(--divider)] text-[var(--muted-text)] truncate max-w-[120px]">
                          {folderName}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Up Next / Quick Todos Section */}
        {!isEmptyFolder && (
          <div className="mt-8 w-full text-left">
            <div className="flex items-center justify-between gap-2 mb-3 px-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--muted-text)] uppercase tracking-wider">
                <ListTodo size={15} />
                <span>Up Next</span>
              </div>
              {pendingTodos.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate("/todos")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted-text)] hover:text-[var(--text-strong)] transition-colors cursor-pointer"
                >
                  <span>View all</span>
                  <ArrowRight size={12} />
                </button>
              )}
            </div>

            {pendingTodos.length > 0 ? (
              <div className="rounded-xl border border-[var(--divider)] bg-[var(--note-surface)] divide-y divide-[var(--divider)] overflow-hidden">
                {pendingTodos.map((todo) => (
                  <div
                    key={todo._id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[var(--note-surface-hover)] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateTodo({ id: todo._id, updates: { completed: true } })
                        }
                        aria-label={`Complete "${todo.title}"`}
                        className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border border-[var(--divider)] hover:border-[var(--accent-strong)] transition-colors cursor-pointer"
                      >
                        <Check size={11} className="opacity-0 hover:opacity-50" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate("/todos")}
                        className="min-w-0 flex-1 text-left text-sm text-[var(--text-strong)] truncate cursor-pointer"
                      >
                        {todo.title}
                      </button>
                    </div>
                    <span
                      className={
                        todo.priority === "high"
                          ? "h-2 w-2 rounded-full bg-rose-400 shrink-0"
                          : todo.priority === "low"
                            ? "h-2 w-2 rounded-full bg-slate-400 shrink-0"
                            : "h-2 w-2 rounded-full bg-amber-400 shrink-0"
                      }
                      title={`Priority: ${todo.priority}`}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <form
                onSubmit={handleQuickAddTodo}
                className="flex items-center gap-2 rounded-xl border border-dashed border-[var(--divider)] bg-[var(--note-surface)] px-3.5 py-2.5"
              >
                <input
                  type="text"
                  value={quickTodoTitle}
                  onChange={(e) => setQuickTodoTitle(e.target.value)}
                  placeholder="Create a todo..."
                  maxLength={240}
                  className="min-w-0 flex-1 bg-transparent text-base sm:text-sm text-[var(--text-strong)] placeholder:text-[var(--muted-text)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!quickTodoTitle.trim() || isCreatingTodo}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-ghost)] border border-[var(--divider)] px-2.5 py-1 text-xs font-medium text-[var(--text-strong)] hover:bg-[var(--note-surface-hover)] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <Plus size={13} />
                  <span>Add</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default EmptyEditorState;
