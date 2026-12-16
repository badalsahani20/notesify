import React from "react";
import type { Editor } from "@tiptap/react";
import {
  Archive,
  ChevronDown,
  ChevronLeft,
  Download,
  FileDown,
  FolderInput,
  Hash,
  Loader2,
  MoreHorizontal,
  Share2,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import type { Note } from "@/store/useNoteStore";
import { useFolderStore } from "@/store/useFolderStore";
import { useMoveNoteToFolderMutation } from "@/hooks/notes/useNotesMutations";
import { MAX_TAGS } from "@/utils/normalizeTags";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FolderMoveItems } from "./FolderMoveItems";

type EditorMoreMenuProps = {
  note: Note;
  editor: Editor | null;
  draftTitle: string;
  isMobile?: boolean;
  onOpenShare: () => void;
  onAddTag?: () => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
};

/**
 * Overflow menu in the editor header (Share, PDF export, Tags, Move to folder, Star, Archive).
 */
export const EditorMoreMenu = ({
  note,
  editor,
  draftTitle,
  isMobile,
  onOpenShare,
  onAddTag,
  onTogglePin,
  onToggleArchive,
}: EditorMoreMenuProps) => {
  const [isExportingPdf, setIsExportingPdf] = React.useState(false);
  const [exportProgressText, setExportProgressText] = React.useState("");
  const [isMobileMoveOpen, setIsMobileMoveOpen] = React.useState(false);
  const pendingAddTagRef = React.useRef(false);

  const { folders } = useFolderStore();
  const { mutate: moveNote, isPending: isMovingFolder } = useMoveNoteToFolderMutation();
  const currentFolderId = note?.folder ?? null;

  const handleSelectFolder = (targetFolderId: string | null) => {
    if (!note || note._id === "new") return;
    if (currentFolderId === targetFolderId) return;
    moveNote({ noteId: note._id, folderId: targetFolderId, version: note.version });
  };

  const handleExportPdf = async () => {
    if (isExportingPdf || !note) return;
    setIsExportingPdf(true);
    setExportProgressText("Preparing...");
    const toastId = toast.loading("Generating PDF...");

    try {
      const currentContent = editor ? editor.getHTML() : note.content || "";
      const currentTitle = draftTitle || note.title || "Untitled Note";

      // Loaded on demand: pulls in jspdf + html2canvas + mermaid (~4 MB).
      const { PdfExportService } = await import("@/services/pdf/PdfExportService");
      const result = await PdfExportService.exportNote(
        {
          title: currentTitle,
          content: currentContent,
          updatedAt: note.updatedAt,
        },
        {
          theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
          onProgress: (stage) => setExportProgressText(stage),
        }
      );

      if (result.diagnostics.missingImages.length > 0) {
        toast.warning(
          `PDF exported (${result.diagnostics.missingImages.length} image(s) unavailable offline)`,
          { id: toastId }
        );
      } else {
        toast.success("PDF exported successfully!", { id: toastId });
      }
    } catch (err: any) {
      console.error("PDF export error:", err);
      toast.error(err?.message || "Failed to export PDF", { id: toastId });
    } finally {
      setIsExportingPdf(false);
      setExportProgressText("");
    }
  };

  const handleDownloadMarkdown = async () => {
    if (!note) return;
    try {
      const currentContent = editor ? editor.getHTML() : note.content || "";
      const currentTitle = draftTitle || note.title || "Untitled Note";
      const { exportNoteAsMarkdown, showExportInFolder } = await import(
        "@/services/noteExportService"
      );
      const result = await exportNoteAsMarkdown(currentTitle, currentContent);

      if (!result.ok) {
        toast.error(result.error || "Failed to download Markdown");
        return;
      }

      if (result.platform === "desktop" && result.filePath) {
        toast.success(`Saved to Downloads/Notesify/${result.filename}`, {
          action: {
            label: "Show in folder",
            onClick: () => void showExportInFolder(result.filePath),
          },
        });
      } else if (result.platform === "mobile") {
        toast.success(`Saved to Documents/Notesify/${result.filename}`);
      } else {
        toast.success(`Downloaded ${result.filename}`);
      }
    } catch (err: any) {
      console.error("Markdown export error:", err);
      toast.error(err?.message || "Failed to download Markdown");
    }
  };

  return (
    <div>
      <DropdownMenu
        onOpenChange={(open) => {
          if (!open) setIsMobileMoveOpen(false);
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] active:bg-[var(--accent-soft)] transition-colors cursor-pointer"
            aria-label="More actions"
          >
            <MoreHorizontal size={16} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(e) => {
            if (pendingAddTagRef.current) {
              e.preventDefault();
              pendingAddTagRef.current = false;
              onAddTag?.();
            }
          }}
          className="w-52 max-h-72 overflow-y-auto custom-scrollbar bg-[var(--panel-bg-strong)] border-[var(--divider)] text-[var(--text-strong)] shadow-[0_8px_30px_rgba(0,0,0,0.25)]"
        >
          {isMobile && isMobileMoveOpen ? (
            <>
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  setIsMobileMoveOpen(false);
                }}
                className="cursor-pointer text-xs font-medium text-[var(--muted-text)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2"
              >
                <ChevronLeft size={14} />
                <span>Back</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[var(--divider)]" />
              <FolderMoveItems
                folders={folders}
                currentFolderId={currentFolderId}
                onSelectFolder={handleSelectFolder}
              />
            </>
          ) : (
            <>
              <DropdownMenuItem
                onSelect={onOpenShare}
                onClick={onOpenShare}
                className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2.5"
              >
                <Share2 size={14} className={note.isShared ? "text-[var(--accent-strong)]" : "opacity-40"} />
                {note.isShared ? "Sharing (on)" : "Share link"}
              </DropdownMenuItem>

              <DropdownMenuItem
                disabled={isExportingPdf}
                onSelect={(e) => {
                  e.preventDefault();
                  void handleExportPdf();
                }}
                className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2.5"
              >
                {isExportingPdf ? (
                  <Loader2 size={14} className="animate-spin text-[var(--accent-strong)] shrink-0" />
                ) : (
                  <FileDown size={14} className="opacity-60 shrink-0" />
                )}
                {isExportingPdf ? exportProgressText || "Exporting..." : "Export as PDF"}
              </DropdownMenuItem>

              <DropdownMenuItem
                onSelect={() => {
                  void handleDownloadMarkdown();
                }}
                className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2.5"
              >
                <Download size={14} className="opacity-60 shrink-0" />
                Download Markdown (.md)
              </DropdownMenuItem>

              <DropdownMenuSeparator className="bg-[var(--divider)]" />

              {onAddTag && note._id !== "new" && (
                <DropdownMenuItem
                  disabled={(note.tags?.length ?? 0) >= MAX_TAGS}
                  onSelect={() => {
                    pendingAddTagRef.current = true;
                  }}
                  className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2.5"
                >
                  <Hash size={14} className="opacity-60" />
                  Add tag
                </DropdownMenuItem>
              )}

              {note && note._id !== "new" && (
                isMobile ? (
                  <DropdownMenuItem
                    disabled={isMovingFolder}
                    onSelect={(e) => {
                      e.preventDefault();
                      setIsMobileMoveOpen(true);
                    }}
                    className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] justify-between gap-2.5"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <FolderInput size={14} className="opacity-60 shrink-0" />
                      <span className="truncate">Move to folder</span>
                    </span>
                    <ChevronDown size={13} className="opacity-50 -rotate-90 shrink-0" />
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger
                      disabled={isMovingFolder}
                      className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2.5"
                    >
                      <FolderInput size={14} className="opacity-60" />
                      <span className="truncate">Move to folder</span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-52 bg-[var(--panel-bg-strong)] border-[var(--divider)] text-[var(--text-strong)] shadow-[0_8px_30px_rgba(0,0,0,0.3)] max-h-64 overflow-y-auto custom-scrollbar">
                      <FolderMoveItems
                        folders={folders}
                        currentFolderId={currentFolderId}
                        onSelectFolder={handleSelectFolder}
                      />
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )
              )}

              <DropdownMenuItem
                onSelect={() => onTogglePin(note._id)}
                onClick={() => onTogglePin(note._id)}
                className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2.5"
              >
                <Star
                  size={14}
                  fill={note.pinned ? "currentColor" : "none"}
                  className={note.pinned ? "text-amber-400" : "opacity-40"}
                />
                {note.pinned ? "Starred" : "Star note"}
              </DropdownMenuItem>

              <DropdownMenuItem
                onSelect={() => onToggleArchive(note._id)}
                onClick={() => onToggleArchive(note._id)}
                className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] gap-2.5"
              >
                <Archive size={14} className={note.isArchived ? "text-[var(--accent-strong)]" : "opacity-40"} />
                {note.isArchived ? "Unarchive" : "Archive note"}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
