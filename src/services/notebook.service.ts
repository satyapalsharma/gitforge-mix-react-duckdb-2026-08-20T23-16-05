import type { Notebook, NotebookCreateInput, NotebookUpdateInput, Cell, CellType } from "@/types/notebook";
import { NotebookModel } from "@/models/Notebook.model";
import { QueryModel } from "@/models/Query.model";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { notebookCreateSchema, notebookUpdateSchema } from "@/lib/validation";
import { queryResultCache } from "@/lib/query-cache";

const notebookModel = new NotebookModel();
const queryModel = new QueryModel();
export interface CreateNotebookInput { input: NotebookCreateInput; ownerId: string; }
export interface UpdateNotebookInput { notebookId: string; input: NotebookUpdateInput; userId: string; }
export interface AddCellInput { notebookId: string; type: CellType; content: string; position: number; }

export class NotebookService {
  static create(input: CreateNotebookInput): Notebook { return notebookModel.create(notebookCreateSchema.parse(input.input), input.ownerId); }
  static findById(notebookId: string): Notebook | undefined { return notebookModel.findById(notebookId); }
  static findByUser(userId: string): Notebook[] { return notebookModel.findByOwner(userId); }
  static update(input: UpdateNotebookInput): Notebook | undefined {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) throw new NotFoundError("Notebook not found");
    if (notebook.ownerId !== input.userId) throw new ForbiddenError("You do not own this notebook");
    const updated = notebookModel.update(input.notebookId, notebookUpdateSchema.parse(input.input));
    queryResultCache.invalidate(input.notebookId);
    return updated;
  }
  static delete(notebookId: string, userId: string): boolean {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) throw new NotFoundError("Notebook not found");
    if (notebook.ownerId !== userId) throw new ForbiddenError("You do not own this notebook");
    const deleted = notebookModel.delete(notebookId); queryResultCache.invalidate(notebookId); return deleted;
  }
  static duplicate(notebookId: string, userId: string): Notebook | undefined {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) throw new NotFoundError("Notebook not found");
    if (notebook.ownerId !== userId) throw new ForbiddenError("You do not own this notebook");
    return notebookModel.duplicate(notebookId, userId);
  }
  static addCell(input: AddCellInput, userId: string): Cell {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) throw new NotFoundError("Notebook not found");
    if (notebook.ownerId !== userId) throw new ForbiddenError("You do not own this notebook");
    queryResultCache.invalidate(input.notebookId);
    return notebookModel.addCell(input.notebookId, { type: input.type, content: input.content, position: input.position });
  }
  static updateCell(notebookId: string, cellId: string, data: Partial<Cell>, userId: string): Cell | undefined {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) throw new NotFoundError("Notebook not found");
    if (notebook.ownerId !== userId) throw new ForbiddenError("You do not own this notebook");
    const updated = notebookModel.updateCell(notebookId, cellId, data); queryResultCache.invalidate(notebookId); return updated;
  }
  static deleteCell(notebookId: string, cellId: string, userId: string): boolean {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) throw new NotFoundError("Notebook not found");
    if (notebook.ownerId !== userId) throw new ForbiddenError("You do not own this notebook");
    const deleted = notebookModel.deleteCell(notebookId, cellId); queryResultCache.invalidate(notebookId); return deleted;
  }
  static async executeCell(notebookId: string, cellId: string, sql: string, userId: string): Promise<{ result: import("@/types/query").QueryResult; history: import("@/types/query").QueryHistoryEntry }> {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) throw new NotFoundError("Notebook not found");
    if (notebook.ownerId !== userId) throw new ForbiddenError("You do not own this notebook");
    const result = await queryModel.execute({ sql, notebookId });
    return { result, history: queryModel.recordExecution(notebookId, cellId, userId, sql, result) };
  }
  static getQueryHistory(notebookId: string): import("@/types/query").QueryHistoryEntry[] { return queryModel.getHistoryForNotebook(notebookId); }
}
