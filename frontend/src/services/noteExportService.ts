import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";

export interface NoteExportResult {
  ok: boolean;
  platform: "desktop" | "mobile" | "web";
  filename: string;
  filePath?: string;
  error?: string;
}

type DesktopFilesAPI = {
  files?: {
    saveExport?: (payload: {
      filename: string;
      data: string;
      encoding?: "utf8" | "base64";
    }) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
    showInFolder?: (filePath: string) => Promise<void>;
  };
};

function getDesktopFilesApi(): DesktopFilesAPI["files"] | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { electronAPI?: DesktopFilesAPI }).electronAPI?.files;
}

export function buildExportFilename(title: string, ext = ".md"): string {
  const cleaned = (title || "Untitled Note")
    .trim()
    .replace(/[<>:"/\\|?*]+/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  const safeBase = cleaned || "Untitled Note";
  const normalizedExt = ext.startsWith(".") ? ext : `.${ext}`;
  return safeBase.toLowerCase().endsWith(normalizedExt.toLowerCase())
    ? safeBase
    : `${safeBase}${normalizedExt}`;
}

function renderChildren(el: Element, listDepth: number): string {
  return Array.from(el.childNodes)
    .map((child) => nodeToMarkdown(child, listDepth))
    .join("");
}

function renderList(el: Element, ordered: boolean, listDepth: number): string {
  const indent = "  ".repeat(listDepth);
  const items = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === "li");
  const lines = items.map((li, idx) => {
    const isTask = li.getAttribute("data-type") === "taskItem";
    const isChecked = li.getAttribute("data-checked") === "true";
    const prefix = isTask
      ? `${indent}${isChecked ? "- [x]" : "- [ ]"} `
      : `${indent}${ordered ? `${idx + 1}.` : "-"} `;

    // Separate nested lists from inline/paragraph content inside the <li>
    const contentParts: string[] = [];
    const nestedParts: string[] = [];

    for (const child of Array.from(li.childNodes)) {
      if (
        child.nodeType === Node.ELEMENT_NODE &&
        ["ul", "ol"].includes((child as Element).tagName.toLowerCase())
      ) {
        nestedParts.push(nodeToMarkdown(child, listDepth + 1).replace(/\n+$/, ""));
      } else {
        contentParts.push(nodeToMarkdown(child, listDepth + 1));
      }
    }

    const inlineText = contentParts
      .join("")
      .replace(/\n{2,}/g, "\n")
      .trim()
      .replace(/\n/g, `\n${indent}  `);

    const nested = nestedParts.length > 0 ? `\n${nestedParts.join("\n")}` : "";
    return `${prefix}${inlineText}${nested}`;
  });

  const block = lines.join("\n");
  return listDepth === 0 ? `${block}\n\n` : `${block}\n`;
}

function renderTable(tableEl: Element): string {
  const rows = Array.from(tableEl.querySelectorAll("tr"));
  if (rows.length === 0) return "";

  const matrix = rows.map((tr) =>
    Array.from(tr.children)
      .filter((c) => ["th", "td"].includes(c.tagName.toLowerCase()))
      .map((cell) =>
        renderChildren(cell, 0)
          .replace(/\n+/g, " ")
          .replace(/\|/g, "\\|")
          .trim()
      )
  );

  const colCount = Math.max(...matrix.map((r) => r.length), 0);
  if (colCount === 0) return "";

  const padRow = (r: string[]) =>
    `| ${Array.from({ length: colCount }, (_, i) => r[i] ?? "").join(" | ")} |`;

  const header = padRow(matrix[0]);
  const separator = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = matrix.slice(1).map(padRow);

  return `${[header, separator, ...body].join("\n")}\n\n`;
}

function nodeToMarkdown(node: Node, listDepth = 0): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  switch (tag) {
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6": {
      const level = Number(tag[1]);
      const text = renderChildren(el, listDepth).trim();
      return text ? `${"#".repeat(level)} ${text}\n\n` : "";
    }
    case "p": {
      const text = renderChildren(el, listDepth).trim();
      return text ? `${text}\n\n` : "";
    }
    case "br":
      return "\n";
    case "hr":
      return "---\n\n";
    case "strong":
    case "b": {
      const text = renderChildren(el, listDepth);
      return text.trim() ? `**${text}**` : text;
    }
    case "em":
    case "i": {
      const text = renderChildren(el, listDepth);
      return text.trim() ? `*${text}*` : text;
    }
    case "s":
    case "del":
    case "strike": {
      const text = renderChildren(el, listDepth);
      return text.trim() ? `~~${text}~~` : text;
    }
    case "code": {
      if (el.parentElement?.tagName.toLowerCase() === "pre") {
        return el.textContent ?? "";
      }
      const text = (el.textContent ?? "").replace(/`/g, "\\`");
      return text ? `\`${text}\`` : "";
    }
    case "pre": {
      const codeEl = el.querySelector("code");
      const className = codeEl?.getAttribute("class") ?? "";
      const langMatch = className.match(/language-([\w-]+)/);
      const lang = langMatch ? langMatch[1] : "";
      const rawCode = (codeEl?.textContent ?? el.textContent ?? "").replace(/\n+$/, "");
      return `\`\`\`${lang}\n${rawCode}\n\`\`\`\n\n`;
    }
    case "a": {
      const href = el.getAttribute("href") ?? "";
      const label = renderChildren(el, listDepth).trim() || href;
      return href ? `[${label}](${href})` : label;
    }
    case "img": {
      const src = el.getAttribute("src") ?? "";
      const alt = el.getAttribute("alt") ?? "";
      return src ? `![${alt}](${src})` : "";
    }
    case "blockquote": {
      const inner = renderChildren(el, listDepth).trim();
      if (!inner) return "";
      const quoted = inner
        .split("\n")
        .map((line) => (line.trim() ? `> ${line}` : ">"))
        .join("\n");
      return `${quoted}\n\n`;
    }
    case "ul":
      return renderList(el, false, listDepth);
    case "ol":
      return renderList(el, true, listDepth);
    case "table":
      return renderTable(el);
    default:
      return renderChildren(el, listDepth);
  }
}

