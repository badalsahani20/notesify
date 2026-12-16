import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { AndroidUpdateInfo } from "@/hooks/useAndroidUpdateCheck";

interface AndroidUpdateSheetProps {
  updateInfo: AndroidUpdateInfo | null;
  onDismiss: () => void;
  onDownload: () => void;
}

export const AndroidUpdateSheet: React.FC<AndroidUpdateSheetProps> = ({
  updateInfo,
  onDismiss,
  onDownload,
}) => {
  return (
    <AnimatePresence>
      {updateInfo && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            key="android-update-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onDismiss}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            key="android-update-sheet"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="android-update-title"
            className="relative z-10 w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl border border-[var(--divider)] bg-[var(--window-bg)] px-5 pt-2.5 pb-[max(1.15rem,env(safe-area-inset-bottom))] sm:pt-5 sm:pb-5 shadow-[0_-12px_36px_rgba(0,0,0,0.22)] sm:shadow-[var(--shadow-medium)]"
          >
            <div className="mx-auto mb-3.5 h-1 w-9 rounded-full bg-[var(--divider)] sm:hidden" aria-hidden="true" />

            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-text)] tabular-nums">
              v{updateInfo.currentVersion} &rarr; v{updateInfo.latestVersion}
            </p>

            <h2
              id="android-update-title"
              className="mt-1 text-[17px] font-semibold tracking-tight text-[var(--text-strong)]"
            >
              Update available
            </h2>

            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--muted-text)]">
              A newer Android build of Notesify is ready to download from notesify.in.
            </p>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onDismiss}
                className="flex-1 h-10 rounded-xl border border-[var(--divider)] bg-transparent text-[13.5px] font-medium text-[var(--text-main)] hover:bg-[var(--surface-ghost)] active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
              >
                Later
              </button>
              <button
                type="button"
                onClick={onDownload}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--text-strong)] text-[var(--window-bg)] text-[13.5px] font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
              >
                <span>Download</span>
                <ArrowUpRight size={15} strokeWidth={2} />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
