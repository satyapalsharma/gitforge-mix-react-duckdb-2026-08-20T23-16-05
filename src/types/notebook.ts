export type NotebookVisibility = "private" | "team" | "public";

export interface Notebook {
  id: string;
  title: string;
  description?: string;
  visibility: NotebookVisibility;
  ownerId: string;
  teamId?: string;
  tags?: string[];
  isFavorite?: boolean;
  parentFolderId?: string;
  content?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  cells: Cell[];
  sections: NotebookSection[];
}

export type CellType = "sql" | "markdown" | "chart" | "text";

export interface Cell {
  id: string;
  notebookId: string;
  sectionId?: string;
  type: CellType;
  content: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotebookSection {
  id: string;
  notebookId: string;
  name: string;
  position: number;
  isCollapsed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotebookCreateInput {
  title: string;
  description?: string;
  visibility: NotebookVisibility;
  teamId?: string;
  tags?: string[];
  isFavorite?: boolean;
  parentFolderId?: string;
  content?: Record<string, unknown>;
}

export interface NotebookUpdateInput {
  title?: string;
  description?: string;
  visibility?: NotebookVisibility;
  tags?: string[];
  isFavorite?: boolean;
  parentFolderId?: string;
  content?: Record<string, unknown>;
}

export interface CreateSectionInput {
  notebookId: string;
  name: string;
  position?: number;
}

export interface UpdateSectionInput {
  sectionId: string;
  notebookId: string;
  name?: string;
  position?: number;
  isCollapsed?: boolean;
}
