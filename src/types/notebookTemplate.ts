export interface NotebookTemplate {
  id: string;
  name: string;
  description: string;
  content: string;
  isPublic: boolean;
  createdBy: string;
  createdAt: string;
}

export interface CreateNotebookTemplateInput {
  name: string;
  description: string;
  content: string;
  isPublic?: boolean;
}

export interface UpdateNotebookTemplateInput {
  name?: string;
  description?: string;
  content?: string;
  isPublic?: boolean;
}
