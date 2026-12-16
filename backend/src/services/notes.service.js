import mongoose from "mongoose";
import Notes from "../models/notes.model.js";
import { redis } from "../../config/redis.js";
import { getWelcomeNote } from "../utils/welcomeNote.js";
import { nanoid } from "nanoid";
import { stripHtml } from "../utils/stripHtml.js";
import {
    clearNoteTombstone,
    recordNoteTombstones,
} from "./tombstone.service.js";
// Bypasses the Mongoose pre('find') hook while matching missing fields on old docs
const ANY_ARCHIVE_STATE = { $in: [true, false, null] };

export const findUserNotes = async (userId) => {
    return await Notes.find({ user: userId, isDeleted: { $ne: true }, isArchived: { $ne: true }}).select("-embedding").sort({
        pinned: -1,
        updatedAt: -1,
    });
}

export const clearNoteCaches = async (userId) =>
    Promise.all([
        redis.del(`notes:${userId}`),
        redis.del(`notes:archive:${userId}`),
    ]).catch((err) => console.warn("[Redis] clearNoteCaches failed:", err?.message || err));

export const clearSharedNoteCache = async (slug) => {
    if (!slug) return;
    try {
        await redis.del(`shared_note:${slug}`);
    } catch (err) {
        console.warn("[Redis] clearSharedNoteCache failed:", err?.message || err);
    }
};

const getCachedListWithLock = async (cacheKey, lockKey, fetcher, { cacheEmpty = false } = {}) => {
    try {
        const cached = await redis.get(cacheKey);
        if (cached) return cached;

        const lock = await redis.set(lockKey, "1", { nx: true, ex: 5 });
        if (lock) {
            const list = (await fetcher()) || [];
            if (cacheEmpty || list.length > 0) {
                await redis.set(cacheKey, list, { ex: 3600 }).catch(() => {});
            }
            await redis.del(lockKey).catch(() => {});
            return list;
        }

        await new Promise((resolve) => setTimeout(resolve, 100));
        const retryCache = await redis.get(cacheKey);
        if (retryCache) return retryCache;

        return (await fetcher()) || [];
    } catch (err) {
        console.warn(`[Redis] ${cacheKey} cache error, falling back to DB:`, err?.message || err);
        return (await fetcher()) || [];
    }
};

export const getCachedUserNotes = (userId) =>
    getCachedListWithLock(
        `notes:${userId}`,
        `lock:notes:${userId}`,
        () => findUserNotes(userId),
        { cacheEmpty: false }
    );

export const getCachedArchivedNotes = (userId) =>
    getCachedListWithLock(
        `notes:archive:${userId}`,
        `lock:notes:archive:${userId}`,
        () => findArchivedNotes(userId),
        { cacheEmpty: true }
    );

export const getPublicSharedNote = async (slug) => {
    const cacheKey = `shared_note:${slug}`;

    try {
        const cachedData = await redis.get(cacheKey);
        if (cachedData) {
            const parsedCache = typeof cachedData === "string" ? JSON.parse(cachedData) : cachedData;
            if (parsedCache.noteId) {
                Notes.updateOne({ _id: parsedCache.noteId }, { $inc: { shareViews: 1 } })
                    .setOptions({ timestamps: false })
                    .catch(console.error);
            }
            return {
                status: 200,
                data: {
                    title: parsedCache.title,
                    content: parsedCache.content,
                    updatedAt: parsedCache.updatedAt,
                },
            };
        }
    } catch (cacheErr) {
        console.warn("[getSharedNote] Redis cache get failed, falling back to DB:", cacheErr.message || cacheErr);
    }

    const result = await findByShareSlug(slug);
    if (!result) {
        return { status: 404, message: "Note link invalid or disabled" };
    }
    if (result.expired) {
        return { status: 410, message: "This share link has expired" };
    }

    const responseData = {
        noteId: result.note._id,
        title: result.note.title,
        content: result.note.content,
        updatedAt: result.note.updatedAt,
    };

    let ttl = 3600;
    if (result.note.shareExpiresAt) {
        const secondsUntilExpiry = Math.floor((new Date(result.note.shareExpiresAt).getTime() - Date.now()) / 1000);
        if (secondsUntilExpiry <= 0) {
            return { status: 410, message: "This share link has expired" };
        }
        ttl = Math.min(ttl, secondsUntilExpiry);
    }

    try {
        await redis.set(cacheKey, JSON.stringify(responseData), { ex: ttl });
    } catch (cacheErr) {
        console.warn("[getSharedNote] Redis cache set failed:", cacheErr.message || cacheErr);
    }

    return {
        status: 200,
        data: {
            title: responseData.title,
            content: responseData.content,
            updatedAt: responseData.updatedAt,
        },
    };
};

