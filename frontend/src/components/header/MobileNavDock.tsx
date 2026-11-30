/* Hallmark · component: mobile-nav-dock · genre: editorial-minimal · theme: app-tokens
 * states: default · hover · focus-visible · active
 * mobile: slim horizontal pills · safe-area-inset-bottom · touch-manipulation
 */
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { FileText, Folder, Plus } from "lucide-react";

export const MobileNavDock = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { folderId } = useParams();

  const isNotebooks = location.pathname.startsWith("/folders");
  const isNotes = !isNotebooks && !location.pathname.startsWith("/chat");

  const handleOpenIris = () => {
    const lastSession = sessionStorage.getItem("notesify_last_chat_session");
    navigate(lastSession ? `/chat/${lastSession}` : "/chat");
  };

  const handleCreateNote = () => {
    const basePath = folderId ? `/folders/${folderId}/note/new` : "/note/new";
    navigate(`${basePath}${location.search}`);
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none"
    >
      <div
        className={[
          "pointer-events-auto flex items-center gap-1 rounded-full p-1",
          "bg-[var(--panel-bg-strong)] border border-[var(--divider)]",
          "shadow-[0_10px_28px_rgba(0,0,0,0.35)]",
        ].join(" ")}
      >
        {/* Notes */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className={[
            "inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 h-9",
            "text-xs font-medium transition-all active:scale-95 touch-manipulation cursor-pointer",
            "focus-visible:outline-2 focus-visible:outline-[var(--accent-strong)]",
            isNotes
              ? "bg-[var(--text-strong)] text-[var(--window-bg)] shadow-sm"
              : "text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]",
          ].join(" ")}
          aria-current={isNotes ? "page" : undefined}
        >
          <FileText size={14} strokeWidth={2} aria-hidden="true" />
          <span>Notes</span>
        </button>

        {/* Notebooks */}
        <button
          type="button"
          onClick={() => navigate("/folders")}
          className={[
            "inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 h-9",
            "text-xs font-medium transition-all active:scale-95 touch-manipulation cursor-pointer",
            "focus-visible:outline-2 focus-visible:outline-[var(--accent-strong)]",
            isNotebooks
              ? "bg-[var(--text-strong)] text-[var(--window-bg)] shadow-sm"
              : "text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]",
          ].join(" ")}
          aria-current={isNotebooks ? "page" : undefined}
        >
          <Folder size={14} strokeWidth={2} aria-hidden="true" />
          <span>Notebooks</span>
        </button>

        {/* Iris Orb */}
        <button
          type="button"
          onClick={handleOpenIris}
          aria-label="Ask Iris"
          title="Ask Iris"
          className={[
            "relative mx-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
            "bg-[var(--surface-ghost)] border border-[var(--divider)]",
            "transition-transform active:scale-90 hover:scale-105 touch-manipulation cursor-pointer",
            "focus-visible:outline-2 focus-visible:outline-[var(--accent-strong)]",
          ].join(" ")}
        >
          <div className="iris-orb" aria-hidden="true" />
        </button>

        {/* Quick New Note */}
        <button
          type="button"
          onClick={handleCreateNote}
          aria-label="Create new note"
          title="Create new note"
          className={[
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
            "bg-[var(--surface-ghost)] border border-[var(--divider)] text-[var(--text-strong)]",
            "hover:bg-[var(--accent-soft)] active:scale-90 transition-all touch-manipulation cursor-pointer",
            "focus-visible:outline-2 focus-visible:outline-[var(--accent-strong)]",
          ].join(" ")}
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};
