import { db } from "@/database/database";
import type { Todo } from "@/api/todos";

export class LocalTodoDataSource {
  async getAll(): Promise<Todo[]> {
    const todos = (await db.todos.toArray()).filter((todo) => !todo.isDeleted);
    return todos.sort((a, b) => {
      if (a.completed !== b.completed) {
        return Number(a.completed) - Number(b.completed);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  async getById(id: string): Promise<Todo | undefined> {
    return db.todos.get(id);
  }

  async save(todo: Todo): Promise<void> {
    await db.todos.put(todo);
  }

  async saveMany(todos: Todo[]): Promise<void> {
    await db.todos.bulkPut(todos);
  }

  async delete(id: string): Promise<void> {
    await db.todos.delete(id);
  }

  async clearCompleted(): Promise<void> {
    const completedIds = (await db.todos.toArray())
      .filter((todo) => todo.completed)
      .map((todo) => todo._id);
    if (completedIds.length > 0) {
      await db.todos.bulkDelete(completedIds);
    }
  }
}
