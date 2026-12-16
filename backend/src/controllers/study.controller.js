import catchAsync from "../utils/catchAsync.js";
import {
  createAndSaveFlashcards,
  getSavedFlashcards,
  deleteSavedFlashcards,
  createAndSaveQuiz,
  getSavedQuiz,
  recordQuizAttempt,
  deleteSavedQuiz,
  evaluateNoteTeachBack,
  createNoteCheatSheet,
} from "../services/study.service.js";

// ─── FLASHCARD CONTROLLERS ────────────────────────────────────────────────────

export const generateFlashcards = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  const { count = 12 } = req.body;

  const data = await createAndSaveFlashcards(noteId, req.user._id, { count });
  res.status(200).json({ success: true, data });
});

export const getFlashcards = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  const data = await getSavedFlashcards(noteId, req.user._id);
  res.status(200).json({ success: true, data });
});

export const deleteFlashcards = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  await deleteSavedFlashcards(noteId, req.user._id);
  res.status(200).json({ success: true, message: "Flashcard deck deleted" });
});

// ─── QUIZ CONTROLLERS ─────────────────────────────────────────────────────────

export const generateQuiz = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  const { count = 10, types = ["mcq", "true_false", "short_answer"] } = req.body;

  const data = await createAndSaveQuiz(noteId, req.user._id, { count, types });
  res.status(200).json({ success: true, data });
});

export const getQuiz = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  const data = await getSavedQuiz(noteId, req.user._id);
  res.status(200).json({ success: true, data });
});

export const saveQuizAttempt = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  const { score, total } = req.body;

  if (score === undefined || total === undefined) {
    return res.status(400).json({
      success: false,
      message: "score and total are required",
    });
  }

  const data = await recordQuizAttempt(noteId, req.user._id, { score, total });
  res.status(200).json({ success: true, data });
});

export const deleteQuiz = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  await deleteSavedQuiz(noteId, req.user._id);
  res.status(200).json({ success: true, message: "Quiz deleted" });
});

// ─── TEACH BACK & CHEAT SHEET CONTROLLERS ─────────────────────────────────────

export const evaluateTeachBack = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  const { explanation, conceptPrompt } = req.body;

  const data = await evaluateNoteTeachBack(noteId, req.user._id, {
    explanation,
    conceptPrompt,
  });
  res.status(200).json({ success: true, data });
});

export const generateCheatSheet = catchAsync(async (req, res) => {
  const { noteId } = req.params;
  const data = await createNoteCheatSheet(noteId, req.user._id);
  res.status(200).json({ success: true, data });
});
