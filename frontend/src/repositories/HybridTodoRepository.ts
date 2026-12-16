import type { CreateTodoInput, Todo, UpdateTodoInput } from "@/api/todos";
import type { LocalTodoDataSource } from "@/datasources/local/LocalTodoDataSource";
import type { RemoteTodoDataSource } from "./api/RemoteTodoDataSource";
import { db } from "@/database/database";
import { isOnline } from "@/lib/connectivity";
import { generateObjectId } from "@/utils/generateObjectId";

export class HybridTodoRepository {
  private localDB: LocalTodoDataSource;
  private remoteAPI: RemoteTodoDataSource;

  constructor(localDB: LocalTodoDataSource, remoteAPI: RemoteTodoDataSource) {
    this.localDB = localDB;
    this.remoteAPI = remoteAPI;
  }

  async getTodos(): Promise<Todo[]> {
    const localTodos = await this.localDB.getAll();
    if (localTodos.length > 0) {
      return localTodos;
    }

    if (!isOnline()) {
      return [];
    }

    try {
      const remoteTodos = await this.remoteAPI.getTodos();
      await this.localDB.saveMany(remoteTodos);
      return remoteTodos;
    } catch (error) {
      console.warn("[HybridTodoRepository] Remote fetch failed, returning local cache:", error);
      return localTodos;
    }
  }

  async createTodo(data: CreateTodoInput): Promise<Todo> {
    const tempId = generateObjectId();
    const now = new Date().toISOString();

    const newTodo: Todo = {
      _id: tempId,
      userId: "",
      title: data.title.trim(),
      completed: false,
      priority: data.priority || "medium",
      dueDate: data.dueDate ?? null,
      completedAt: null,
      isDeleted: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction("rw", [db.todos, db.syncQueue], async () => {
      await db.todos.put(newTodo);
      await db.syncQueue.add({
        action: "CREATE",
        entity: "todo",
        entityId: tempId,
        payload: { ...data, _id: tempId },
        timestamp: Date.now(),
      });
    });

    return newTodo;
  }

  async updateTodo(id: string, updates: UpdateTodoInput): Promise<Todo> {
    const current = await this.localDB.getById(id);
    if (!current) throw new Error("Todo not found locally");

    const now = new Date().toISOString();
    const updatedTodo: Todo = {
      ...current,
      ...updates,
      completedAt:
        typeof updates.completed === "boolean"
          ? updates.completed
            ? now
            : null
          : current.completedAt,
      version: (current.version || 1) + 1,
      updatedAt: now,
    };

    await db.transaction("rw", [db.todos, db.syncQueue], async () => {
      await db.todos.put(updatedTodo);
      await db.syncQueue.add({
        action: "UPDATE",
        entity: "todo",
        entityId: id,
        payload: { updates },
        timestamp: Date.now(),
      });
    });

    return updatedTodo;
  }

  async deleteTodo(id: string): Promise<void> {
    await db.transaction("rw", [db.todos, db.syncQueue], async () => {
      await db.todos.delete(id);
      await db.syncQueue.add({
        action: "DELETE",
        entity: "todo",
        entityId: id,
        payload: {},
        timestamp: Date.now(),
      });
    });
  }

  async clearCompletedTodos(): Promise<void> {
    const completed = (await this.localDB.getAll()).filter((t) => t.completed);
    if (completed.length === 0) return;

    await db.transaction("rw", [db.todos, db.syncQueue], async () => {
      await this.localDB.clearCompleted();
      for (const todo of completed) {
        await db.syncQueue.add({
          action: "DELETE",
          entity: "todo",
          entityId: todo._id,
          payload: {},
          timestamp: Date.now(),
        });
      }
    });
  }
}
