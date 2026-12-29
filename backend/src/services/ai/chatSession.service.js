import crypto from "node:crypto";
import mongoose from "mongoose";
import GlobalChatSession from "../../models/globalChatSession.model.js";
import { generateConversationTitle } from "../title.service.js";
import { cleanSessionTitle } from "../../utils/hashText.js";
import { parseIrisResponse } from "../../utils/parseIrisResponse.js";
import { getChatAttachmentBundleForUser } from "../chatAttachment.service.js";

/**
 * Resolve the active conversation (global or note-scoped), creating it when
 * needed, and normalize the history sent to the model.
 */
export const resolveChatSession = async ({ userId, body = {} }) => {
  const { sessionId } = body;
  const noteId = body.noteId || null;
  const isGlobalChat =
    !noteId &&
    typeof body.noteId === "undefined" &&
    typeof body.noteContext === "undefined" &&
    typeof body.structuredContext === "undefined";

  let session = null;
  let history = [];
  let summary = "";
  let activeAttachmentBundle = null;

  if (isGlobalChat) {
    if (sessionId) {
      session = await GlobalChatSession.findOne({
        _id: sessionId,
        user: userId,
      });
    }
    if (session) {
      let needsSave = false;
      let currentMaxSeq = 0;
      history = session.messages.map((m) => {
        if (!m.id) {
          m.id = crypto.randomUUID();
          needsSave = true;
        }
        if (typeof m.seq !== "number" || m.seq <= currentMaxSeq) {
          m.seq = currentMaxSeq + 1;
          needsSave = true;
        }
        currentMaxSeq = m.seq;
        return {
          id: m.id,
          seq: m.seq,
          role: m.role,
          content: m.content,
          toolCalls: m.toolCalls,
        };
      });
      if (needsSave) {
        session.save().catch((err) =>
          console.warn("Failed to persist legacy message IDs/seq:", err.message),
        );
      }
      summary = session.summary || "";
      activeAttachmentBundle = session.activeAttachmentBundle || null;
    }
  } else {
    history = Array.isArray(body.history) ? body.history : [];
  }

  let activeSessionId = sessionId;
  let activeSession = session;

  if (isGlobalChat && !activeSessionId) {
    const newSession = await GlobalChatSession.create({
      user: userId,
      scope: "global",
      noteId: null,
      messages: [],
      chatMode: body.chatMode || "casual",
    });
    activeSessionId = newSession._id;
    activeSession = newSession;
  } else if (!isGlobalChat && noteId && noteId !== "new" && mongoose.isValidObjectId(noteId)) {
    session = await GlobalChatSession.findOne({
      user: userId,
      scope: "note",
      noteId,
    });

    if (!session) {
      session = await GlobalChatSession.create({
        user: userId,
        scope: "note",
        noteId,
        title: "Note Chat",
        messages: [],
        chatMode: body.chatMode || "casual",
      });
    }

    activeSessionId = session._id;
    activeSession = session;
    activeAttachmentBundle = session.activeAttachmentBundle || null;
  }

  if (activeSession && body.chatMode && activeSession.chatMode !== body.chatMode) {
    activeSession.chatMode = body.chatMode;
    await activeSession.save();
  }

  return {
    isGlobalChat,
    noteId,
    session,
    history,
    summary: summary || "",
    activeSessionId,
    activeSession,
    activeAttachmentBundle,
  };
};

/**
 * Persist a completed user/assistant turn and trigger title generation when
 * the conversation is still untitled.
 */
