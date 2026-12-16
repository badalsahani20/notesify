import * as todosApi from "@/api/todos";
import type { CreateTodoInput, Todo, UpdateTodoInput } from "@/api/todos";

export class RemoteTodoDataSource {
  async getTodos(): Promise<Todo[]> {
    return todosApi.getTodos();
  }

  async createTodo(data: CreateTodoInput & { _id?: string }): Promise<Todo> {
    return todosApi.createTodo(data);
  }

  async updateTodo(id: string, updates: UpdateTodoInput): Promise<Todo> {
    return todosApi.updateTodo(id, updates);
  }

  async deleteTodo(id: string): Promise<void> {
    await todosApi.deleteTodo(id);
  }

  async clearCompletedTodos(): Promise<{ deletedCount: number }> {
    return todosApi.clearCompletedTodo();
  }
}
