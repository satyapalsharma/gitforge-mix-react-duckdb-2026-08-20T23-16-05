export type NotebookVisibility = "private" | "team" | "public";

export interface Notebook {
  id: string;
  title: string;
  description?: string;
  visibility: NotebookVisibility;
  ownerId: string;
  teamId?: string;
  createdAt: Date;
  updatedAt: Date;
  cells: Cell[];
}

export type CellType = "sql" | "markdown" | "chart" | "text";

export interface Cell {
  id: string;
  notebookId: string;
  type: CellType;
  content: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotebookCreateInput {
  title: string;
  description?: string;
  visibility: NotebookVisibility;
  teamId?: string;
}

export interface NotebookUpdateInput {
  title?: string;
  description?: string;
  visibility?: NotebookVisibility;
}
