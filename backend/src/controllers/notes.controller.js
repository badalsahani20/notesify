import * as NoteService from "../services/notes.service.js";
import * as DeltaSyncService from "../services/deltaSync.service.js";
import catchAsync from "../utils/catchAsync.js";
import mongoose from "mongoose";
import { sanitizeNoteHtml } from "../utils/sanitizeNoteHtml.js";
import { generateTitleFromText } from "../services/title.service.js";
import { stripHtml } from "../utils/stripHtml.js";
import { normalizeTags } from "../utils/normalizeTags.js";

const { clearNoteCaches, clearSharedNoteCache } = NoteService;


export const generateNoteTitleController = catchAsync(async (req, res) => {
  const { content } = req.body;
  const plainText = stripHtml(content || "").trim();

  if (plainText.length < 15) {
    return res.status(400).json({ message: "Content too short for title generation" });
  }

  // Pure function call: Input content -> Output title
  const title = await generateTitleFromText(plainText, { userId: req.user._id });
  const normalizedTitle = title?.trim() || "Untitled Note";

  return res.status(200).json({ title: normalizedTitle });
});

export const getAllNotes = catchAsync(async (req, res) => {
  const notes = await NoteService.getCachedUserNotes(req.user._id);
  return res.status(200).json(notes);
});

export const getArchivedNotes = catchAsync(async (req, res) => {
  const notes = await NoteService.getCachedArchivedNotes(req.user._id);
  return res.status(200).json(notes);
});

export const syncNotes = catchAsync(async (req, res) => {
    const { since, page, limit } = req.query;

    const changes = await DeltaSyncService.getNoteChanges({
      userId: req.user._id,
      since: since ? String(since) : null,
      page: page ? String(page) : null,
      limit,
    });

    res.status(200).json({
      success: true,
      ...changes,
    });
});

export const createNote = catchAsync(async (req, res) => {
    const { _id, content, title, color, folder, version, createdAt, tags } = req.body;
    const note = await NoteService.createNewNote(req.user._id, {
      _id,
      content: sanitizeNoteHtml(content),
      title,
      color,
      folder,
      tags: normalizeTags(tags),
      version: version ?? 1,
      createdAt,
    });

    // Invalidate cache
    await clearNoteCaches(req.user._id);

    // queueAutoTitleGeneration(note, req.user._id); // Disabled: frontend scheduleAutoTitleSync handles this
    // queueNoteEmbedding(note, req.user._id); // Disabled: prevents background embedding flood on autosave

    res.status(201).json(note);
});

export const getNoteById = catchAsync(async (req, res) => {
    const note = await NoteService.findNotesById(req.params.id, req.user._id);
    if(!note) {
      return res.status(404).json({message: "Note not found."});
    }

    // Silently update lastAccessedAt without bumping updatedAt
    NoteService.stampNoteAccess(req.params.id, req.user._id).catch(() => {});

    res.json(note);
})

export const updateNote = catchAsync(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
  return res.status(400).json({ message: "Invalid note id" });
}
  const { version, ...updateData } = req.body;
  if (version === undefined) {
   return res.status(400).json({
      message: "Version is required for update"
   });
} 
  const finalUpdateData = {
    ...updateData,
    ...(typeof updateData.content === "string" ? { content: sanitizeNoteHtml(updateData.content) } : {}),
    ...(updateData.tags !== undefined ? { tags: normalizeTags(updateData.tags)} : {}),
  };
  const result = await NoteService.updateNoteWithVersionCheck(
    req.params.id,
    req.user._id,
    version,
    finalUpdateData
  );

  if(!result) {
    await clearNoteCaches(req.user._id);
    return res.status(404).json({ message: "Note not found" });
  }
  
  if(result.conflict) {
    return res.status(409).json({
      error: "VERSION_CONFLICT",
      message: "Conflict detected",
      serverVersion: result.serverNote.version,
      serverState: result.serverNote,
    });
  }

    // Invalidate cache
    await clearNoteCaches(req.user._id);
    if (result.updatedNote?.shareSlug) await clearSharedNoteCache(result.updatedNote.shareSlug);

    // queueAutoTitleGeneration(result.updatedNote, req.user._id); // Disabled: frontend scheduleAutoTitleSync handles this
    // queueNoteEmbedding(result.updatedNote, req.user._id); // Disabled: prevents background embedding flood on autosave

    res.status(200).json(result.updatedNote);
});

