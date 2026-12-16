import { Mark, mergeAttributes } from "@tiptap/core";

export const SEMANTIC_TONES = ["amber", "emerald", "sky", "violet", "rose", "neutral", "important", "critical"] as const;
export type SemanticTone = (typeof SEMANTIC_TONES)[number];

export type MarkerHighlightOptions = {
  color?: string;
  tone?: SemanticTone;
};

const SEMANTIC_TONE_SET = new Set<string>(SEMANTIC_TONES);

function resolveHighlightAttrs(
  input: string | MarkerHighlightOptions | undefined,
  defaultColor: string
): { color: string | null; tone: SemanticTone | null } {
  if (!input) {
    return { tone: null, color: defaultColor };
  }
  if (typeof input === "string") {
    const normalized = input.trim().toLowerCase();
    if (SEMANTIC_TONE_SET.has(normalized)) {
      return { tone: normalized as SemanticTone, color: null };
    }
    return { tone: null, color: input };
  }
  if (input.tone && SEMANTIC_TONE_SET.has(input.tone)) {
    return { tone: input.tone, color: null };
  }
  return { tone: null, color: input.color || defaultColor };
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    markerHighlight: {
      toggleMarkerHighlight: (input?: string | MarkerHighlightOptions) => ReturnType;
      setMarkerHighlight: (input?: string | MarkerHighlightOptions) => ReturnType;
    };
  }
}

export const MarkerHighlightExtension = Mark.create({
  name: "markerHighlight",

  addOptions() {
    return {
      HTMLAttributes: {},
      defaultColor: "#fef08a",
    };
  },

  addAttributes() {
    return {
      tone: {
        default: null,
        parseHTML: (element) => {
          const raw = element.getAttribute("data-tone")?.toLowerCase();
          return raw && SEMANTIC_TONE_SET.has(raw) ? raw : null;
        },
        renderHTML: (attributes) =>
          attributes.tone ? { "data-tone": attributes.tone } : {},
      },
      color: {
        default: null,
        parseHTML: (element) => {
          if (element.getAttribute("data-tone")) return null;
          return element.getAttribute("data-color") || this.options.defaultColor;
        },
        renderHTML: (attributes) =>
          !attributes.tone && attributes.color
            ? {
                "data-color": attributes.color,
                style: `--marker-color: ${attributes.color};`,
              }
            : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "mark[data-tone]" }, { tag: "mark[data-color]" }, { tag: "mark" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["mark", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
  },

  addCommands() {
    return {
      toggleMarkerHighlight:
        (input) =>
        ({ commands }) =>
          commands.toggleMark(
            this.name,
            resolveHighlightAttrs(input, this.options.defaultColor)
          ),
      setMarkerHighlight:
        (input) =>
        ({ commands }) =>
          commands.setMark(
            this.name,
            resolveHighlightAttrs(input, this.options.defaultColor)
          ),
    };
  },
});
