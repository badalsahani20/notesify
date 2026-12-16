import mongoose from "mongoose";
import Todo from "../models/todo.model.js";

const VALID_PRIORITIES = new Set(["low", "medium", "high"]);

const normalizePriority = (priority) => {
  const value = typeof priority === "string" ? priority.trim().toLowerCase() : "";
  return VALID_PRIORITIES.has(value) ? value : "medium";
};

const normalizeDueDate = (dueDate) => {
  if (!dueDate) return null;
  const parsed = new Date(dueDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const getTodosForUser = async (userId, { status = "all" } = {}) => {
  const filter = { userId, isDeleted: false };
  if (status === "pending") filter.completed = false;
  if (status === "completed") filter.completed = true;

  return Todo.find(filter).sort({ completed: 1, createdAt: -1 }).lean();
};

export const createTodoForUser = async (userId, { _id, title, priority, dueDate }) => {
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  if (!cleanTitle) {
    throw new Error("Todo title is required");
  }

  const doc = {
    userId,
    title: cleanTitle.slice(0, 240),
    completed: false,
    priority: normalizePriority(priority),
    dueDate: normalizeDueDate(dueDate),
    completedAt: null,
    isDeleted: false,
    version: 1,
  };

  if (_id && mongoose.Types.ObjectId.isValid(_id)) {
    doc._id = _id;
  }

  const todo = await Todo.create(doc);
  return todo.toObject();
};

export const createWelcomeTodo = async (userId) => {
  return createTodoForUser(userId, {
    title: "Keep being awesome!!",
    priority: "medium",
  });
};

export const updateTodoForUser = async (todoId, userId, updates = {}) => {
  if (!mongoose.Types.ObjectId.isValid(todoId)) {
    return null;
  }

  const todo = await Todo.findOne({ _id: todoId, userId, isDeleted: false });
  if (!todo) {
    return null;
  }

  if (typeof updates.title === "string") {
    const cleanTitle = updates.title.trim();
    if (!cleanTitle) {
      throw new Error("Todo title cannot be empty");
    }
    todo.title = cleanTitle.slice(0, 240);
  }

  if (typeof updates.completed === "boolean") {
    todo.completed = updates.completed;
    todo.completedAt = updates.completed ? new Date() : null;
  }

  if (updates.priority !== undefined) {
    todo.priority = normalizePriority(updates.priority);
  }

  if (updates.dueDate !== undefined) {
    todo.dueDate = normalizeDueDate(updates.dueDate);
  }

  todo.version = (todo.version || 1) + 1;
  await todo.save();
  return todo.toObject();
};

export const findTodoByTitleForUser = async (userId, titleMatch) => {
  const query = typeof titleMatch === "string" ? titleMatch.trim() : "";
  if (!query) return null;

  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Todo.findOne({
    userId,
    isDeleted: false,
    title: { $regex: escaped, $options: "i" },
  })
    .sort({ completed: 1, createdAt: -1 })
    .lean();
};

export const deleteTodoForUser = async (todoId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(todoId)) {
    return null;
  }

  return Todo.findOneAndUpdate(
    { _id: todoId, userId, isDeleted: false },
    { $set: { isDeleted: true }, $inc: { version: 1 } },
    { new: true }
  ).lean();
};

export const clearCompletedTodosForUser = async (userId) => {
  const result = await Todo.updateMany(
    { userId, isDeleted: false, completed: true },
    { $set: { isDeleted: true }, $inc: { version: 1 } }
  );
  return result.modifiedCount || 0;
};
