import React from "react";
import type { Editor } from "@tiptap/react";
import { BookOpen, ChevronLeft, Loader2, Share2, Star } from "lucide-react";
import { useLocation } from "react-router-dom";
import type { AiAction } from "@/components/ai/types";
import { EditorStats } from "./EditorStats";
import { ShareModal } from "./ShareModal";
import { NoteQuickSwitcher } from "./header/NoteQuickSwitcher";
import { EditorMoreMenu } from "./header/EditorMoreMenu";
import type { Note } from "@/store/useNoteStore";
import type { Folder } from "@/store/useFolderStore";
import { getFolderColor } from "@/utils/folderColors";
import { isDesktopApp } from "@/lib/desktop";

type EditorHeaderProps = {
  note: Note;
  /** Found folder for the note (if any), strictly for displaying its name */
  folder?: Folder;
  folderLabel?: string;
  editor: Editor | null;
  /** The controlled text input value for the title */
  draftTitle: string;
  onDraftTitleChange: (title: string) => void;
  /** Called on blur to commit the title if changed */
  onCommitTitle: () => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onAskAi?: () => void;
  onAskAiHover?: () => void;
  isAiOpen?: boolean;
  onStudy?: () => void;
  isStudyOpen?: boolean;
  isMobile?: boolean;
  isSaving?: boolean;
  loadingAction?: AiAction | null;
  onRunAction?: (action: AiAction) => Promise<void>;
  onClose?: () => void;
  onAddTag?: () => void;
};

/**
 * Top header of the note editor page.
 * Desktop: shows breadcrumb, title, quick switcher, and primary actions inline.
 * Mobile: collapses secondary actions into EditorMoreMenu.
 */