export const findArchivedNotes = async (userId) => {
    return await Notes.find({ user: userId, isDeleted: false, isArchived: true }).select("-embedding").sort({
        pinned: -1,
        updatedAt: -1,
    });
}

export const createNewNote = async (userId, noteData) => {
    const note = await Notes.create({
        user: userId,
        ...noteData
    });

    // A client may reuse an _id that was previously hard-deleted. Clearing the
    // tombstone is best-effort: failing it must not fail the note creation.
    await clearNoteTombstone(userId, note._id).catch((err) => {
        console.warn("[Notes] Failed to clear note tombstone:", err);
    });

    return note;
};

export const createWelcomeNote = async (userId) => {
    const welcomeNote = getWelcomeNote();
    return await createNewNote(userId, welcomeNote);
};

export const updateNoteWithVersionCheck = async (
    noteId,
    userId,
    clientVersion,
    updateData
) => {
    const updatedNote = await Notes.findOneAndUpdate({ _id: noteId, user: userId, version: clientVersion, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE },
        {
            $set: updateData,
            $inc: { version: 1 }
        },
        { new: true }
    );
    if (!updatedNote) {
        //Either note not found or version mismatch. We need to check which one it is.
        const existingNote = await Notes.findOne({ _id: noteId, user: userId, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE });
        if (!existingNote) {
            return null; // Note not found
        }
        return { conflict: true, serverNote: existingNote }; // Version mismatch
    }

    return { updatedNote };
}

export const findNotesById = async (noteId, userId) => {
    return await Notes.findOne({ _id: noteId, user: userId, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE });
};

export const stampNoteAccess = async (noteId, userId) => {
    await Notes.updateOne(
        { _id: noteId, user: userId },
        { $set: { lastAccessedAt: new Date() } }
    ).setOptions({ timestamps: false });
};

export const removeNote = async (noteId, userId, clientVersion) => {
    // 1. Find the note first to check the version
    const existingNote = await Notes.findOne({ _id: noteId, user: userId, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE });
    if (!existingNote) {
        return null; // Note not found
    }
    // 2. Check for version conflict
    if(clientVersion !== existingNote.version) {
        return {conflict: true, serverNote: existingNote}; // Version mismatch
    }

    // 3. Soft delete: we can either remove the note or set a "deleted" flag. Here we choose to remove it.
    existingNote.isDeleted = true;
    existingNote.version += 1; // Increment version on delete as well

    return await existingNote.save();
}

export const flipPinStatus = async (noteId, userId, clientVersion) => {
    const existingNote = await Notes.findOne({
        _id: noteId,
        user: userId,
        isDeleted: { $ne: true },
        isArchived: ANY_ARCHIVE_STATE,
    });

    if (!existingNote) {
        return null;
    }

    if (clientVersion !== existingNote.version) {
        return { conflict: true, serverNote: existingNote };
    }

    const updatedNote = await Notes.findOneAndUpdate(
        { _id: noteId, user: userId, version: clientVersion, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE },
        [
            {
                $set: {
                    pinned: { $not: "$pinned" },
                    version: { $add: ["$version", 1] }
                }
            }
        ],
        { new: true }
    );

    if (!updatedNote) {
        const serverNote = await Notes.findOne({ _id: noteId, user: userId, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE });
        if (!serverNote) {
            return null;
        }
        return { conflict: true, serverNote };
    }

    return { updatedNote };
}

export const flipArchiveStatus = async (noteId, userId, clientVersion) => {
    const existingNote = await Notes.findOne({
        _id: noteId,
        user: userId,
        isDeleted: { $ne: true },
        isArchived: ANY_ARCHIVE_STATE,
    });

    if (!existingNote) {
        return null;
    }

    if (clientVersion !== existingNote.version) {
        return { conflict: true, serverNote: existingNote };
    }

    const updatedNote = await Notes.findOneAndUpdate(
        { _id: noteId, user: userId, version: clientVersion, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE },
        [
            {
                $set: {
                    isArchived: { $not: "$isArchived" },
                    version: { $add: ["$version", 1] }
                }
            }
        ],
        { new: true }
    );

    if (!updatedNote) {
        const serverNote = await Notes.findOne({ _id: noteId, user: userId, isDeleted: { $ne: true }, isArchived: ANY_ARCHIVE_STATE });
        if (!serverNote) {
            return null;
        }
        return { conflict: true, serverNote };
    }

    return { updatedNote };
}