/** Convert rich HTML note content to clean GitHub-Flavored Markdown. */
export function htmlToMarkdown(html: string, title?: string): string {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  const bodyMd = Array.from(doc.body.childNodes)
    .map((n) => nodeToMarkdown(n))
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const cleanTitle = title?.trim();
  if (cleanTitle && !bodyMd.startsWith(`# ${cleanTitle}`)) {
    return bodyMd ? `# ${cleanTitle}\n\n${bodyMd}\n` : `# ${cleanTitle}\n`;
  }
  return bodyMd ? `${bodyMd}\n` : "";
}

/** Reveal an exported file in the OS file manager (Electron desktop only). */
export async function showExportInFolder(filePath?: string): Promise<void> {
  if (!filePath) return;
  const api = getDesktopFilesApi();
  if (api?.showInFolder) {
    await api.showInFolder(filePath);
  }
}

/** Export a note as Markdown (.md) across Electron, Capacitor, and Web. */
export async function exportNoteAsMarkdown(
  title: string,
  html: string
): Promise<NoteExportResult> {
  const filename = buildExportFilename(title, ".md");
  const markdown = htmlToMarkdown(html, title);

  const desktopFiles = getDesktopFilesApi();
  if (desktopFiles?.saveExport) {
    const res = await desktopFiles.saveExport({
      filename,
      data: markdown,
      encoding: "utf8",
    });
    return {
      ok: res.ok,
      platform: "desktop",
      filename,
      filePath: res.filePath,
      error: res.error,
    };
  }

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: `Notesify/${filename}`,
      data: markdown,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return {
      ok: true,
      platform: "mobile",
      filename,
      filePath: written.uri,
    };
  }

  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    ok: true,
    platform: "web",
    filename,
  };
}
