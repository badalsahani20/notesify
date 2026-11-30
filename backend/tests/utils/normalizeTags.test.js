import { normalizeTag, normalizeTags } from "../../src/utils/normalizeTags.js";

describe("normalizeTag", () => {
  test("trims, lowercases, and strips leading #", () => {
    expect(normalizeTag("  #React ")).toBe("react");
    expect(normalizeTag("###TypeScript")).toBe("typescript");
  });

  test("collapses internal whitespace", () => {
    expect(normalizeTag("deep   learning")).toBe("deep learning");
  });

  test("removes control characters", () => {
    expect(normalizeTag("re\u0000a\nct")).toBe("react");
  });

  test("drops non-strings and empty results", () => {
    expect(normalizeTag(123)).toBe("");
    expect(normalizeTag(null)).toBe("");
    expect(normalizeTag("   ###   ")).toBe("");
  });

  test("caps length at 32 chars", () => {
    const long = "a".repeat(40);
    expect(normalizeTag(long)).toHaveLength(32);
  });
});

describe("normalizeTags", () => {
  test("returns [] for non-array input", () => {
    expect(normalizeTags(undefined)).toEqual([]);
    expect(normalizeTags("react")).toEqual([]);
  });

  test("dedupes case-insensitively and drops empties", () => {
    expect(normalizeTags(["React", "react", "#REACT", "", 123, "js"])).toEqual([
      "react",
      "js",
    ]);
  });

  test("enforces max 3 tags", () => {
    const many = Array.from({ length: 10 }, (_, i) => `tag-${i}`);
    const result = normalizeTags(many);
    expect(result).toHaveLength(3);
    expect(result[2]).toBe("tag-2");
  });
});
