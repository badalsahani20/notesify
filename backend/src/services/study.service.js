import { executeOpenRouter, PRIMARY_MODEL, QUICK_MODEL } from "./ai.service.js";
import Notes from "../models/notes.model.js";
import FlashCard from "../models/flashCard.model.js";
import Quiz from "../models/quiz.model.js";
import { stripHtml } from "../utils/stripHtml.js";

const createStudyError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const extractWeakSpotHistory = (chatHistory = []) =>
  chatHistory.filter((h) => h.role === "user").slice(-6);

const resolveOwnedNote = async (noteId, userId) => {
  const note = await Notes.findOne({ _id: noteId, user: userId }).lean();
  if (!note) {
    throw createStudyError(404, "Note not found");
  }
  const plainText = note.content ? stripHtml(note.content) : "";
  if (plainText.trim().length < 100) {
    throw createStudyError(
      400,
      "Note is too short to generate study material (minimum 100 characters)"
    );
  }
  return {
    noteContent: plainText,
    chatHistory: extractWeakSpotHistory(note.chatHistory),
  };
};

const STUDY_COACH_PROMPT = `You are Iris, a focused study coach.
Questioning rules:
- Favor "why" and "how" over rote trivia.
- Design plausible distractors that test common misconceptions, not obvious fakes.
- Keep explanations concise and grounded in the source note.`;

const buildWeakSpotHint = (chatHistory = []) => {
  const userTurns = chatHistory.filter((h) => h.role === "user").slice(-6);
  if (userTurns.length === 0) return "";
  return `\n\nIMPORTANT — Recent user questions/struggles:\n${userTurns
    .map((h) => `- ${h.content.slice(0, 200)}`)
    .join("\n")}\nPrioritize items that reinforce these weak areas.`;
};

// ─── INTERNAL HELPERS ────────────────────────────────────────────────────────

const executeStudyGeneration = async (systemPrompt, userPrompt) => {
  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];

  try {
    const raw = await executeOpenRouter(PRIMARY_MODEL, messages, false, false);
    return raw;
  } catch (err) {
    console.warn("⚠️ Primary model failed, falling back to Qwen:", err.message);
    const raw = await executeOpenRouter(
      QUICK_MODEL,
      messages,
      false,
      false,
    );
    return raw;
  }
};

/**
 * Checks if the note content is actually meaningful enough for study material.
 * Detects gibberish, random keyboard mashing, or extreme brevity.
 */
