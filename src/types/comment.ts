export interface Comment {
  id: string;
  notebookId: string;
  queryId: string | null;
  parentId: string | null;
  content: string;
  createdBy: string;
  createdAt: string;
}

export type CommentInput = Omit<Comment, "id" | "createdBy" | "createdAt">;