const EditorHeader = ({
  note,
  folder,
  folderLabel,
  editor,
  draftTitle,
  onDraftTitleChange,
  onCommitTitle,
  onTogglePin,
  onToggleArchive,
  onAskAi,
  onAskAiHover,
  isAiOpen,
  onStudy,
  isStudyOpen,
  isMobile,
  isSaving,
  loadingAction,
  onClose,
  onAddTag,
}: EditorHeaderProps) => {
  const [isShareOpen, setIsShareOpen] = React.useState(false);

  const location = useLocation();
  const focus = new URLSearchParams(location.search).get("focus");
  const isFocusMode = focus === "1" || focus === "2";
  const needsDesktopTitlebarPadding = isDesktopApp() && isFocusMode;

  const activeNoteId = note?._id ?? null;
  const currentFolderId = note?.folder ?? null;
  const currentFolderName = folderLabel ?? folder?.name ?? (currentFolderId ? "Folder" : "All Notes");

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      window.history.back();
    }
  };

  return (
    <div
      className={`desktop-editor-header ${needsDesktopTitlebarPadding && !isAiOpen ? "is-desktop-app" : ""}`}
      style={needsDesktopTitlebarPadding && !isAiOpen ? { paddingRight: "clamp(140px, 9.5rem, 160px)" } : undefined}
    >
      <div className="editor-title-row">
        <div className="flex flex-1 items-center min-w-0 gap-1 sm:gap-1.5 group/title-switcher">
          <button
            type="button"
            onClick={handleClose}
            className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center -ml-1 rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] active:bg-[var(--accent-soft)] transition-colors cursor-pointer shrink-0"
            aria-label={folder ? `Back to ${folder.name}` : "Close note"}
            title={folder ? `Back to ${folder.name}` : "Close note"}
          >
            <ChevronLeft size={18} />
          </button>

          {folder && (
            <div className="hidden md:inline-flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer whitespace-nowrap"
                title={`Open ${folder.name}`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: getFolderColor(folder.color) }}
                />
                <span className="max-w-[140px] truncate">{folder.name}</span>
              </button>
              <span className="text-xs text-[var(--muted-text)] opacity-40 select-none">/</span>
            </div>
          )}

          <input
            className="editor-title-input min-w-0 flex-1 rounded-md px-1.5 py-1 focus:bg-[var(--surface-ghost)]/60 transition-colors"
            value={draftTitle}
            placeholder="Untitled Note"
            onChange={(e) => onDraftTitleChange(e.target.value)}
            onBlur={onCommitTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                (e.currentTarget as HTMLInputElement).blur();
              }
            }}
          />

          <NoteQuickSwitcher
            activeNoteId={activeNoteId}
            activeNoteTitle={note?.title}
            draftTitle={draftTitle}
            currentFolderId={currentFolderId}
            currentFolderName={currentFolderName}
          />
        </div>

        <div className="editor-meta-stack">
          <EditorStats editor={editor} isSaving={isSaving} variant="sync-only" />

          {note && note._id !== "new" && (
            <>
              <button
                type="button"
                onClick={() => onTogglePin(note._id)}
                className={`hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  note.pinned
                    ? "text-amber-400 bg-amber-500/10 hover:bg-amber-500/15"
                    : "text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]"
                }`}
                aria-label={note.pinned ? "Unstar note" : "Star note"}
                title={note.pinned ? "Starred" : "Star note"}
              >
                <Star size={15} fill={note.pinned ? "currentColor" : "none"} />
              </button>
              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                className={`hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  note.isShared
                    ? "text-[var(--accent-strong)] bg-[var(--accent-soft)]"
                    : "text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]"
                }`}
                aria-label={note.isShared ? "Sharing settings" : "Share note"}
                title={note.isShared ? "Sharing (on)" : "Share link"}
              >
                <Share2 size={15} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onStudy}
            className={`h-8 px-2.5 text-[0.78rem] font-medium rounded-lg inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
              isStudyOpen
                ? "bg-emerald-500/20 text-emerald-300 dark:text-emerald-300 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                : "bg-emerald-500/10 hover:bg-emerald-500/18 text-[var(--text-strong)] border border-emerald-500/20 hover:border-emerald-500/35"
            }`}
            aria-label="Toggle Study Mode"
            id="study-mode-btn"
          >
            <BookOpen size={13} className="shrink-0" />
            <span className="hidden sm:inline">Study</span>
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={onAskAi}
              onMouseEnter={onAskAiHover}
              onFocus={onAskAiHover}
              className={`h-8 px-2.5 text-[0.78rem] font-medium rounded-lg inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                isAiOpen
                  ? "bg-gradient-to-r from-violet-600/30 via-indigo-600/30 to-purple-600/30 text-violet-200 dark:text-violet-100 border border-violet-400/50 shadow-[0_0_14px_rgba(139,92,246,0.3)]"
                  : "bg-gradient-to-r from-violet-500/10 via-indigo-500/10 to-purple-500/10 hover:from-violet-500/18 hover:via-indigo-500/18 hover:to-purple-500/18 text-violet-600 dark:text-violet-300 border border-violet-500/25 hover:border-violet-500/45 shadow-[0_2px_8px_rgba(139,92,246,0.08)]"
              }`}
              aria-label="Toggle Iris AI Assistant"
              title={`Iris AI (${typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform) ? "⌘J" : "Ctrl+J"})`}
            >
              {loadingAction ? (
                <Loader2 size={13} className="animate-spin text-violet-500 dark:text-violet-300" />
              ) : (
                <div className="iris-orb shrink-0" style={{ width: "12px", height: "12px", borderWidth: "1px", boxShadow: "none" }} />
              )}
              <span className="hidden sm:inline">{loadingAction ? "Thinking..." : "Iris"}</span>
            </button>
          )}

          <EditorMoreMenu
            note={note}
            editor={editor}
            draftTitle={draftTitle}
            isMobile={isMobile}
            onOpenShare={() => setIsShareOpen(true)}
            onAddTag={onAddTag}
            onTogglePin={onTogglePin}
            onToggleArchive={onToggleArchive}
          />
        </div>
      </div>

      <ShareModal
        note={note}
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
      />
    </div>
  );
};

export default React.memo(EditorHeader);
