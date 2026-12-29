import { memo, useState, useMemo, useRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { mobileDrawerVariants, mobileBackdropVariants } from "@/lib/drawerAnimation";
import {
  SquarePen,
  Search,
  PanelLeft,
  X,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { TypewriterText } from "@/components/ui/typewriter-text";

interface GlobalChatSidebarProps {
  isMobile: boolean;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  sessions: any[];
  sessionsLoading: boolean;
  sessionsLoadingMore: boolean;
  sessionsHasMore: boolean;
  activeSessionId: string | null;
  loadSession: (id: string) => void;
  loadMoreSessions: () => void;
  deleteSession: (id: string) => Promise<void>;
  startNewChat: () => void;
}

export const GlobalChatSidebar = memo(({
  isMobile,
  sidebarOpen,
  setSidebarOpen,
  sessions,
  sessionsLoading,
  sessionsLoadingMore,
  sessionsHasMore,
  activeSessionId,
  loadSession,
  loadMoreSessions,
  deleteSession,
  startNewChat,
}: GlobalChatSidebarProps) => {
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

  // Desktop sidebar resizable width (in px), persisted to localStorage
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    if (typeof window === "undefined") return 260;
    const saved = localStorage.getItem("notesify_chat_sidebar_width");
    const num = saved ? parseInt(saved, 10) : 260;
    return isNaN(num) || num < 220 || num > 460 ? 260 : num;
  });
  const [isResizing, setIsResizing] = useState(false);
  const isDraggingRef = useRef(false);

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    setIsResizing(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const maxWidth = Math.min(window.innerWidth * 0.45, 460);
      const newWidth = Math.min(Math.max(moveEvent.clientX, 220), maxWidth);
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsResizing(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      setSidebarWidth((w) => {
        try {
          localStorage.setItem("notesify_chat_sidebar_width", String(w));
        } catch {}
        return w;
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const filteredSessions = useMemo(() => {
    if (!searchQuery.trim()) return sessions;
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => s.title?.toLowerCase().includes(q));
  }, [sessions, searchQuery]);

  const sidebarContent = (
    <div
      style={
        !isMobile
          ? {
              width: `${sidebarWidth}px`,
              minWidth: `${sidebarWidth}px`,
            }
          : undefined
      }
      className="gc-sidebar-inner flex flex-col h-full bg-[var(--surface-muted)] dark:bg-[#09090b] text-[var(--text-strong)] select-none"
    >
          {/* Top Header: Brand + Search & Sidebar collapse icons.
              Rows line up with the far-left activity rail (38px rows, 8px gap). */}
          <div className="flex h-[38px] mt-4 shrink-0 items-center justify-between px-3">
            <span className="font-semibold text-[17px] text-[var(--text-strong)] tracking-tight">
              Iris
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowSearch((prev) => !prev);
                  if (showSearch) setSearchQuery("");
                }}
                className="p-1.5 rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
                title="Search chats"
              >
                <Search size={16} />
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
                title="Close sidebar"
              >
                <PanelLeft size={16} />
              </button>
            </div>
          </div>

          {/* Search Input (conditionally visible or toggleable) */}
          {showSearch && (
            <div className="px-3 pt-2 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="relative flex items-center w-full">
                <Search
                  size={13}
                  className="absolute left-2.5 text-[var(--muted-text)] pointer-events-none"
                />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats..."
                  className="w-full bg-[var(--surface-ghost)] border border-[var(--divider)] rounded-lg pl-8 pr-7 py-1.5 text-xs text-[var(--text-strong)] placeholder:text-[var(--muted-text)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-strong)]/40 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 text-[var(--muted-text)] hover:text-[var(--text-strong)] cursor-pointer"
                    title="Clear search"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Navigation Action: New chat */}
          <div className="px-3 mt-2 shrink-0">
            <button
              type="button"
              onClick={startNewChat}
              className="w-full h-[38px] flex items-center gap-3 px-3 rounded-[10px] text-[14px] font-normal text-[var(--text-main)] hover:bg-[var(--surface-ghost)] hover:text-[var(--text-strong)] transition-colors cursor-pointer text-left group"
              title="New chat"
            >
              <SquarePen
                size={16}
                className="text-[var(--muted-text)] group-hover:text-[var(--text-strong)] transition-colors shrink-0"
              />
              <span>New chat</span>
            </button>
          </div>

          {/* Section Header */}
          <div className="px-3 mt-2 h-[38px] shrink-0 flex items-center text-[12px] font-medium text-[var(--muted-text)] select-none">
            {searchQuery.trim() ? "Search results" : "Recents"}
          </div>

          {/* Chat History List */}
          <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5 no-scrollbar">
            {sessionsLoading && sessions.length === 0 ? (
              <div className="space-y-1.5 px-1 py-1">
                {[...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="h-8 bg-[var(--surface-ghost)] rounded-lg animate-pulse"
                  />
                ))}
              </div>
            ) : filteredSessions.length === 0 ? (
              <p className="text-xs text-[var(--muted-text)] text-center py-8 font-normal">
                {searchQuery ? "No matching chats" : "No conversations yet"}
              </p>
            ) : (
              <>
                {filteredSessions.map((session) => {
                const isActive = activeSessionId === session._id;
                const cleanTitle = session.title
                  ? session.title
                      .replace(/^(user|assistant|system|iris)\s*:\s*/gi, "")
                      .trim() || "Untitled chat"
                  : "Untitled chat";

                  return (
                    <div key={session._id} className="relative group">
                      <button
                        onClick={() => {
                          setOpenMenuId(null);
                          loadSession(session._id);
                          if (isMobile) setSidebarOpen(false);
                        }}
                        className={cn(
                          "w-full text-left flex items-center justify-between gap-2 px-3 py-2 pr-10 rounded-lg text-[13.5px] font-normal transition-colors cursor-pointer group relative",
                          isActive
                            ? "bg-[var(--surface-ghost)] text-[var(--text-strong)] font-medium"
                            : "text-[var(--text-main)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]/70"
                        )}
                        title={cleanTitle}
                      >
                        <TypewriterText
                          text={cleanTitle}
                          className="line-clamp-2 break-words leading-snug flex-1 min-w-0"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`Actions for ${cleanTitle}`}
                        aria-expanded={openMenuId === session._id}
                        disabled={deletingSessionId === session._id}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenMenuId((current) => current === session._id ? null : session._id);
                        }}
                        className={cn(
                          "gc-session-actions absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-[var(--surface-ghost)] text-[var(--muted-text)] hover:text-[var(--text-strong)] transition-opacity cursor-pointer",
                          openMenuId === session._id || isActive
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                        )}
                      >
                        <MoreHorizontal size={14} />
                      </button>
                      {openMenuId === session._id && (
                        <div className="absolute right-2 top-[calc(100%-0.2rem)] z-20 min-w-32 rounded-lg border border-[var(--divider)] bg-[var(--panel-bg-strong)] p-1 shadow-xl">
                          <button
                            type="button"
                            disabled={deletingSessionId === session._id}
                            onClick={async (event) => {
                              event.stopPropagation();
                              const confirmed = window.confirm(`Delete “${cleanTitle}”?`);
                              if (!confirmed) return;

                              setDeletingSessionId(session._id);
                              await deleteSession(session._id);
                              setDeletingSessionId(null);
                              setOpenMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-rose-500 dark:text-red-300 hover:bg-rose-500/10 disabled:opacity-60"
                          >
                            <Trash2 size={13} />
                            {deletingSessionId === session._id ? "Deleting…" : "Delete chat"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {sessionsHasMore && (
                  <button
                    type="button"
                    onClick={loadMoreSessions}
                    disabled={sessionsLoadingMore}
                    className="w-full px-3 py-2.5 mt-1 text-xs text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] rounded-lg transition-colors disabled:opacity-60"
                  >
                    {sessionsLoadingMore ? "Loading older chats…" : "Load older chats"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      );

  return (
    <>
      {/* Mobile backdrop overlay */}
      {isMobile && (
        <motion.div
          key="gc-sidebar-backdrop"
          className="gc-sidebar-backdrop"
          variants={mobileBackdropVariants}
          initial={sidebarOpen ? "closed" : false}
          animate={sidebarOpen ? "open" : "closed"}
          style={{ pointerEvents: sidebarOpen ? "auto" : "none" }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {isMobile ? (
        <motion.aside
          key="gc-sidebar-mobile-panel"
          variants={mobileDrawerVariants}
          initial={sidebarOpen ? "closed" : false}
          animate={sidebarOpen ? "open" : "closed"}
          style={{ pointerEvents: sidebarOpen ? "auto" : "none" }}
          className={cn(
            "gc-sidebar",
            "gc-sidebar-mobile",
            "gc-sidebar-expanded"
          )}
        >
          {sidebarContent}
        </motion.aside>
      ) : (
        <aside
          style={{ width: sidebarOpen ? `${sidebarWidth}px` : 0 }}
          className={cn(
            "gc-sidebar",
            isResizing && "gc-sidebar-resizing",
            sidebarOpen ? "gc-sidebar-expanded" : "gc-sidebar-collapsed"
          )}
        >
          {sidebarContent}

          {/* Desktop Resize Drag Handle on the right border */}
          {sidebarOpen && (
            <div
              onMouseDown={handleResizeMouseDown}
              className="absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize hover:bg-white/20 active:bg-white/40 transition-colors z-40 select-none"
              title="Drag to resize sidebar"
            />
          )}
        </aside>
      )}
    </>
  );
});