export const searchNote = async (userId, query, folderId = null, tags = []) => {
    const baseFilter = {
        user: userId,
        isDeleted: { $ne: true },
        isArchived: { $ne: true }
    };

    if (folderId && folderId !== null && folderId !== 'undefined') {
        baseFilter.folder = folderId;
    }

    if (Array.isArray(tags) && tags.length > 0) {
        baseFilter.tags = { $all: tags };
    }

    // Escape regex special characters so queries like "C++", "(notes)", "[todo]" don't break RegExp
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const searchRegex = new RegExp(escapedQuery, 'i');
    const normalizedTagQuery = query.trim().replace(/^#+/, "").toLowerCase();

    // 1. Try high-performance full-text index first if available
    try {
        const textFilter = {
            ...baseFilter,
            isDeleted: false, // Required equality predicate for compound text index
            $text: { $search: query }
        };

        const [textNotes, taggedNotes] = await Promise.all([
            Notes.find(textFilter).select({ score: { $meta: "textScore" }, embedding: 0 }).sort({ score: { $meta: textScore }}),
            normalizedTagQuery ? Notes.find({ ...baseFilter, tags: normalizedTagQuery }).select("-embedding").limit(20) : [],
        ]);

        const seen = new Set();
        const merged = [];
        
        for (const n of [...textNotes, ...taggedNotes]) {
        const id = String(n._id);
        if (seen.has(id)) continue;
        seen.add(id);
        merged.push(n);

        if (merged.length > 0) {
        return merged;
    }
    }
        
    } catch (err) {
        // Log diagnostic warning and gracefully recover via regex search below
        console.warn("⚠️ [NotesService] Full-text index unavailable or rejected, using regex fallback:", err.message);
    }

    // 2. Reliable fallback: Regex across title and content
    return await Notes.find({
        ...baseFilter,
        $or: [
            { title: { $regex: searchRegex } },
            { content: { $regex: searchRegex } },
            { tags: { $regex: searchRegex } }
        ]
    }).select("-embedding").sort({ updatedAt: -1 });
};

export const permanentlyRemoveNote = async (noteId, userId) => {
    const existingNote = await Notes.findOne({
        _id: noteId,
        user: userId,
        isDeleted: true,
        isArchived: { $in: [true, false, null] },
    });

    if (!existingNote) {
        return null;
    }

    // Write the tombstone first. If the process dies between these operations,
    // clients may briefly remove a note that still exists; the next full
    // resync restores it. The reverse order would permanently lose the delete.
    await recordNoteTombstones(userId, [existingNote._id]);

    return await Notes.findOneAndDelete({
        _id: noteId,
        user: userId,
        isDeleted: true,
        isArchived: { $in: [true, false, null] },
    });
};


export const updateShareSettings = async (noteId, userId, { isShared, expiresAt}) => {
    const note = await Notes.findOne({ _id: noteId, user: userId, isDeleted: { $ne: true }});
    
    if(!note) return null;

    if (isShared) {
        if (!note.shareSlug) {
            note.shareSlug = nanoid(10);
        }
        note.isShared = true;
        // Fallback to 24 hours if no expiry is provided (or if 'Forever' was somehow sent)
        note.shareExpiresAt = expiresAt ? new Date(expiresAt) : new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours in ms
    } else {
        note.isShared = false;
        note.shareSlug = undefined; // Hard delete the slug so the next share creates a new one
        note.shareExpiresAt = null;
        note.shareViews = 0;
    }

    note.version += 1;

    return await note.save();
};

export const findByShareSlug = async (slug) => {
    const note = await Notes.findOne({
        shareSlug: slug,
        isShared: true,
        isDeleted: { $ne: true }
    });

    if(!note) return null;

    //Check if the link has expired/
    if( note.shareExpiresAt && new Date() > note.shareExpiresAt) {
        // Hard-delete expired link from DB
        note.isShared = false;
        note.shareSlug = undefined;
        note.shareExpiresAt = null;
        note.shareViews = 0;
        await note.save();
        return {expired: true};
    }

    //Increment views in the background. View counts are not content changes,
    //so they must not bump updatedAt and create delta-sync noise.
    Notes.updateOne({ _id: note._id }, { $inc: {shareViews: 1}})
        .setOptions({ timestamps: false })
        .catch(err => {
        console.error("Failed to increment share views:", err);
    });

    return { note };
};

/**
 * Retrieve complete note content snapshot for an authenticated user.
 * Used by server-side AI tool executors (e.g. get_note_content).
 */
export const getNoteContentForUser = async (noteId, userId) => {
  if (!noteId || !mongoose.Types.ObjectId.isValid(noteId)) {
    throw new Error("Invalid noteId");
  }

  const note = await Notes.findOne({
    _id: noteId,
    user: userId,
    isDeleted: { $ne: true },
  }).lean();

  if (!note) {
    return null;
  }

  return {
    noteId: note._id.toString(),
    title: note.title || "Untitled",
    version: note.version ?? 1,
    content: stripHtml(note.content),
  };
};
