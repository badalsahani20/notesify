import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { CreateTodoInput, Todo, UpdateTodoInput } from "@/api/todos";
import { todoRepository } from "@/repositories";
import { SyncService } from "@/services/SyncService";
import { isOnline } from "@/lib/connectivity";
import { TODOS_QUERY_KEY } from "./useTodosQuery";

const triggerSyncIfOnline = () => {
  if (isOnline()) {
    void SyncService.processQueue();
  }
};

export const useCreateTodoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTodoInput) => todoRepository.createTodo(data),
    onSuccess: (newTodo) => {
      queryClient.setQueryData<Todo[]>(TODOS_QUERY_KEY, (old = []) => [newTodo, ...old]);
      triggerSyncIfOnline();
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to create todo");
    },
  });
};

export const useUpdateTodoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: UpdateTodoInput }) =>
      todoRepository.updateTodo(id, updates),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: TODOS_QUERY_KEY });
      const previous = queryClient.getQueryData<Todo[]>(TODOS_QUERY_KEY);
      queryClient.setQueryData<Todo[]>(TODOS_QUERY_KEY, (old = []) =>
        old.map((t) => (t._id === id ? { ...t, ...updates } : t))
      );
      return { previous };
    },
    onSuccess: (updatedTodo) => {
      queryClient.setQueryData<Todo[]>(TODOS_QUERY_KEY, (old = []) =>
        old.map((t) => (t._id === updatedTodo._id ? updatedTodo : t))
      );
      triggerSyncIfOnline();
    },
    onError: (err: any, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(TODOS_QUERY_KEY, context.previous);
      }
      toast.error(err?.message || "Failed to update todo");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: TODOS_QUERY_KEY });
    },
  });
};

export const useDeleteTodoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => todoRepository.deleteTodo(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: TODOS_QUERY_KEY });
      const previous = queryClient.getQueryData<Todo[]>(TODOS_QUERY_KEY);
      queryClient.setQueryData<Todo[]>(TODOS_QUERY_KEY, (old = []) =>
        old.filter((t) => t._id !== id)
      );
      return { previous };
    },
    onSuccess: () => {
      triggerSyncIfOnline();
    },
    onError: (err: any, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(TODOS_QUERY_KEY, context.previous);
      }
      toast.error(err?.message || "Failed to delete todo");
    },
  });
};

export const useClearCompletedTodosMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => todoRepository.clearCompletedTodos(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: TODOS_QUERY_KEY });
      const previous = queryClient.getQueryData<Todo[]>(TODOS_QUERY_KEY);
      queryClient.setQueryData<Todo[]>(TODOS_QUERY_KEY, (old = []) =>
        old.filter((t) => !t.completed)
      );
      return { previous };
    },
    onSuccess: () => {
      triggerSyncIfOnline();
    },
    onError: (err: any, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(TODOS_QUERY_KEY, context.previous);
      }
      toast.error(err?.message || "Failed to clear completed todos");
    },
  });
};
