import { create } from "zustand";
import type { SemanticTone } from "@/extensions/markerHighlightExtension";

interface EditorUIState {
  markerColor: string;
  markerTone: SemanticTone | null;
  setMarkerColor: (color: string) => void;
  setMarkerTone: (tone: SemanticTone | null, previewColor?: string) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
}

export const useEditorUIStore = create<EditorUIState>((set) => ({
  markerColor: "#a8a29e",
  markerTone: "neutral",
  setMarkerColor: (color) => set({ markerColor: color, markerTone: null }),
  setMarkerTone: (tone, previewColor) =>
    set((state) => ({
      markerTone: tone,
      markerColor: previewColor ?? state.markerColor,
    })),
  shortcutsOpen: false,
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
}));
