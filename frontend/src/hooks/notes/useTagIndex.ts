import { useRef } from "react";
import type { Note } from "@/store/useNoteStore";

export interface TagEntry {
  tag: string;
  count: number;
}

export interface TagIndex {
  counts: Map<string, number>;
  sorted: TagEntry[];
}

// // Hoisted once — faster than calling localeCompare() inside sort()
// const collator = new Intl.Collator(undefined, { sensitivity: "base" });

// export function buildTagIndex(notes: Note[]): TagIndex {
//   const counts = new Map<string, number>();

//   for (let i = 0; i < notes.length; i++) {
//     const note = notes[i];
//     if (note.isDeleted || note.isArchived) continue;

//     const tags = note.tags;
//     if (!tags || tags.length === 0) continue;

//     for (let j = 0; j < tags.length; j++) {
//       const tag = tags[j];
//       counts.set(tag, (counts.get(tag) ?? 0) + 1);
//     }
//   }

//   const sorted: TagEntry[] = [];
//   counts.forEach((count, tag) => {
//     sorted.push({ tag, count });
//   });

//   sorted.sort((a, b) => b.count - a.count || collator.compare(a.tag, b.tag));

//   return { counts, sorted };
// }

// export const useTagIndex = (notes: Note[]): TagIndex => {
//   return useMemo(() => buildTagIndex(notes), [notes]);
// };


// Hoisted once — faster than calling localeCompare() inside sort()
const collator = new Intl.Collator(undefined, {
  sensitivity: "base",
  numeric: true,
});

export const buildTagIndex = (notes: Note[]): TagIndex => {
  const counts = new Map<string, number>();

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    if (note.isDeleted || note.isArchived) continue;

    const tags = note.tags;
    if (!tags || tags.length === 0) continue;

    for (let j = 0; j < tags.length; j++) {
      const tag = tags[j];
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  const sorted: TagEntry[] = [];
  counts.forEach((count, tag) => {
    sorted.push({ tag, count });
  });

  sorted.sort((a, b) => b.count - a.count || collator.compare(a.tag, b.tag));

  return { counts, sorted };
};

const areTagsUnchanged = (prev: Note[], next: Note[]): boolean => {
  if (prev === next) return true;
  if (prev.length !== next.length) return false;

  for (let i = 0; i < next.length; i++) {
    const a = prev[i];
    const b = next[i];
    if (
      a._id !== b._id || // change to a.id !== b.id if your client model uses `id`
      a.isDeleted !== b.isDeleted ||
      a.isArchived !== b.isArchived ||
      a.tags !== b.tags
    ) {
      return false;
    }
  }

  return true;
};

export const useTagIndex = (notes: Note[]): TagIndex => {
  const cacheRef = useRef<{ notes: Note[]; index: TagIndex } | null>(null);

  if (!cacheRef.current || !areTagsUnchanged(cacheRef.current.notes, notes)) {
    cacheRef.current = {
      notes,
      index: buildTagIndex(notes),
    };
  }

  return cacheRef.current.index;
};