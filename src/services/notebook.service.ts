import type { Notebook, NotebookCreateInput, NotebookUpdateInput, Cell, CellType, NotebookSection, CreateSectionInput, UpdateSectionInput } from "@/types/notebook";
import { NotebookModel } from "@/models/Notebook.model";
import { QueryModel } from "@/models/Query.model";
import { BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { notebookCreateSchema, notebookUpdateSchema } from "@/lib/validation";
import { generateId } from "@/lib/utils";

const notebookModel = new NotebookModel();
const queryModel = new QueryModel();

export interface CreateNotebookInput {
  input: NotebookCreateInput;
  ownerId: string;
}

export interface UpdateNotebookInput {
  notebookId: string;
  input: NotebookUpdateInput;
  userId: string;
}

export interface AddCellInput {
  notebookId: string;
  type: CellType;
  content: string;
  position: number;
  sectionId?: string;
}

export class NotebookService {
  static create(input: CreateNotebookInput): Notebook {
    const validated = notebookCreateSchema.parse(input.input);
    return notebookModel.create(validated, input.ownerId);
  }

  static findById(notebookId: string): Notebook | undefined {
    return notebookModel.findById(notebookId);
  }

  static findByUser(userId: string): Notebook[] {
    return notebookModel.findByOwner(userId);
  }

  static update(input: UpdateNotebookInput): Notebook | undefined {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== input.userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    const validated = notebookUpdateSchema.parse(input.input);
    return notebookModel.update(input.notebookId, validated);
  }

  static delete(notebookId: string, userId: string): boolean {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    return notebookModel.delete(notebookId);
  }

  static duplicate(notebookId: string, userId: string): Notebook | undefined {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    return notebookModel.duplicate(notebookId, userId);
  }

  static addCell(input: AddCellInput, userId: string): Cell {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    return notebookModel.addCell(input.notebookId, {
      type: input.type,
      content: input.content,
      position: input.position,
      sectionId: input.sectionId,
    });
  }

  static updateCell(
    notebookId: string,
    cellId: string,
    data: Partial<Cell>,
    userId: string
  ): Cell | undefined {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    return notebookModel.updateCell(notebookId, cellId, data);
  }

  static deleteCell(notebookId: string, cellId: string, userId: string): boolean {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    return notebookModel.deleteCell(notebookId, cellId);
  }

  static async executeCell(
    notebookId: string,
    cellId: string,
    sql: string,
    userId: string
  ): Promise<{ result: import("@/types/query").QueryResult; history: import("@/types/query").QueryHistoryEntry }> {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    const result = await queryModel.execute({ sql });
    const history = queryModel.recordExecution(notebookId, cellId, userId, sql, result);

    return { result, history };
  }

  static getQueryHistory(notebookId: string): import("@/types/query").QueryHistoryEntry[] {
    return queryModel.getHistoryForNotebook(notebookId);
  }

  // Section methods
  static createSection(input: CreateSectionInput, userId: string): NotebookSection {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    const sectionModel = (notebookModel as unknown as { sectionModel: { create: (input: CreateSectionInput) => NotebookSection } }).sectionModel;
    return sectionModel.create(input);
  }

  static updateSection(input: UpdateSectionInput, userId: string): NotebookSection | undefined {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    const sectionModel = (notebookModel as unknown as { sectionModel: { update: (sectionId: string, input: UpdateSectionInput) => NotebookSection | undefined } }).sectionModel;
    return sectionModel.update(input.sectionId, input);
  }

  static deleteSection(sectionId: string, notebookId: string, userId: string): boolean {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    const sectionModel = (notebookModel as unknown as { sectionModel: { delete: (sectionId: string, notebookId: string) => boolean } }).sectionModel;
    return sectionModel.delete(sectionId, notebookId);
  }

  static reorderSections(notebookId: string, sectionIds: string[], userId: string): NotebookSection[] {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    const sectionModel = (notebookModel as unknown as { sectionModel: { reorder: (notebookId: string, sectionIds: string[]) => NotebookSection[] } }).sectionModel;
    return sectionModel.reorder(notebookId, sectionIds);
  }

  static moveCellToSection(notebookId: string, cellId: string, sectionId: string | undefined, userId: string): Cell | undefined {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("You do not own this notebook");
    }

    if (sectionId !== undefined) {
      const section = (notebookModel as unknown as { sectionModel: { findById: (id: string) => import("@/types/notebook").NotebookSection | undefined } }).sectionModel.findById(sectionId);
      if (!section || section.notebookId !== notebookId) {
        throw new NotFoundError("Section not found");
      }
    }

    return notebookModel.updateCell(notebookId, cellId, { sectionId });
  }
}
