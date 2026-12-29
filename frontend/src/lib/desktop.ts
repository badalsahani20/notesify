export const isDesktopApp = (): boolean => {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as any).electronAPI ||
      navigator.userAgent.toLowerCase().includes("electron") ||
      window.location.protocol === "file:" ||
      document.documentElement.classList.contains("is-electron")
  );
};

type DesktopTitleBarAPI = {
  electronAPI?: {
    setTitleBarTheme?: (theme: "light" | "dark") => void;
  };
};

/**
 * Keeps Electron's native window controls (minimize/maximize/close) legible
 * against the active app theme. The overlay is transparent, so the symbol
 * color must switch between dark ink and white.
 */
export const syncDesktopTitleBarTheme = (theme: "light" | "dark"): void => {
  if (typeof window === "undefined") return;
  const api = (window as unknown as DesktopTitleBarAPI).electronAPI;
  if (typeof api?.setTitleBarTheme !== "function") return;
  try {
    api.setTitleBarTheme(theme);
  } catch {
    // Ignore when running outside Electron or if the bridge is unavailable.
  }
};
