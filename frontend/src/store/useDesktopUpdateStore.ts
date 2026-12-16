import { create } from "zustand";
import { isDesktopApp } from "@/lib/desktop";
import { CURRENT_VERSION } from "@/hooks/user/useWhatsNew";
import {
  fetchLatestRelease,
  compareSemver,
  getInstalledAppVersion,
  triggerNativeNotification,
  openExternalUrl,
  type UpdateInfo,
} from "@/services/desktopUpdateService";

interface NativeUpdaterPayload {
  status: "downloading" | "downloaded";
  version?: string;
  releaseName?: string;
  percent?: number;
}

interface ElectronUpdaterWindow extends Window {
  electronAPI?: {
    updater?: {
      onStatus?: (cb: (payload: NativeUpdaterPayload) => void) => () => void;
      getState?: () => Promise<NativeUpdaterPayload | null>;
      checkNow?: () => Promise<unknown>;
      quitAndInstall?: () => Promise<void>;
    };
  };
}

interface DesktopUpdateState {
  status: "idle" | "checking" | "available" | "downloading" | "downloaded" | "up-to-date" | "error";
  latestRelease: UpdateInfo | null;
  downloadProgress: number | null;
  dismissedVersion: string | null;
  currentVersion: string;
  lastChecked: number | null;
  initNativeUpdater: () => () => void;
  checkForUpdates: (force?: boolean) => Promise<void>;
  installAndRestart: () => void;
  dismissUpdate: () => void;
  openDownload: () => void;
  openReleaseNotes: () => void;
}

const STORAGE_KEY = "notesify_dismissed_update_version";

export const useDesktopUpdateStore = create<DesktopUpdateState>((set, get) => ({
  status: "idle",
  latestRelease: null,
  downloadProgress: null,
  dismissedVersion:
    typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null,
  currentVersion: CURRENT_VERSION,
  lastChecked: null,

  initNativeUpdater: () => {
    if (typeof window === "undefined") return () => {};
    const updater = (window as unknown as ElectronUpdaterWindow).electronAPI?.updater;
    if (!updater) return () => {};

    const applyNativePayload = (payload: NativeUpdaterPayload | null) => {
      if (!payload) return;
      const version = payload.version?.replace(/^v/i, "").trim();

      if (payload.status === "downloading") {
        set((state) => ({
          status: state.status === "downloaded" ? "downloaded" : "downloading",
          downloadProgress: typeof payload.percent === "number" ? payload.percent : state.downloadProgress,
        }));
      } else if (payload.status === "downloaded" && version) {
        const existing = get().latestRelease;
        const tagName = `v${version}`;
        set({
          status: "downloaded",
          downloadProgress: 100,
          latestRelease: existing?.version === version
            ? existing
            : {
                version,
                tagName,
                name: payload.releaseName || `Notesify ${tagName}`,
                publishedAt: "",
                htmlUrl: `https://github.com/badalsahani20/notesify/releases/tag/${tagName}`,
                downloadUrl: `https://github.com/badalsahani20/notesify/releases/tag/${tagName}`,
              },
        });
      }
    };

    void updater.getState?.().then(applyNativePayload);
    return updater.onStatus?.(applyNativePayload) ?? (() => {});
  },

  checkForUpdates: async (force = false) => {
    // Only automatically ping in desktop or when explicitly forced by user click
    if (!force && !isDesktopApp()) return;

    // Avoid checking too frequently (min 15 min throttle unless forced)
    const now = Date.now();
    const lastChecked = get().lastChecked;
    if (
      !force &&
      lastChecked &&
      now - lastChecked < 15 * 60 * 1000 &&
      get().status !== "idle"
    ) {
      return;
    }

    set({ status: "checking" });

    const activeVersion = await getInstalledAppVersion(CURRENT_VERSION);
    set({ currentVersion: activeVersion });

    const release = await fetchLatestRelease();
    if (!release) {
      set({ status: "error", lastChecked: now, currentVersion: activeVersion });
      return;
    }

    const hasUpdate = compareSemver(release.version, activeVersion) > 0;
    const currentStatus = get().status;

    if (hasUpdate) {
      set({
        status: currentStatus === "downloaded" || currentStatus === "downloading" ? currentStatus : "available",
        latestRelease: release,
        currentVersion: activeVersion,
        lastChecked: now,
      });

      // Trigger native OS notification only if not already downloaded/dismissed
      const dismissed = get().dismissedVersion;
      if (dismissed !== release.version && isDesktopApp() && currentStatus !== "downloaded") {
        triggerNativeNotification(release);
      }
    } else if (currentStatus !== "downloaded") {
      set({
        status: "up-to-date",
        latestRelease: release,
        currentVersion: activeVersion,
        lastChecked: now,
      });
    }
  },

  installAndRestart: () => {
    const updater =
      typeof window !== "undefined"
        ? (window as unknown as ElectronUpdaterWindow).electronAPI?.updater
        : undefined;
    if (updater?.quitAndInstall) {
      void updater.quitAndInstall();
      return;
    }
    get().openDownload();
  },

  dismissUpdate: () => {
    const release = get().latestRelease;
    if (release) {
      try {
        localStorage.setItem(STORAGE_KEY, release.version);
      } catch {
        /* storage might be restricted */
      }
      set({ dismissedVersion: release.version });
    }
  },

  openDownload: () => {
    const release = get().latestRelease;
    if (release?.downloadUrl) {
      openExternalUrl(release.downloadUrl);
    }
  },

  openReleaseNotes: () => {
    const release = get().latestRelease;
    if (release?.htmlUrl) {
      openExternalUrl(release.htmlUrl);
    }
  },
}));
