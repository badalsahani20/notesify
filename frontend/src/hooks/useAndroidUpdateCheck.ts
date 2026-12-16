import { useCallback, useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Preferences } from "@capacitor/preferences";

const RELEASES_API_URL = "https://notesify.in/api/releases";
const DOWNLOAD_PAGE_URL = "https://notesify.in/download";
const LAST_CHECK_KEY = "notesify:last_update_check";
const DISMISSED_VERSION_KEY = "notesify:dismissed_update_version";
const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000; 

interface GitHubReleaseAsset {
  name?: string;
}

interface GitHubRelease {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

export interface AndroidUpdateInfo {
  currentVersion: string;
  latestVersion: string;
}

function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, "").split("-")[0];
}

function isNewerVersion(latest: string, current: string): boolean {
  const a = normalizeVersion(latest).split(".").map((n) => parseInt(n, 10) || 0);
  const b = normalizeVersion(current).split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

/**
 * Lightweight Android update checker.
 * Polls the cached landing releases endpoint at most once every 12h,
 * checks for a newer release containing an APK, and exposes state
 * for the update prompt sheet.
 */
export function useAndroidUpdateCheck() {
  const [updateInfo, setUpdateInfo] = useState<AndroidUpdateInfo | null>(null);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      try {
        const [{ value: lastCheckRaw }, { value: dismissedVersion }] = await Promise.all([
          Preferences.get({ key: LAST_CHECK_KEY }),
          Preferences.get({ key: DISMISSED_VERSION_KEY }),
        ]);

        const now = Date.now();
        if (lastCheckRaw && now - Number(lastCheckRaw) < CHECK_INTERVAL_MS) {
          return;
        }

        const timeoutId = window.setTimeout(() => controller.abort(), 6000);
        const res = await fetch(RELEASES_API_URL, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        }).finally(() => window.clearTimeout(timeoutId));

        if (!res.ok || cancelled) return;

        await Preferences.set({ key: LAST_CHECK_KEY, value: String(now) });

        const releases: GitHubRelease[] = await res.json();
        if (!Array.isArray(releases) || cancelled) return;

        const latestAndroidRelease = releases.find(
          (r) =>
            !r.draft &&
            !r.prerelease &&
            r.tag_name &&
            r.assets?.some((asset) => asset.name?.toLowerCase().endsWith(".apk"))
        );

        if (!latestAndroidRelease?.tag_name) return;

        const latestVersion = normalizeVersion(latestAndroidRelease.tag_name);
        const { version: currentVersion } = await CapApp.getInfo();

        if (cancelled || !isNewerVersion(latestVersion, currentVersion)) return;
        if (dismissedVersion && normalizeVersion(dismissedVersion) === latestVersion) return;

        setUpdateInfo({
          currentVersion: normalizeVersion(currentVersion),
          latestVersion,
        });
      } catch {
        // Silently ignore offline / timeout errors
      }
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateInfo((prev) => {
      if (prev) {
        void Preferences.set({ key: DISMISSED_VERSION_KEY, value: prev.latestVersion });
      }
      return null;
    });
  }, []);

  const openDownloadPage = useCallback(() => {
    setUpdateInfo(null);
    void Browser.open({ url: DOWNLOAD_PAGE_URL });
  }, []);

  return { updateInfo, dismissUpdate, openDownloadPage };
}
