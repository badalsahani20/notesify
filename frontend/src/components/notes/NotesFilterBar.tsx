import { useLocation, useNavigate } from "react-router-dom";
import { Hash, ListTodo, Star } from "lucide-react";
import type { TagEntry } from "@/hooks/notes/useTagIndex";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NotesFilterBarProps {
  isFavoritesRoute: boolean;
  isRecentView: boolean;
  isTagsRoute: boolean;
  activeTag: string | null;
  folderId?: string;
  tagEntries: TagEntry[];
  onSelectRecent: () => void;
  onClearRecent: () => void;
  onResetSort: () => void;
}

const chipClass = (active: boolean) =>
  [
    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
    "border transition-colors touch-manipulation cursor-pointer",
    active
      ? "border-[color-mix(in_srgb,var(--accent-strong)_30%,var(--divider))] bg-[var(--surface-ghost)] text-[var(--text-strong)]"
      : "border-[var(--divider)] bg-transparent text-[var(--muted-text)] hover:bg-[var(--surface-ghost)] hover:text-[var(--text-strong)]",
  ].join(" ");

export const NotesFilterBar = ({
  isFavoritesRoute,
  isRecentView,
  isTagsRoute,
  activeTag,
  folderId,
  tagEntries,
  onSelectRecent,
  onClearRecent,
  onResetSort,
}: NotesFilterBarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isFoldersRoute = location.pathname.startsWith("/folders");
  const isTodosRoute = location.pathname.startsWith("/todos");

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 pb-2.5">
      <button
        type="button"
        onClick={() => {
          onClearRecent();
          navigate(isFavoritesRoute ? "/" : "/favorites");
        }}
        className={chipClass(isFavoritesRoute)}
      >
        <Star
          size={12}
          className={isFavoritesRoute ? "text-amber-400" : "text-amber-400/80"}
          fill={isFavoritesRoute ? "currentColor" : "none"}
        />
        <span>Favorites</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onClearRecent();
          onResetSort();
          navigate("/");
        }}
        className={chipClass(
          !isFavoritesRoute && !isRecentView && !isTagsRoute && !folderId && !isFoldersRoute && !isTodosRoute
        )}
      >
        <span>All Notes</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onSelectRecent();
          onResetSort();
          navigate("/");
        }}
        className={chipClass(
          isRecentView && !isFavoritesRoute && !isTagsRoute && !folderId && !isFoldersRoute && !isTodosRoute
        )}
      >
        <span>Recent</span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={chipClass(isTagsRoute)}>
            <Hash size={12} className="opacity-70" />
            <span>{isTagsRoute && activeTag ? activeTag : "Tags"}</span>
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="start"
          className="w-52 max-h-64 overflow-y-auto custom-scrollbar bg-[var(--panel-bg-strong)] border-[var(--divider)] text-[var(--text-strong)] shadow-[0_8px_30px_rgba(0,0,0,0.25)]"
        >
          {isTagsRoute && (
            <>
              <DropdownMenuItem
                className="cursor-pointer text-xs text-[var(--muted-text)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)]"
                onSelect={() => {
                  onClearRecent();
                  navigate("/");
                }}
              >
                Clear tag filter
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[var(--divider)]" />
            </>
          )}

          {tagEntries.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-[var(--muted-text)]">No tags yet</div>
          ) : (
            tagEntries.map(({ tag, count }) => (
              <DropdownMenuItem
                key={tag}
                onSelect={() => {
                  onClearRecent();
                  navigate(`/tags/${encodeURIComponent(tag)}`);
                }}
                className="cursor-pointer flex items-center justify-between text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)]"
              >
                <span className="truncate">#{tag}</span>
                <span className="ml-2 shrink-0 text-[11px] tabular-nums text-[var(--muted-text)]">
                  {count}
                </span>
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <button
        type="button"
        onClick={() => {
          onClearRecent();
          navigate("/folders");
        }}
        className={chipClass(isFoldersRoute)}
      >
        <span>Notebooks</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onClearRecent();
          navigate("/todos");
        }}
        className={chipClass(isTodosRoute)}
      >
        <ListTodo size={12} className="opacity-75" />
        <span>Todos</span>
      </button>
    </div>
  );
};
