import DOMPurify from "dompurify";
import { markdownToHtml } from "@/utils/markdownToHtml";
import { looksLikeMarkdownDocument } from "@/utils/pasteMarkdown";

export interface ImportedNotePayload {
  title: string;
  content: string;
}

const SUPPORTED_EXTENSIONS = new Set(["md", "markdown", "txt", "html", "htm"]);

export function isSupportedImportFile(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return SUPPORTED_EXTENSIONS.has(ext);
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, "").trim() || "Untitled Note";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function plainTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return "";
  return normalized
    .split(/\n\s*\n/)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Parse an imported .md, .txt, or .html file into a sanitized note title + HTML content. */
export async function parseImportedNoteFile(file: File): Promise<ImportedNotePayload> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type ".${ext}". Supported: .md, .txt, .html`);
  }

  const rawText = await file.text();
  const fallbackTitle = stripExtension(file.name);

  if (ext === "html" || ext === "htm") {
    const doc = new DOMParser().parseFromString(rawText, "text/html");
    const headingTitle =
      doc.querySelector("h1")?.textContent?.trim() ||
      doc.querySelector("title")?.textContent?.trim();
    const title = headingTitle || fallbackTitle;
    const sanitized = DOMPurify.sanitize(doc.body.innerHTML || "");
    return { title, content: sanitized };
  }

  if (ext === "md" || ext === "markdown") {
    const normalized = rawText.replace(/\r\n/g, "\n");
    const headingMatch = normalized.match(/^\s*#\s+(.+?)\s*(?:\n+|$)/);
    const title = headingMatch?.[1]?.trim() || fallbackTitle;
    const body = headingMatch ? normalized.slice(headingMatch[0].length) : normalized;
    const html = body.trim() ? markdownToHtml(body) : "";
    return { title, content: DOMPurify.sanitize(html) };
  }

  // .txt — upgrade to Markdown if it looks like structured Markdown, else plain paragraphs
  const html = looksLikeMarkdownDocument(rawText)
    ? markdownToHtml(rawText)
    : plainTextToHtml(rawText);
  return { title: fallbackTitle, content: DOMPurify.sanitize(html) };
}
