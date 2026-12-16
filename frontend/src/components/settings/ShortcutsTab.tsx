import React from "react";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);
const MOD = isMac ? "⌘" : "Ctrl";
const ALT = isMac ? "⌥" : "Alt";

type Row = { keys: string[][]; label: string };
type Section = { title: string; rows: Row[] };

const SECTIONS: Section[] = [
  {
    title: "Text Formatting",
    rows: [
      { keys: [[MOD, "B"]], label: "Bold" },
      { keys: [[MOD, "I"]], label: "Italic" },
      { keys: [[MOD, "U"]], label: "Underline" },
      { keys: [[MOD, "⇧", "S"]], label: "Strikethrough" },
      { keys: [[MOD, "E"]], label: "Inline code" },
      { keys: [[MOD, "⇧", "H"]], label: "Highlight" },
      { keys: [[MOD, "K"]], label: "Insert / remove link" },
      { keys: [[MOD, "\\"]], label: "Clear all formatting" },
    ],
  },
  {
    title: "Structure & Blocks",
    rows: [
      { keys: [[MOD, ALT, "1"]], label: "Heading 1" },
      { keys: [[MOD, ALT, "2"]], label: "Heading 2" },
      { keys: [[MOD, ALT, "3"]], label: "Heading 3" },
      { keys: [[MOD, "⇧", "7"]], label: "Ordered list" },
      { keys: [[MOD, "⇧", "8"]], label: "Bullet list" },
      { keys: [[MOD, "⇧", "9"]], label: "Blockquote" },
      { keys: [[MOD, "⇧", "C"]], label: "Code block (no selection)" },
      { keys: [["Tab"]], label: "Indent list item" },
      { keys: [["⇧", "Tab"]], label: "Outdent list item" },
    ],
  },
  {
    title: "Markdown as You Type",
    rows: [
      { keys: [["#", "Space"]], label: "Heading 1" },
      { keys: [["##", "Space"]], label: "Heading 2" },
      { keys: [["###", "Space"]], label: "Heading 3" },
      { keys: [["-", "Space"]], label: "Bullet list" },
      { keys: [["1.", "Space"]], label: "Numbered list" },
      { keys: [[">", "Space"]], label: "Blockquote" },
      { keys: [["[ ]", "Space"]], label: "Task item" },
      { keys: [["---", "↵"]], label: "Horizontal rule" },
      { keys: [["```", "↵"]], label: "Code block" },
      { keys: [["**text**"]], label: "Bold" },
      { keys: [["*text*"]], label: "Italic" },
      { keys: [["`code`"]], label: "Inline code" },
      { keys: [["~~text~~"]], label: "Strikethrough" },
    ],
  },
  {
    title: "Iris AI Assistant",
    rows: [
      { keys: [[MOD, "J"]], label: "Toggle contextual Iris panel (with selection context)" },
      { keys: [[MOD, "⇧", "J"]], label: "Toggle full Global Iris Chat" },
      { keys: [["Esc"]], label: "Close Iris panel & return focus" },
    ],
  },
  {
    title: "Editor Actions",
    rows: [
      { keys: [[MOD, "/"]], label: "Open this shortcuts guide" },
      { keys: [[MOD, ALT, "F"]], label: "Auto-format raw markdown" },
      { keys: [["Esc"]], label: "Exit focus mode" },
    ],
  },
];

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="inline-flex items-center justify-center rounded-[0.35rem] border border-[var(--divider)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[0.72rem] leading-[1.4] text-[var(--text-main)] whitespace-nowrap select-none">
    {children}
  </kbd>
);

const Combo = ({ keys }: { keys: string[] }) => (
  <span className="inline-flex items-center gap-[3px]">
    {keys.map((k, i) => (
      <React.Fragment key={i}>
        <Key>{k}</Key>
        {i < keys.length - 1 && (
          <span className="text-[var(--muted-text)] opacity-60 text-[0.7rem] mx-px">+</span>
        )}
      </React.Fragment>
    ))}
  </span>
);

export const ShortcutsTab = () => (
  <div>
    <div className="mb-6">
      <h2 className="text-base font-semibold text-[var(--text-strong)] mb-1">
        Keyboard Shortcuts
      </h2>
      <p className="text-[0.8rem] text-[var(--muted-text)]">
        All shortcuts available in the note editor. Press{" "}
        <Key>{MOD}</Key>{" "}
        <span className="text-[var(--muted-text)] opacity-60 text-[0.7rem]">+</span>{" "}
        <Key>/</Key>{" "}
        to open this reference anytime while editing.
      </p>
    </div>

    <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
      {SECTIONS.map((section) => (
        <div
          key={section.title}
          className="rounded-xl border border-[var(--divider)] bg-[var(--card)] p-4"
        >
          <h3 className="text-[0.7rem] font-semibold tracking-[0.08em] uppercase text-[var(--accent-strong)] mb-3">
            {section.title}
          </h3>

          <div className="flex flex-col gap-[0.55rem]">
            {section.rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-[0.8rem] text-[var(--text-main)] shrink-0">
                  {row.label}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {row.keys.map((combo, ci) => (
                    <React.Fragment key={ci}>
                      {ci > 0 && (
                        <span className="text-[0.68rem] text-[var(--muted-text)] opacity-60">or</span>
                      )}
                      <Combo keys={combo} />
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);