const validateStudyContent = async (noteContent) => {
  if (!noteContent || noteContent.trim().length < 100) {
    return {
      isValid: false,
      reason: "Note is too short (minimum 100 characters).",
    };
  }

  const systemPrompt = `You are a Content Auditor. Your only task is to determine if the provided text contains meaningful, educational information that can be turned into a quiz or flashcards.
  
  Reject (isValid: false) if:
  - The text is gibberish or random keyboard mashing (e.g., "asdfasdf", "hjklhjkl").
  - The text is just a list of random words with no context.
  - The text is too shallow or lacks factual substance.
  
  Approve (isValid: true) if:
  - The text explains concepts, facts, stories, or instructions.
  
  Return ONLY JSON: { "isValid": boolean, "reason": "short explanation if false" }`;

  try {
    // Use the faster model for this simple check
    const raw = await executeOpenRouter(
      QUICK_MODEL,
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Audit this text:\n\n${noteContent.slice(0, 1000)}` },
      ],
      false,
      false,
      100 // Set maxTokens to 100 for the audit
    );

    const result = safeParseStudyJson(raw, "content-audit");
    return result;
  } catch (err) {
    console.error("❌ Content audit failed, bypassing:", err.message);
    return { isValid: true }; // Bypass on error to avoid blocking the user
  }
};

/**
 * Safely parses a JSON string returned by the model.
 * Strips markdown code fences if the model ignored the instruction.
 *
 * @param {string} raw          - Raw string from the model
 * @param {string} context      - Label used in error messages ("flashcards" | "quiz")
 * @returns {object} Parsed JSON object
 */
const safeParseStudyJson = (raw, context) => {
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```[a-z]*\n?|```$/gi, "").trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    console.error(
      `❌ JSON parse failed for ${context}:`,
      cleaned.slice(0, 200),
    );
    throw new Error(
      `AI returned malformed JSON for ${context}. Please try regenerating.`,
    );
  }
};

// ─── EXPORTED SERVICES ───────────────────────────────────────────────────────

/**
 * Generates flashcards from a note's plain-text content.
 * Optionally uses chat history to identify and target weak spots.
 *
 * @param {string} noteContent               - Plain text of the note (HTML already stripped)
 * @param {object} options
 * @param {number}   options.count           - Number of cards to generate (default: 12)
 * @param {Array}    options.chatHistory     - Recent Iris chat turns for weak-spot detection
 * @param {string}   options.modelStyle      - "deepseek" | "qwen" | "gemini" (default: "deepseek")
 * @returns {Promise<Array>} Array of { front, back, difficulty } card objects
 */
export const generateFlashcardsFromNote = async (
  noteContent,
  { count = 12, chatHistory = [] } = {},
) => {
  // 1. Semantic Validation
  const audit = await validateStudyContent(noteContent);
  if (audit.isValid === false) {
    throw new Error(audit.reason || "Content is not suitable for flashcards.");
  }

  const weakSpotHint = buildWeakSpotHint(chatHistory);

  const systemPrompt = `${STUDY_COACH_PROMPT}\n\nTask: Generate exactly ${count} flashcards from the provided note.\nEach card must have:\n- "front": a concise question or term\n- "back": a clear answer or definition\n- "difficulty": one of "easy", "medium", "hard"\n\nReturn ONLY valid JSON. No markdown, no code fences, no explanation.\nFormat: { "cards": [{ "front": "...", "back": "...", "difficulty": "medium" }] }`;

  const userPrompt = `Note content:\n${noteContent.slice(0, 7500)}${weakSpotHint}`;

  const raw = await executeStudyGeneration(systemPrompt, userPrompt);
  const parsed = safeParseStudyJson(raw, "flashcards");

  if (!Array.isArray(parsed?.cards))
    throw new Error("AI response missing 'cards' array.");
  return parsed.cards;
};

/**
 * Generates quiz questions from a note's plain-text content.
 * Supports MCQ, True/False, and Short Answer. Chat history drives weak-spot weighting.
 *
 * @param {string} noteContent               - Plain text of the note (HTML already stripped)
 * @param {object} options
 * @param {number}   options.count           - Number of questions (default: 10)
 * @param {string[]} options.types           - Question types (default: all three)
 * @param {Array}    options.chatHistory     - Recent Iris chat turns for weak-spot targeting
 * @param {string}   options.modelStyle      - "deepseek" | "qwen" | "gemini" (default: "deepseek")
 * @returns {Promise<Array>} Array of question objects
 */
export const generateQuizFromNote = async (
  noteContent,
  {
    count = 10,
    types = ["mcq", "true_false", "short_answer"],
    chatHistory = [],
  } = {},
) => {
  // 1. Semantic Validation
  const audit = await validateStudyContent(noteContent);
  if (audit.isValid === false) {
    throw new Error(audit.reason || "Content is not suitable for a quiz.");
  }

  const weakSpotHint = buildWeakSpotHint(chatHistory);

  const typeInstructions = {
    mcq: "For MCQ: provide exactly 4 options (A/B/C/D). One must be correct. Distractors should test misconceptions.",
    true_false: 'For True/False: answer must be exactly "True" or "False".',
    short_answer:
      "For Short Answer: expected answer should be 1–2 sentences. Accept minor wording variations.",
  };
  const activeInstructions = types
    .map((t) => typeInstructions[t])
    .filter(Boolean)
    .join("\n");

  const systemPrompt = `${STUDY_COACH_PROMPT}\n\nTask: Generate exactly ${count} quiz questions from the provided note.\nAllowed question types: ${types.join(", ")}.\n\n${activeInstructions}\n\nEvery question must include an "explanation" field — a concise reason why the answer is correct, referencing the note.\n\nReturn ONLY valid JSON. No markdown, no code fences.\nFormat:\n{\n  "questions": [\n    {\n      "type": "mcq",\n      "question": "...",\n      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],\n      "answer": "A. ...",\n      "explanation": "..."\n    }\n  ]\n}`;

  const userPrompt = `Note content:\n${noteContent.slice(0, 10000)}${weakSpotHint}`;

  const raw = await executeStudyGeneration(systemPrompt, userPrompt);
  const parsed = safeParseStudyJson(raw, "quiz");

  if (!Array.isArray(parsed?.questions))
    throw new Error("AI response missing 'questions' array.");
  return parsed.questions;
};

/**
 * Evaluates a user's Feynman-style "Teach Back" explanation against the note.
 */
export const evaluateTeachBackFromNote = async (
  noteContent,
  explanation,
  conceptPrompt = ""
) => {
  const cleanExplanation = typeof explanation === "string" ? explanation.trim() : "";
  if (cleanExplanation.length < 15) {
    throw new Error("Write at least a sentence or two explaining the concept first.");
  }

  const systemPrompt = `You are Iris evaluating a student's Feynman ("Teach Back") explanation against their note.
Be encouraging, concrete, and concise.
Return ONLY valid JSON. No markdown, no code fences.
Format:
{
  "nailed": ["1-3 short bullet points of concepts the user explained accurately"],
  "gaps": ["1-2 specific missing details or misconceptions from the note, or empty array if complete"],
  "nextConcept": "A short follow-up prompt/concept from the note for the user to explain next (e.g. 'Explain how fault isolation works between services.')"
}`;

  const focusLine = conceptPrompt?.trim()
    ? `\nTarget concept the user was asked to explain: "${conceptPrompt.trim()}"`
    : "";

  const userPrompt = `Source note:\n${noteContent.slice(0, 6500)}${focusLine}\n\nUser's explanation:\n${cleanExplanation.slice(0, 2000)}`;

  const raw = await executeStudyGeneration(systemPrompt, userPrompt);
  const parsed = safeParseStudyJson(raw, "teach-back");

  return {
    nailed: Array.isArray(parsed?.nailed) ? parsed.nailed.slice(0, 4) : [],
    gaps: Array.isArray(parsed?.gaps) ? parsed.gaps.slice(0, 3) : [],
    nextConcept:
      typeof parsed?.nextConcept === "string" && parsed.nextConcept.trim()
        ? parsed.nextConcept.trim()
        : "Pick another key section from this note and explain it in 2-4 sentences.",
  };
};

/**
 * Generates a structured Cheat Sheet from the note.
 */
export const generateCheatSheetFromNote = async (noteContent) => {
  const audit = await validateStudyContent(noteContent);
  if (audit.isValid === false) {
    throw new Error(audit.reason || "Content is not suitable for a cheat sheet.");
  }

  const systemPrompt = `You are Iris building a concise, high-signal Cheat Sheet from the user's note.
Return ONLY valid JSON. No markdown, no code fences.
Format:
{
  "summary": "2-sentence high-level overview of the note",
  "keyTerms": [
    { "term": "Short term", "definition": "Crisp 1-sentence definition" }
  ],
  "takeaways": ["3-5 core rules, mechanisms, or facts"],
  "pitfalls": ["1-3 common mistakes, edge cases, or things not to confuse"]
}`;

  const userPrompt = `Note content:\n${noteContent.slice(0, 7500)}`;
  const raw = await executeStudyGeneration(systemPrompt, userPrompt);
  const parsed = safeParseStudyJson(raw, "cheat-sheet");

  return {
    summary: typeof parsed?.summary === "string" ? parsed.summary.trim() : "",
    keyTerms: Array.isArray(parsed?.keyTerms) ? parsed.keyTerms.slice(0, 8) : [],
    takeaways: Array.isArray(parsed?.takeaways) ? parsed.takeaways.slice(0, 6) : [],
    pitfalls: Array.isArray(parsed?.pitfalls) ? parsed.pitfalls.slice(0, 4) : [],
  };
};

// ─── PERSISTENCE + SERVICE ORCHESTRATION ─────────────────────────────────────

export const createAndSaveFlashcards = async (noteId, userId, { count = 12 } = {}) => {
  const { noteContent, chatHistory } = await resolveOwnedNote(noteId, userId);
  const cards = await generateFlashcardsFromNote(noteContent, { count, chatHistory });

  const deck = await FlashCard.findOneAndUpdate(
    { note: noteId, user: userId },
    { cards, generatedAt: new Date() },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return {
    deckId: deck._id,
    cards: deck.cards,
    generatedAt: deck.generatedAt,
    weakSpotsUsed: chatHistory.length > 0,
  };
};

export const getSavedFlashcards = async (noteId, userId) => {
  const noteExists = await Notes.exists({ _id: noteId, user: userId });
  if (!noteExists) {
    throw createStudyError(404, "Note not found");
  }

  const deck = await FlashCard.findOne({ note: noteId, user: userId }).lean();
  if (!deck) {
    throw createStudyError(404, "No flashcards found for this note. Generate some first!");
  }

  return {
    deckId: deck._id,
    cards: deck.cards,
    generatedAt: deck.generatedAt,
  };
};

export const deleteSavedFlashcards = async (noteId, userId) => {
  const deleted = await FlashCard.findOneAndDelete({ note: noteId, user: userId });
  if (!deleted) {
    throw createStudyError(404, "No flashcard deck found");
  }
};

export const createAndSaveQuiz = async (
  noteId,
  userId,
  { count = 10, types = ["mcq", "true_false", "short_answer"] } = {}
) => {
  const { noteContent, chatHistory } = await resolveOwnedNote(noteId, userId);
  const questions = await generateQuizFromNote(noteContent, {
    count,
    types,
    chatHistory,
  });

  const quiz = await Quiz.findOneAndUpdate(
    { note: noteId, user: userId },
    { questions, generatedAt: new Date() },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return {
    quizId: quiz._id,
    questions: quiz.questions,
    generatedAt: quiz.generatedAt,
    weakSpotsUsed: chatHistory.length > 0,
  };
};

export const getSavedQuiz = async (noteId, userId) => {
  const noteExists = await Notes.exists({ _id: noteId, user: userId });
  if (!noteExists) {
    throw createStudyError(404, "Note not found");
  }

  const quiz = await Quiz.findOne({ note: noteId, user: userId }).lean();
  if (!quiz) {
    throw createStudyError(404, "No quiz found for this note. Generate one first!");
  }

  return {
    quizId: quiz._id,
    questions: quiz.questions,
    attempts: quiz.attempts,
    generatedAt: quiz.generatedAt,
  };
};

export const recordQuizAttempt = async (noteId, userId, { score, total }) => {
  const quiz = await Quiz.findOneAndUpdate(
    { note: noteId, user: userId },
    { $push: { attempts: { score, total, completedAt: new Date() } } },
    { new: true }
  );

  if (!quiz) {
    throw createStudyError(404, "No quiz found for this note");
  }

  return {
    attempts: quiz.attempts,
    latestScore: { score, total, percentage: Math.round((score / total) * 100) },
  };
};

export const deleteSavedQuiz = async (noteId, userId) => {
  const deleted = await Quiz.findOneAndDelete({ note: noteId, user: userId });
  if (!deleted) {
    throw createStudyError(404, "No quiz found");
  }
};

export const evaluateNoteTeachBack = async (
  noteId,
  userId,
  { explanation, conceptPrompt } = {}
) => {
  const { noteContent } = await resolveOwnedNote(noteId, userId);
  return evaluateTeachBackFromNote(noteContent, explanation, conceptPrompt);
};

export const createNoteCheatSheet = async (noteId, userId) => {
  const { noteContent } = await resolveOwnedNote(noteId, userId);
  return generateCheatSheetFromNote(noteContent);
};
