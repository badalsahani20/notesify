import {
  clearCompletedTodosForUser,
  createTodoForUser,
  deleteTodoForUser,
  getTodosForUser,
  updateTodoForUser,
} from "../services/todo.service.js";

export const getTodos = async (req, res, next) => {
  try {
    const todos = await getTodosForUser(req.user.id);
    res.status(200).json(todos);
  } catch (error) {
    next(error);
  }
};

export const createTodo = async (req, res, next) => {
  try {
    const todo = await createTodoForUser(req.user.id, req.body || {});
    res.status(201).json({ todo });
  } catch (error) {
    if (error.message === "Todo title is required") {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
};

export const updateTodo = async (req, res, next) => {
  try {
    const todo = await updateTodoForUser(req.params.id, req.user.id, req.body || {});
    if (!todo) {
      return res.status(404).json({ message: "Todo not found" });
    }
    res.status(200).json({ todo });
  } catch (error) {
    if (error.message === "Todo title cannot be empty") {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
};

export const deleteTodo = async (req, res, next) => {
  try {
    const deleted = await deleteTodoForUser(req.params.id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ message: "Todo not found" });
    }
    res.status(200).json({ message: "Todo deleted", id: req.params.id });
  } catch (error) {
    next(error);
  }
};

export const clearCompletedTodos = async (req, res, next) => {
  try {
    const deletedCount = await clearCompletedTodosForUser(req.user.id);
    res.status(200).json({ message: "Completed todos cleared", deletedCount });
  } catch (error) {
    next(error);
  }
};
