import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { User, Type, Info, Keyboard, Brain, ChevronLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/ui/useMediaQuery";
import { useSettingsUIStore, type SettingsTabId } from "@/store/useSettingsStore";

// Sub-components
import { AccountTab } from "./AccountTab";
import { EditorTab } from "./EditorTab";
import { AboutTab } from "./AboutTab";
import { ShortcutsTab } from "./ShortcutsTab";
import { MemoryTab } from "./MemoryTab";

type Tab = SettingsTabId;

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "account", label: "Account", icon: <User size={15} /> },
  { id: "memory", label: "Memory", icon: <Brain size={15} /> },
  { id: "editor", label: "Editor", icon: <Type size={15} /> },
  { id: "shortcuts", label: "Shortcuts", icon: <Keyboard size={15} /> },
  { id: "about", label: "About", icon: <Info size={15} /> },
];

export const SettingsDialog = ({ open, onOpenChange }: SettingsDialogProps) => {
  const settingsTab = useSettingsUIStore((s) => s.settingsTab);
  const [activeTab, setActiveTab] = useState<Tab>("account");
  const [mobileView, setMobileView] = useState<"menu" | "content">("menu");
  const isMobile = useMediaQuery("(max-width: 640px)");

  // Deep links (e.g. Profile → Iris Memory) pick their tab on open.
  useEffect(() => {
    if (!open || !settingsTab) return;
    setActiveTab(settingsTab);
    if (isMobile) setMobileView("content");
    // `isMobile` intentionally omitted: it can resolve after mount and would
    // otherwise snap the user back to the deep-linked tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, settingsTab]);

  // Reset to menu when dialog opens/closes
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setTimeout(() => setMobileView("menu"), 200);
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "p-0 gap-0 grid-rows-1 [&>div]:h-full [&>div]:min-h-0 [&>div]:grid-rows-1 [&>div]:overflow-hidden bg-[var(--panel-bg)] border border-[var(--divider)] text-[var(--text-strong)] shadow-2xl overflow-hidden max-h-[90vh]",
          isMobile ? "w-[95vw] h-[90vh] max-w-none rounded-xl" : "sm:max-w-2xl sm:h-[min(640px,86vh)]"
        )}
        showCloseButton={false}
        aria-describedby={undefined}
      >
        <div className="flex h-full w-full min-h-0 overflow-hidden">
          {/* ── Sidebar nav (Menu View) ── */}
          {(!isMobile || mobileView === "menu") && (
            <aside className={cn(
              "shrink-0 bg-[var(--surface-muted)] flex flex-col gap-0.5 min-h-0 overflow-y-auto custom-scrollbar",
              isMobile ? "w-full py-6 px-4" : "w-44 border-r border-[var(--divider)] py-4 px-2"
            )}>
              <div className={cn("flex items-center justify-between pb-4", isMobile ? "px-1" : "px-2")}>
                <DialogHeader>
                  <DialogTitle className="text-[11px] font-semibold text-[var(--muted-text)] tracking-[0.14em] uppercase">
                    Settings
                  </DialogTitle>
                </DialogHeader>
                {isMobile && (
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="p-1.5 -mr-1 rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
                    aria-label="Close settings"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
              <div className={cn("flex flex-col", isMobile ? "gap-1.5" : "gap-1")}>
                {TABS.map(({ id, label, icon }) => {
                  const isActive = !isMobile && activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      id={`settings-tab-${id}`}
                      onClick={() => {
                        setActiveTab(id);
                        if (isMobile) setMobileView("content");
                      }}
                      className={cn(
                        "flex items-center gap-3 w-full rounded-xl text-left font-medium transition-all duration-150 cursor-pointer",
                        isMobile
                          ? "px-4 py-3.5 text-base bg-[var(--card)] border border-[var(--divider)] text-[var(--text-strong)] hover:bg-[var(--surface-ghost)]"
                          : "px-3 py-2.5 text-sm",
                        isActive
                          ? "bg-[var(--active-surface)] text-[var(--accent-strong)] border border-[color-mix(in_srgb,var(--accent-strong)_18%,transparent)]"
                          : (!isMobile && "text-[var(--muted-text)] hover:bg-[var(--surface-ghost)] hover:text-[var(--text-strong)]")
                      )}
                    >
                      <span
                        className={cn(
                          isActive
                            ? "text-[var(--accent-strong)]"
                            : isMobile
                              ? "text-[var(--muted-text)]"
                              : "text-[var(--muted-text)] opacity-70"
                        )}
                      >
                        {icon}
                      </span>
                      {label}
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          {/* ── Content area (Content View) ── */}
          {(!isMobile || mobileView === "content") && (
            <div className="flex-1 min-w-0 min-h-0 flex flex-col relative bg-[var(--panel-bg)]">
              {isMobile ? (
                <div className="flex items-center justify-between px-4 py-3.5 shrink-0 border-b border-[var(--divider)] bg-[var(--surface-muted)]">
                  <button
                    type="button"
                    onClick={() => setMobileView("menu")}
                    className="p-1.5 -ml-1.5 rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors flex items-center gap-1 cursor-pointer"
                    aria-label="Back to settings menu"
                  >
                    <ChevronLeft size={20} />
                    <span className="text-xs text-[var(--muted-text)] font-medium">Settings</span>
                  </button>
                  <span className="font-semibold text-[var(--text-strong)] text-sm">
                    {TABS.find((t) => t.id === activeTab)?.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="p-1.5 -mr-1 rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
                    aria-label="Close settings"
                  >
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between h-14 px-8 shrink-0 w-full border-b border-[var(--divider)]">
                  <span className="text-base font-semibold text-[var(--text-strong)]">
                    {TABS.find((t) => t.id === activeTab)?.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="p-1.5 -mr-2 rounded-lg text-[var(--muted-text)] hover:text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] transition-colors cursor-pointer"
                    aria-label="Close settings"
                  >
                    <X size={18} />
                  </button>
                </div>
              )}

              <div className={cn(
                "flex-1 overflow-y-auto overscroll-contain min-h-0 custom-scrollbar",
                isMobile ? "p-4 pb-8" : "px-8 pb-8"
              )}>
                {activeTab === "account" && <AccountTab />}
                {activeTab === "memory" && <MemoryTab />}
                {activeTab === "editor" && <EditorTab />}
                {activeTab === "shortcuts" && <ShortcutsTab />}
                {activeTab === "about" && <AboutTab />}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
export default SettingsDialog;
