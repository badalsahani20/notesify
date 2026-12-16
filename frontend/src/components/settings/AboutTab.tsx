import { useEffect } from "react";
import { FileText, Shield, ChevronRight, RefreshCw, CheckCircle2, Download } from "lucide-react";
import { SectionLabel } from "./SettingsShared";
import notesifyLogo from "@/assets/notesify-favicon.svg";
import { CURRENT_VERSION } from "@/hooks/user/useWhatsNew";
import { useDesktopUpdateStore } from "@/store/useDesktopUpdateStore";

export const AboutTab = () => {
  const { status, latestRelease, currentVersion, checkForUpdates, openDownload } = useDesktopUpdateStore();
  const displayVersion = currentVersion || CURRENT_VERSION;

  useEffect(() => {
    if (status === "idle") {
      void checkForUpdates(false);
    }
  }, [status, checkForUpdates]);

  return (
    <div className="space-y-1">
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <img src={notesifyLogo} alt="Notesify" className="h-14 w-14 rounded-2xl shadow-lg" />
        <div>
          <p className="text-xl font-bold text-[var(--text-strong)] tracking-tight">Notesify</p>
          <p className="text-sm text-[var(--muted-text)] mt-1">The AI-powered notes workspace</p>
        </div>
        <div className="flex flex-col items-center gap-2 mt-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--text-main)] text-xs font-mono font-medium border border-[var(--divider)]">
              v{displayVersion}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,#10b981_12%,transparent)] text-emerald-700 dark:text-emerald-400 text-[11px] font-medium border border-[color-mix(in_srgb,#10b981_28%,transparent)]">
              Release
            </span>
          </div>

          <div className="mt-2">
            {status === "checking" ? (
              <div className="inline-flex items-center gap-2 text-xs text-[var(--muted-text)]">
                <RefreshCw size={13} className="animate-spin" />
                <span>Checking for updates...</span>
              </div>
            ) : status === "available" && latestRelease ? (
              <button
                type="button"
                onClick={openDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--primary-foreground)] bg-[var(--primary)] hover:opacity-90 active:scale-[0.98] transition-all shadow-sm cursor-pointer"
              >
                <Download size={13} />
                <span>Update to v{latestRelease.version}</span>
              </button>
            ) : status === "up-to-date" ? (
              <button
                type="button"
                onClick={() => void checkForUpdates(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-emerald-700 dark:text-emerald-400 hover:bg-[var(--surface-ghost)] transition cursor-pointer"
                title="Click to check again"
              >
                <CheckCircle2 size={13} />
                <span>Up to date (v{displayVersion})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void checkForUpdates(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition border border-[var(--divider)] cursor-pointer"
              >
                <RefreshCw size={12} />
                <span>Check for updates</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <SectionLabel>Legal</SectionLabel>
      <div className="rounded-xl border border-[var(--divider)] bg-[var(--card)] overflow-hidden divide-y divide-[var(--divider)]">
        <a
          href="https://notesify.in/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-4 py-3 hover:bg-[var(--surface-ghost)] transition-colors group"
        >
          <span className="flex items-center gap-2.5 text-sm text-[var(--text-main)]">
            <FileText size={15} className="text-[var(--accent-strong)]" />
            Terms of Service
          </span>
          <ChevronRight size={14} className="text-[var(--muted-text)] opacity-60 group-hover:opacity-100 group-hover:text-[var(--text-strong)] transition-colors" />
        </a>
        <a
          href="https://notesify.in/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-4 py-3 hover:bg-[var(--surface-ghost)] transition-colors group"
        >
          <span className="flex items-center gap-2.5 text-sm text-[var(--text-main)]">
            <Shield size={15} className="text-[var(--accent-strong)]" />
            Privacy Policy
          </span>
          <ChevronRight size={14} className="text-[var(--muted-text)] opacity-60 group-hover:opacity-100 group-hover:text-[var(--text-strong)] transition-colors" />
        </a>
      </div>

      <SectionLabel>Tech Stack</SectionLabel>
      <div className="rounded-xl border border-[var(--divider)] bg-[var(--card)] overflow-hidden divide-y divide-[var(--divider)]">
        {[
          ["Frontend", "React 18 + TypeScript + Vite"],
          ["Editor", "TipTap / ProseMirror"],
          ["Backend", "Node.js + Express"],
          ["Database", "MongoDB Atlas"],
          ["Cache", "Upstash Redis"],
          ["AI", "Google Gemini API"],
        ].map(([key, val]) => (
          <div key={key} className="flex justify-between items-center gap-4 px-4 py-3">
            <span className="text-sm text-[var(--muted-text)]">{key}</span>
            <span className="text-sm text-[var(--text-main)] font-mono text-right">{val}</span>
          </div>
        ))}
      </div>

      <div className="pt-6 text-center text-xs text-[var(--muted-text)]">
        © {new Date().getFullYear()} Notesify · Crafted with care by{" "}
        <a
          href="https://github.com/badalsahani20"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent-strong)] hover:underline transition-colors"
        >
          badalsahani20
        </a>
      </div>
    </div>
  );
};
