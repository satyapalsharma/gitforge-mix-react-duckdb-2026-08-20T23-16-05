import { BaseModel } from './BaseModel';

export interface Notebook {
  id: string;
  title: string;
  description?: string;
  userId: string;
  visibility: 'private' | 'team' | 'public';
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export class NotebookModel extends BaseModel<Notebook> {
  private notebooks: Map<string, Notebook> = new Map();

  constructor() {
    super('notebooks');
  }

  create(data: Partial<Notebook>): Notebook {
    const now = new Date();
    const notebook: Notebook = {
      id: data.id || crypto.randomUUID(),
      title: data.title || 'Untitled Notebook',
      description: data.description,
      userId: data.userId || '',
      visibility: data.visibility || 'private',
      isFavorite: data.isFavorite ?? false,
      createdAt: data.createdAt || now.toISOString(),
      updatedAt: data.updatedAt || now.toISOString(),
    };
    this.notebooks.set(notebook.id, notebook);
    return notebook;
  }

  findById(id: string): Notebook | undefined {
    return this.notebooks.get(id);
  }

  findByUserId(userId: string): Notebook[] {
    return Array.from(this.notebooks.values()).filter((nb) => nb.userId === userId);
  }

  update(id: string, data: Partial<Notebook>): Notebook | undefined {
    const notebook = this.notebooks.get(id);
    if (!notebook) return undefined;
    const updated: Notebook = {
      ...notebook,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.notebooks.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.notebooks.delete(id);
  }

  getAll(): Notebook[] {
    return Array.from(this.notebooks.values());
  }
}