export const persistChatTurn = async ({
  message,
  finalReply,
  imageBase64,
  sessionId,
  session,
  summary = "",
  toolCalls = [],
  attachmentBundleId = null,
  userId = null,
}) => {
  const isImageUrl =
    typeof imageBase64 === "string" && /^https?:\/\//i.test(imageBase64);
  const safeUserContent = imageBase64
    ? `${isImageUrl ? `[Attached Image](${imageBase64})` : "[Attached Image]"}\n${message}`.trim()
    : message;

  const sessionToUpdate =
    session ||
    (userId
      ? await GlobalChatSession.findOne({ _id: sessionId, user: userId })
      : await GlobalChatSession.findById(sessionId));
  if (!sessionToUpdate) return;

  const safeAssistantContent =
    finalReply?.trim() ||
    (toolCalls.some((t) => t.tool === "ask_question")
      ? "I asked a clarifying question to help proceed."
      : toolCalls.length > 0
        ? "Action completed."
        : "");

  if (!safeAssistantContent && toolCalls.length === 0) {
    console.warn(
      "Skipping chat persistence because assistant reply and tool calls were both empty.",
    );
    return;
  }

  const lastSeq =
    sessionToUpdate.messages.length > 0
      ? sessionToUpdate.messages[sessionToUpdate.messages.length - 1].seq ||
        sessionToUpdate.messages.length
      : 0;

  sessionToUpdate.messages.push(
    { id: crypto.randomUUID(), seq: lastSeq + 1, role: "user", content: safeUserContent },
    {
      id: crypto.randomUUID(),
      seq: lastSeq + 2,
      role: "assistant",
      content: safeAssistantContent,
      toolCalls,
    },
  );
  if (summary) sessionToUpdate.summary = summary;
  if (attachmentBundleId) sessionToUpdate.activeAttachmentBundle = attachmentBundleId;
  await sessionToUpdate.save();

  const userTurnCount = sessionToUpdate.messages.filter((msg) => msg.role === "user").length;
  const isUntitled = !sessionToUpdate.title || sessionToUpdate.title === "New Chat";

  const shouldGenerateTitle =
    (isUntitled && userTurnCount >= 1) ||
    (sessionToUpdate.title === "New Conversation" && userTurnCount === 2);

  if (shouldGenerateTitle) {
    console.log("🏷️ Generating conversation title for session:", sessionId);

    generateConversationTitle(sessionToUpdate.messages, {
      userId: sessionToUpdate.user,
    })
      .then((title) => {
        const cleanTitle = cleanSessionTitle(title);
        console.log("✅ Conversation title generated:", cleanTitle);
        return GlobalChatSession.findByIdAndUpdate(sessionToUpdate._id, {
          title: cleanTitle,
        }).exec();
      })
      .catch((err) => console.error("❌ Title update failed:", err.message));
  }
};

export const getChatSessionView = async ({ userId, sessionId }) => {
  const session = await GlobalChatSession.findOne({
    _id: sessionId,
    user: userId,
  }).lean();

  if (!session) return null;

  const activeAttachmentBundle = await getChatAttachmentBundleForUser({
    bundleId: session.activeAttachmentBundle,
    userId,
  });

  return {
    messages: session.messages.map((message) => ({
      ...message,
      segments:
        message.role === "assistant"
          ? parseIrisResponse(message.content)
          : undefined,
    })),
    title: cleanSessionTitle(session.title),
    chatMode: session.chatMode,
    pendingInteraction: session.pendingInteraction || null,
    activeAttachmentBundle,
  };
};

export const deleteChatSession = async ({ userId, sessionId }) => {
  const session = await GlobalChatSession.findOneAndDelete({
    _id: sessionId,
    user: userId,
    $or: [{ scope: "global" }, { scope: { $exists: false } }],
  });

  return session ? String(session._id) : null;
};

