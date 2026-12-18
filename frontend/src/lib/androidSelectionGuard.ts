interface SelectionGuardBridge {
  setEditorSelectionActive?: (active: boolean) => void;
}

/**
 * Tells the Android WebView when a ProseMirror editor selection is active so
 * the native ActionMode toolbar can be emptied while the custom editor bubble
 * menu is shown. No-op on web and on Android builds without the native bridge.
 */
export function installAndroidEditorSelectionGuard(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const bridge = (window as unknown as { NotesifySelectionGuard?: SelectionGuardBridge })
    .NotesifySelectionGuard;

  if (!bridge || typeof bridge.setEditorSelectionActive !== "function") {
    return () => {};
  }

  let lastActive: boolean | null = null;

  const setActive = (active: boolean) => {
    if (active === lastActive) return;
    lastActive = active;
    try {
      bridge.setEditorSelectionActive?.(active);
    } catch {
      // Native bridge can be unavailable during WebView teardown.
    }
  };

  const sync = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) {
      setActive(false);
      return;
    }

    const anchorNode = selection.anchorNode;
    const anchorElement =
      anchorNode instanceof Element ? anchorNode : anchorNode?.parentElement;
    setActive(Boolean(anchorElement?.closest(".ProseMirror")));
  };

  document.addEventListener("selectionchange", sync);
  document.addEventListener("focusin", sync);
  document.addEventListener("focusout", sync);
  sync();

  return () => {
    document.removeEventListener("selectionchange", sync);
    document.removeEventListener("focusin", sync);
    document.removeEventListener("focusout", sync);
    setActive(false);
  };
}