export const deleteNote = catchAsync(async (req, res) => {
    const { version } = req.body;

    const noteBefore = await NoteService.findNotesById(req.params.id, req.user._id);
    const oldSlug = noteBefore?.shareSlug;

    const result = await NoteService.removeNote(req.params.id, req.user._id, version);
    if(!result) {
        await clearNoteCaches(req.user._id);
        return res.status(404).json({message: "Note not found"});
    }
    if(result.conflict) {
      return res.status(409).json({
        message: "Conflict detected: Note was updated on another device",
        serverNote: result.serverNote,
      });
    }

    // Invalidate cache
    await clearNoteCaches(req.user._id);
    if (oldSlug) await clearSharedNoteCache(oldSlug);

    res.status(200).json({message: "Note Moved to Trash" });
})

export const togglePin = catchAsync(async (req, res) => {
    const { version } = req.body;
    if (version === undefined) {
      return res.status(400).json({ message: "Version is required for pin toggle" });
    }

    const result = await NoteService.flipPinStatus(req.params.id, req.user._id, version);
    if(!result) {
        await clearNoteCaches(req.user._id);
        return res.status(404).json({message: "Note not found"});
    }
    if (result.conflict) {
      return res.status(409).json({
        message: "Conflict detected: Note was updated on another device",
        serverNote: result.serverNote,
      });
    }

    // Invalidate cache
    await clearNoteCaches(req.user._id);

    res.status(200).json({message: "Pin status toggled" , note: result.updatedNote});
})

export const toggleArchive = catchAsync(async (req, res) => {
    const { version } = req.body;
    if (version === undefined) {
      return res.status(400).json({ message: "Version is required for archive toggle" });
    }

    const result = await NoteService.flipArchiveStatus(req.params.id,req.user._id, version);
    if(!result) {
        await clearNoteCaches(req.user._id);
        return res.status(404).json({message: "Note not found"});
    }
    if (result.conflict) {
      return res.status(409).json({
        message: "Conflict detected: Note was updated on another device",
        serverNote: result.serverNote,
      });
    }

    // Invalidate cache
    await clearNoteCaches(req.user._id);

    res.status(200).json({message: result.updatedNote.isArchived ? "Note archived" : "Note unarchived" , note: result.updatedNote});
})

export const searchAllNotes = catchAsync(async (req, res) => {
  const { q, folderId } = req.query;
  if(!q || q.trim() === "") {
    return res.status(400).json({ message: "Search query is required"});
  }

  const notes = await NoteService.searchNote(req.user._id, q, folderId);

  res.status(200).json({
    success: true,
    count: notes.length,
    notes
  });
});

export const restoreNote = catchAsync(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const restoredNote = await NoteService.restoreNote(id, userId);
  if(!restoredNote) {
    return res.status(404).json({
      success: false,
      message: "Note not found or not in trash"
    });
  }

  // Invalidate cache
  await clearNoteCaches(userId);

  res.status(200).json({
    success: true,
    message: "Note restored!",
    note: restoredNote
  });
})

export const toggleNoteShare = catchAsync(async (req, res) => {
  const { isShared, expiresAt } = req.body;
  const { id } = req.params;

  const noteBefore = await NoteService.findNotesById(id, req.user._id);
  const oldSlug = noteBefore?.shareSlug;

  const updatedNote = await NoteService.updateShareSettings(id, req.user._id, { isShared, expiresAt });

  if(!updatedNote) {
    return res.status(404).json({ message: "Note not found"});
  }

  await clearNoteCaches(req.user._id);
  if (oldSlug) await clearSharedNoteCache(oldSlug);
  if (updatedNote.shareSlug && updatedNote.shareSlug !== oldSlug) {
    await clearSharedNoteCache(updatedNote.shareSlug);
  }

  res.status(200).json({
    success: true,
    message: isShared ? "Note is now public" : "Note is now private",
    note: updatedNote
  });
})

export const getSharedNote = catchAsync(async (req, res) => {
  const result = await NoteService.getPublicSharedNote(req.params.slug);
  if (result.status !== 200) {
    return res.status(result.status).json({ message: result.message });
  }
  return res.status(200).json(result.data);
});