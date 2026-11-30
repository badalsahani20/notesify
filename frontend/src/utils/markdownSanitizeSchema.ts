import { defaultSchema } from "rehype-sanitize";
import type { Schema } from "hast-util-sanitize";

/**
 * GitHub's default schema, extended only for the small set of formatting tags
 * the assistant emits.
 *
 * Keep this allowlist tight: raw AI HTML flows through here before
 * react-markdown renders it.
 */
export const irisSanitizeSchema: Schema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    "figcaption",
    "figure",
    "mark",
    "span",
    "u",
  ],
  attributes: {
    ...defaultSchema.attributes,
    span: [...(defaultSchema.attributes?.span ?? []), "dataTone", "dataColor"],
    mark: [...(defaultSchema.attributes?.mark ?? []), "dataTone", "dataColor"],
  },
  protocols: {
    ...defaultSchema.protocols,
    // Let note images use inline data URLs; scripts cannot execute inside img.
    src: [...(defaultSchema.protocols?.src ?? []), "data"],
  },
};
