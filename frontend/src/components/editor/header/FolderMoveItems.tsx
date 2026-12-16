import { Check, FileText } from "lucide-react";
import type { Folder } from "@/store/useFolderStore";
import { getFolderIcon } from "@/utils/getFolderIcons";
import { getFolderColor } from "@/utils/folderColors";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

type FolderMoveItemsProps = {
  folders: Folder[];
  currentFolderId: string | null;
  onSelectFolder: (targetFolderId: string | null) => void;
};

/**
 * Shared folder-picker items used by both mobile drill-down and desktop submenu.
 */
export const FolderMoveItems = ({
  folders,
  currentFolderId,
  onSelectFolder,
}: FolderMoveItemsProps) => (
  <>
    <DropdownMenuItem
      onSelect={() => onSelectFolder(null)}
      className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] flex items-center justify-between gap-2"
    >
      <div className="flex items-center gap-2 truncate">
        <FileText size={14} className="opacity-60 shrink-0" />
        <span className="truncate">All Notes</span>
      </div>
      {!currentFolderId && <Check size={14} className="text-[var(--accent-strong)] shrink-0" />}
    </DropdownMenuItem>
    <DropdownMenuSeparator className="bg-[var(--divider)]" />
    {folders.map((f) => {
      const Icon = getFolderIcon(f.name);
      const isSelected = currentFolderId === f._id;
      return (
        <DropdownMenuItem
          key={f._id}
          onSelect={() => onSelectFolder(f._id)}
          className="cursor-pointer text-[13px] text-[var(--text-main)] focus:bg-[var(--surface-ghost)] focus:text-[var(--text-strong)] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 truncate">
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/10"
              style={{
                backgroundColor: `${getFolderColor(f.color)}22`,
                color: getFolderColor(f.color),
              }}
            >
              <Icon size={12} />
            </span>
            <span className="truncate">{f.name}</span>
          </div>
          {isSelected && <Check size={14} className="text-[var(--accent-strong)] shrink-0" />}
        </DropdownMenuItem>
      );
    })}
  </>
);
