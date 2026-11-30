export type TodoList = {
  id: string;
  name: string;
  colorKey: string | null;
  revision: number;
  systemKey: string | null;
  incompleteCount: number;
};
export type TodoItem = {
  id: string;
  listId: string;
  title: string;
  revision: number;
  estimatedMinutes: number | null;
  completedAt: string | null;
};
export type TodoListPage = { items: TodoList[]; nextCursor: string | null };
export type TodoPage = { items: TodoItem[]; nextCursor: string | null };