export const listChatSessions = async ({ userId, query = {} }) => {
  const requestedLimit = Number.parseInt(query.limit, 10);
  const limit = Math.min(
    Math.max(Number.isFinite(requestedLimit) ? requestedLimit : 30, 1),
    50,
  );
  const filter = {
    user: userId,
    $or: [{ scope: "global" }, { scope: { $exists: false } }],
    "messages.0": { $exists: true },
  };

  if (query.cursor) {
    try {
      const cursor = JSON.parse(
        Buffer.from(String(query.cursor), "base64url").toString("utf8"),
      );
      const cursorDate = new Date(cursor.updatedAt);

      if (cursor.id && mongoose.isValidObjectId(cursor.id) && !Number.isNaN(cursorDate.getTime())) {
        filter.$and = [
          {
            $or: [
              { updatedAt: { $lt: cursorDate } },
              { updatedAt: cursorDate, _id: { $lt: cursor.id } },
            ],
          },
        ];
      }
    } catch {
      // Ignore an invalid cursor and return the first page.
    }
  }

  const sessions = await GlobalChatSession.find(filter)
    .select("title updatedAt") // only what the sidebar needs
    .sort({ updatedAt: -1, _id: -1 }) // newest first
    .limit(limit + 1)
    .lean();

  const hasMore = sessions.length > limit;
  const page = hasMore ? sessions.slice(0, limit) : sessions;
  const lastSession = page[page.length - 1];
  const nextCursor =
    hasMore && lastSession
      ? Buffer.from(
          JSON.stringify({
            id: String(lastSession._id),
            updatedAt: lastSession.updatedAt,
          }),
        ).toString("base64url")
      : null;

  return {
    sessions: page.map((session) => ({
      ...session,
      title: cleanSessionTitle(session.title),
    })),
    hasMore,
    nextCursor,
  };
};

export const saveSessionToolResult = async ({
  userId,
  sessionId,
  toolCallId,
  tool,
  status,
  data,
  error,
}) => {
  const session = await GlobalChatSession.findOne({
    _id: sessionId,
    user: userId,
  });

  if (!session) return null;

  let updated = false;
  for (let i = session.messages.length - 1; i >= 0; i--) {
    const msg = session.messages[i];
    if (msg.role === "assistant" && Array.isArray(msg.toolCalls)) {
      for (const tc of msg.toolCalls) {
        if ((toolCallId && tc.id === toolCallId) || (!toolCallId && tc.tool === tool)) {
          tc.status = status;
          if (data) tc.data = data;
          if (error) tc.error = error;
          updated = true;
          break;
        }
      }
      if (updated) break;
    }
  }

  if (updated) {
    session.markModified("messages");
    await session.save();
  }

  return updated;
};

export const savePendingInteraction = async ({
  session = null,
  sessionId,
  userId,
  interaction,
}) => {
  const sessionToUpdate =
    session || (await GlobalChatSession.findOne({ _id: sessionId, user: userId }));

  if (!sessionToUpdate) {
    throw new Error("Conversation not found");
  }

  sessionToUpdate.pendingInteraction = interaction;
  await sessionToUpdate.save();
};

export const clearPendingInteractionAsync = (sessionId) =>
  GlobalChatSession.findByIdAndUpdate(sessionId, {
    $set: { pendingInteraction: null },
  }).catch(() => {});

export const claimPendingInteraction = async ({ userId, interactionId, answer }) =>
  GlobalChatSession.findOneAndUpdate(
    {
      user: userId,
      "pendingInteraction.interactionId": interactionId,
      "pendingInteraction.status": "pending",
    },
    {
      $set: {
        "pendingInteraction.status": "resuming",
        "pendingInteraction.answer": answer,
        "pendingInteraction.answeredAt": new Date(),
      },
    },
    { new: true },
  );

export const revertPendingInteractionToPending = async ({
  userId,
  conversationId,
  interactionId,
  onlyIfResuming = false,
}) => {
  const filter = {
    user: userId,
    _id: conversationId,
    "pendingInteraction.interactionId": interactionId,
  };
  if (onlyIfResuming) {
    filter["pendingInteraction.status"] = "resuming";
  }

  return GlobalChatSession.findOneAndUpdate(filter, {
    $set: { "pendingInteraction.status": "pending" },
  });
};

export const setNextPendingInteraction = async ({
  userId,
  conversationId,
  interactionId,
  interaction,
}) =>
  GlobalChatSession.findOneAndUpdate(
    {
      _id: conversationId,
      user: userId,
      "pendingInteraction.interactionId": interactionId,
    },
    {
      $set: { pendingInteraction: interaction },
    },
  );

export const clearPendingInteraction = async ({
  userId,
  conversationId,
  interactionId,
}) =>
  GlobalChatSession.findOneAndUpdate(
    {
      _id: conversationId,
      user: userId,
      "pendingInteraction.interactionId": interactionId,
    },
    { $set: { pendingInteraction: null } },
  );
