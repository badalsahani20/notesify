/**
 * Replaces bright status emoji (✅/❌) with muted, theme-aware inline status
 * cues. Fenced/inline code is left untouched so code samples keep their text.
 */
const DONE_EMOJI = /^(?:✅|✔|☑)\uFE0F?/;
const MISS_EMOJI = /^(?:❌|✖|❎)\uFE0F?/;

export function replaceStatusEmojis(text: string): string {
  if (!text) return text;

  let result = "";
  let index = 0;
  let inFence = false;
  let inInlineCode = false;

  while (index < text.length) {
    if (text.startsWith("```", index)) {
      inFence = !inFence;
      result += "```";
      index += 3;
      continue;
    }

    if (!inFence && text[index] === "`") {
      inInlineCode = !inInlineCode;
      result += "`";
      index += 1;
      continue;
    }

    if (!inFence && !inInlineCode) {
      const rest = text.slice(index);

      if (DONE_EMOJI.test(rest)) {
        result += '<span data-tone="done">✓</span>';
        index += rest.match(DONE_EMOJI)![0].length;
        continue;
      }

      if (MISS_EMOJI.test(rest)) {
        result += '<span data-tone="miss">✕</span>';
        index += rest.match(MISS_EMOJI)![0].length;
        continue;
      }
    }

    result += text[index];
    index += 1;
  }

  return result;
}
