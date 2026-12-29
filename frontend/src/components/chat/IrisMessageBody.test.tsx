// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import IrisMessageBody from "./IrisMessageBody";

describe("IrisMessageBody semantic data-tone tags", () => {
  const sample =
    'This is the <span data-tone="rose">path traversal defense</span> and <mark data-tone="amber">key takeaway</mark>.';

  it("renders span and mark data-tone tags with tone classes when completed", () => {
    const html = renderToStaticMarkup(
      <IrisMessageBody segments={[{ kind: "text", content: sample }]} isStreaming={false} />,
    );

    expect(html).toContain('data-tone="rose"');
    expect(html).toContain("text-rose-700");
    expect(html).toContain('data-tone="amber"');
    expect(html).toContain("bg-amber-500/15");
    expect(html).not.toContain("&lt;span");
    expect(html).not.toContain("&lt;mark");
  });

  it("renders span and mark data-tone tags with tone classes while streaming", () => {
    const html = renderToStaticMarkup(
      <IrisMessageBody segments={[{ kind: "text", content: sample }]} isStreaming={true} />,
    );

    expect(html).toContain('data-tone="rose"');
    expect(html).toContain("text-rose-700");
    expect(html).toContain('data-tone="amber"');
    expect(html).toContain("bg-amber-500/15");
    expect(html).not.toContain("&lt;span");
    expect(html).not.toContain("&lt;mark");
  });

  it("still strips unsafe HTML attributes and scripts while streaming", () => {
    const html = renderToStaticMarkup(
      <IrisMessageBody
        segments={[
          {
            kind: "text",
            content: '<span data-tone="rose" onclick="alert(1)">safe</span><script>alert(2)</script>',
          },
        ]}
        isStreaming={true}
      />,
    );

    expect(html).toContain('data-tone="rose"');
    expect(html).toContain("text-rose-700");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("<script");
  });

  it("replaces bright status emoji with a muted icon hook while streaming and completed", () => {
    for (const isStreaming of [true, false]) {
      const html = renderToStaticMarkup(
        <IrisMessageBody
          segments={[{ kind: "text", content: "✅ Binary search handles overflow." }]}
          isStreaming={isStreaming}
        />,
      );

      expect(html).not.toContain("✅");
      expect(html).toContain("iris-status-icon");
      expect(html).toContain('aria-label="Done"');
    }
  });

  it("does not turn blue-ish concept labels into link-blue text in the light theme", () => {
    const html = renderToStaticMarkup(
      <IrisMessageBody
        segments={[{ kind: "text", content: '<span data-tone="sky">Key Insight</span>' }]}
        isStreaming={false}
      />,
    );

    expect(html).toContain('data-tone="sky"');
    expect(html).not.toContain("text-sky-700");
  });

  it("renders important and critical highlighters both while streaming and when completed", () => {
    const content =
      'Follow <mark data-tone="important">this rule</mark> to avoid <mark data-tone="critical">data loss</mark>.';

    for (const isStreaming of [true, false]) {
      const html = renderToStaticMarkup(
        <IrisMessageBody segments={[{ kind: "text", content }]} isStreaming={isStreaming} />,
      );

      expect(html).toContain('data-tone="important"');
      expect(html).toContain("bg-amber-500/25");
      expect(html).toContain('data-tone="critical"');
      expect(html).toContain("bg-rose-500/25");
    }
  });
});
