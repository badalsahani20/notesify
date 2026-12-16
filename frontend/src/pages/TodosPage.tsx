import React, { useCallback, useMemo, useRef, useState } from "react";
import { Calendar, Check, ListTodo, Plus, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import type { Todo, TodoPriority } from "@/api/todos";
import { useTodosQuery } from "@/hooks/todos/useTodosQuery";
import { usePullToRefresh } from "@/hooks/ui/usePullToRefresh";
import { PullToRefreshIndicator } from "@/components/ui/PullToRefreshIndicator";
import {
  useClearCompletedTodosMutation,
  useCreateTodoMutation,
  useDeleteTodoMutation,
  useUpdateTodoMutation,
} from "@/hooks/todos/useTodosMutation";
import { Button } from "@/components/ui/button";

type FilterStatus = "all" | "pending" | "completed";

const PRIORITY_STYLES: Record<TodoPriority, { label: string; dot: string; badge: string }> = {
  low: {
    label: "Low",
    dot: "bg-slate-400",
    badge: "text-[var(--muted-text)] bg-[var(--surface-ghost)] border-[var(--divider)]",
  },
  medium: {
    label: "Medium",
    dot: "bg-amber-400",
    badge: "text-amber-500 dark:text-amber-300 bg-amber-500/10 border-amber-500/25",
  },
  high: {
    label: "High",
    dot: "bg-rose-400",
    badge: "text-rose-500 dark:text-rose-300 bg-rose-500/10 border-rose-500/25",
  },
};

function formatDueDate(dueDate: string | null): { text: string; isOverdue: boolean } | null {
  if (!dueDate) return null;
  const date = new Date(dueDate);
  if (Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDay = new Date(date);
  dueDay.setHours(0, 0, 0, 0);

  return {
    text: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    isOverdue: dueDay.getTime() < today.getTime(),
  };
}

export const TodosPage: React.FC = () => {
  const { data: todos = [], isLoading } = useTodosQuery();
  const queryClient = useQueryClient();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const handlePullRefresh = useCallback(async () => {
    const { SyncService } = await import("@/services/SyncService");
    await SyncService.pullServerChanges();
    await queryClient.invalidateQueries({ queryKey: ["todos"] });
  }, [queryClient]);

  const { pullDistance, isRefreshing, isReady, touchHandlers } = usePullToRefresh({
    scrollRef: scrollContainerRef,
    onRefresh: handlePullRefresh,
  });
  const { mutate: createTodo, isPending: isCreating } = useCreateTodoMutation();
  const { mutate: updateTodo } = useUpdateTodoMutation();
  const { mutate: deleteTodo } = useDeleteTodoMutation();
  const { mutate: clearCompleted, isPending: isClearing } = useClearCompletedTodosMutation();

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TodoPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const pendingCount = useMemo(() => todos.filter((t) => !t.completed).length, [todos]);
  const completedCount = useMemo(() => todos.filter((t) => t.completed).length, [todos]);

  const filteredTodos = useMemo(() => {
    if (filter === "pending") return todos.filter((t) => !t.completed);
    if (filter === "completed") return todos.filter((t) => t.completed);
    return todos;
  }, [todos, filter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || isCreating) return;

    createTodo({
      title: trimmed,
      priority,
      dueDate: dueDate ? new Date(`${dueDate}T00:00:00`).toISOString() : null,
    });
    setTitle("");
    setDueDate("");
  };

  const startEdit = (todo: Todo) => {
    setEditingId(todo._id);
    setEditingTitle(todo.title);
  };

  const commitEdit = (todo: Todo) => {
    const trimmed = editingTitle.trim();
    setEditingId(null);
    if (!trimmed || trimmed === todo.title) return;
    updateTodo({ id: todo._id, updates: { title: trimmed } });
  };

  return (
    <div
      ref={scrollContainerRef}
      {...touchHandlers}
      className="h-full w-full overflow-y-auto overscroll-y-contain bg-transparent px-4 sm:px-8 py-6"
    >
      <div className="mx-auto max-w-3xl flex flex-col gap-5 pb-24 sm:pb-8">
        <PullToRefreshIndicator
          pullDistance={pullDistance}
          isRefreshing={isRefreshing}
          isReady={isReady}
        />
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-strong)]">
              Todos
            </h1>
            <p className="mt-0.5 text-xs text-[var(--muted-text)] tabular-nums">
              {pendingCount} pending · {completedCount} completed
            </p>
          </div>

          {completedCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isClearing}
              onClick={() => clearCompleted()}
              className="h-8 text-xs rounded-lg border-[var(--divider)] bg-[var(--surface-muted)] hover:bg-[var(--surface-ghost)] text-[var(--text-strong)] whitespace-nowrap"
            >
              Clear completed
            </Button>
          )}
        </div>

        {/* Quick-add form */}
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-3 flex flex-col gap-2.5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add a task..."
              maxLength={240}
              className="min-w-0 flex-1 bg-transparent px-1 py-1 text-base sm:text-sm text-[var(--text-strong)] placeholder:text-[var(--muted-text)] focus:outline-none"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!title.trim() || isCreating}
              className="h-8 px-3 rounded-lg bg-white text-zinc-950 font-semibold hover:bg-zinc-200 text-xs dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 shrink-0 whitespace-nowrap"
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--divider)]">
            <div className="flex items-center gap-1.5">
              {(["low", "medium", "high"] as TodoPriority[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriority(level)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap",
                    priority === level
                      ? PRIORITY_STYLES[level].badge
                      : "border-transparent text-[var(--muted-text)] hover:bg-[var(--surface-ghost)]"
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", PRIORITY_STYLES[level].dot)} />
                  {PRIORITY_STYLES[level].label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-text)] cursor-pointer">
              <Calendar size={13} className="shrink-0" />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                aria-label="Due date"
                className="bg-transparent text-xs text-[var(--text-main)] focus:outline-none cursor-pointer"
              />
            </label>
          </div>
        </form>

        {/* Filter tabs */}
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${todos.length})` },
              { id: "pending", label: `Pending (${pendingCount})` },
              { id: "completed", label: `Completed (${completedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap",
                filter === tab.id
                  ? "bg-[var(--surface-ghost)] text-[var(--text-strong)] border border-[var(--divider)]"
                  : "text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]/60 border border-transparent"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Todo list */}
        {isLoading ? (
          <div className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] p-8 text-center text-xs text-[var(--muted-text)]">
            Loading todos...
          </div>
        ) : filteredTodos.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--divider)] bg-[var(--surface-muted)] py-12 px-4 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-ghost)] border border-[var(--divider)] text-[var(--muted-text)]">
              <ListTodo size={18} />
            </div>
            <p className="text-sm font-medium text-[var(--text-strong)]">
              {filter === "completed"
                ? "No completed tasks"
                : filter === "pending"
                  ? "All caught up"
                  : "No tasks yet"}
            </p>
            <p className="text-xs text-[var(--muted-text)]">
              {filter === "all"
                ? "Add a task above—it works offline and syncs automatically."
                : "Switch filters or add a new task above."}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--divider)] bg-[var(--surface-muted)] divide-y divide-[var(--divider)] overflow-hidden">
            {filteredTodos.map((todo) => {
              const due = formatDueDate(todo.dueDate);
              const priorityInfo = PRIORITY_STYLES[todo.priority || "medium"];
              const isEditing = editingId === todo._id;

              return (
                <div
                  key={todo._id}
                  className="group flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-[var(--surface-ghost)]/60"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateTodo({ id: todo._id, updates: { completed: !todo.completed } })
                      }
                      aria-label={todo.completed ? `Mark "${todo.title}" pending` : `Complete "${todo.title}"`}
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
                        todo.completed
                          ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                          : "border-[var(--divider)] bg-transparent hover:border-[var(--accent-strong)]"
                      )}
                    >
                      {todo.completed && <Check size={13} strokeWidth={3} />}
                    </button>

                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={() => commitEdit(todo)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitEdit(todo);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          className="w-full bg-transparent text-base sm:text-sm font-medium text-[var(--text-strong)] focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(todo)}
                          className={cn(
                            "block w-full text-left text-sm font-medium truncate cursor-text",
                            todo.completed
                              ? "line-through text-[var(--muted-text)]"
                              : "text-[var(--text-strong)]"
                          )}
                          title="Click to edit"
                        >
                          {todo.title}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {due && (
                      <span
                        className={cn(
                          "hidden sm:inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium tabular-nums whitespace-nowrap",
                          !todo.completed && due.isOverdue
                            ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                            : "border-[var(--divider)] bg-[var(--surface-ghost)] text-[var(--muted-text)]"
                        )}
                      >
                        <Calendar size={11} />
                        {due.text}
                      </span>
                    )}

                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
                        priorityInfo.badge
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", priorityInfo.dot)} />
                      <span className="hidden sm:inline">{priorityInfo.label}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => deleteTodo(todo._id)}
                      aria-label={`Delete "${todo.title}"`}
                      className="sm:opacity-0 sm:group-hover:opacity-100 p-1.5 rounded-md text-[var(--muted-text)] hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default TodosPage;
