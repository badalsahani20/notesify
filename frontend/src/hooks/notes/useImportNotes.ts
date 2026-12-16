import { useCallback, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useCreateNoteMutation } from "@/hooks/notes/useNotesMutations";

/**
 * Shared handler for importing .md, .txt, and .html files into Notesify.
 * Lazy-loads noteImportService on demand so the initial bundle stays small.
 */
export function useImportNotes(folderId?: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const { mutateAsync: createNoteAsync } = useCreateNoteMutation();
  const [isImporting, setIsImporting] = useState(false);

  const importFiles = useCallback(
    async (fileList: FileList) => {
      const files = Array.from(fileList);
      if (files.length === 0 || isImporting) return;

      setIsImporting(true);
      const toastId = toast.loading(
        files.length === 1
          ? `Importing ${files[0].name}...`
          : `Importing ${files.length} notes...`
      );

      try {
        const { parseImportedNoteFile } = await import("@/services/noteImportService");
        let createdCount = 0;
        let lastCreatedId: string | null = null;
        const failedNames: string[] = [];

        for (const file of files) {
          try {
            const { title, content } = await parseImportedNoteFile(file);
            const created = await createNoteAsync({
              folderId: folderId ?? null,
              title,
              content,
            });
            createdCount++;
            lastCreatedId = created?._id ?? lastCreatedId;
          } catch {
            failedNames.push(file.name);
          }
        }

        if (createdCount > 0 && failedNames.length === 0) {
          toast.success(
            createdCount === 1 ? "Note imported!" : `Imported ${createdCount} notes`,
            { id: toastId }
          );
        } else if (createdCount > 0) {
          toast.warning(
            `Imported ${createdCount} note(s); skipped: ${failedNames.join(", ")}`,
            { id: toastId }
          );
        } else {
          toast.error(`Could not import: ${failedNames.join(", ")}`, { id: toastId });
        }

        if (lastCreatedId) {
          const targetPath = folderId
            ? `/folders/${folderId}/note/${lastCreatedId}`
            : `/note/${lastCreatedId}`;
          navigate(`${targetPath}${location.search}`);
        }
      } catch (err: any) {
        toast.error(err?.message || "Failed to import notes", { id: toastId });
      } finally {
        setIsImporting(false);
      }
    },
    [createNoteAsync, folderId, isImporting, location.search, navigate]
  );

  return { importFiles, isImporting };
}
