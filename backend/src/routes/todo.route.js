import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import verifiedMiddleware from "../middleware/verified.middleware.js";
import {
  clearCompletedTodos,
  createTodo,
  deleteTodo,
  getTodos,
  updateTodo,
} from "../controllers/todo.controller.js";

const router = express.Router();
router.use(authMiddleware);
router.use(verifiedMiddleware);

router.get("/", getTodos);
router.post("/", createTodo);
router.delete("/completed", clearCompletedTodos);
router.put("/:id", updateTodo);
router.delete("/:id", deleteTodo);

export default router;
