import api from "@/lib/api";

export type TodoPriority = "low" | "medium" | "high";

export interface Todo {
    _id: string,
    userId: string,
    title: string,
    completed: boolean;
    priority: TodoPriority,
    dueDate: string | null,
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
    isDeleted: boolean;
    version: number;
}

export interface CreateTodoInput {
    title: string;
    priority?: TodoPriority;
    dueDate?: string | null;
}

export interface UpdateTodoInput {
    title?: string,
    completed?: boolean,
    priority?: TodoPriority,
    dueDate?: string | null;
}

export const getTodos = async () : Promise<Todo[]> => {
    const res = await api.get<Todo[]>("/todos");
    return res.data;
}

export const createTodo = async (data: CreateTodoInput) : Promise<Todo> => {
    const res = await api.post<{ todo: Todo }>(`/todos/`, data);
    return res.data.todo;
}

export const updateTodo = async (id: string, updates: UpdateTodoInput) : Promise<Todo> => {
    const res = await api.put<{ todo: Todo }>(`/todos/${id}`, updates)
    return res.data.todo;
}

export const deleteTodo = async (id: string) : Promise<void> => {
    await api.delete(`/todos/${id}`);
}

export const clearCompletedTodo = async () : Promise<{ deletedCount: number }> => {
    const res = await api.delete<{ deletedCount: number }>(`/todos`);
    return res.data;
}