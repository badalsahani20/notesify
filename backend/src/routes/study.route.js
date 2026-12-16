import { Router } from "express";
import {
  generateFlashcards,
  getFlashcards,
  deleteFlashcards,
  generateQuiz,
  getQuiz,
  saveQuizAttempt,
  deleteQuiz,
  evaluateTeachBack,
  generateCheatSheet,
} from "../controllers/study.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";
import verifiedMiddleware from "../middleware/verified.middleware.js";
import {
  aiConcurrencyLimiter,
  aiBurstLimiter,
} from "../middleware/aiRateLimit.middleware.js";

const router = Router();

router.use(authMiddleware);
router.use(verifiedMiddleware);

// Flashcards
router.post(
  "/:noteId/flashcards/generate",
  aiConcurrencyLimiter,
  aiBurstLimiter,
  generateFlashcards
);
router.get("/:noteId/flashcards",           getFlashcards);
router.delete("/:noteId/flashcards",        deleteFlashcards);

// Quiz
router.post(
  "/:noteId/quiz/generate",
  aiConcurrencyLimiter,
  aiBurstLimiter,
  generateQuiz
);
router.get("/:noteId/quiz",            getQuiz);
router.post("/:noteId/quiz/attempt",   saveQuizAttempt);
router.delete("/:noteId/quiz",         deleteQuiz);

// Teach Back (Feynman) & Cheat Sheet
router.post(
  "/:noteId/teach-back",
  aiConcurrencyLimiter,
  aiBurstLimiter,
  evaluateTeachBack
);
router.post(
  "/:noteId/cheat-sheet",
  aiConcurrencyLimiter,
  aiBurstLimiter,
  generateCheatSheet
);

export default router;