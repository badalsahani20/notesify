import { useQuery } from "@tanstack/react-query";
import type { Todo } from "@/api/todos";
import { todoRepository } from "@/repositories";

export const TODOS_QUERY_KEY = ["todos"] as const;

export const useTodosQuery = (enabled = true) => {
  return useQuery<Todo[]>({
    queryKey: TODOS_QUERY_KEY,
    queryFn: () => todoRepository.getTodos(),
    enabled,
    staleTime: 1000 * 30,
  });
};
