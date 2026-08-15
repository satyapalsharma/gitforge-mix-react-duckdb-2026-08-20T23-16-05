import type { Notebook, NotebookCreateInput, NotebookUpdateInput, Cell, CellType } from "@/types/notebook";
import { NotebookModel } from "@/models/Notebook.model";
import { QueryModel } from "@/models/Query.model";
import { InviteService } from "@/services/invite.service";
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
    const owned = notebookModel.findByOwner(userId);
    const accessibleIds = InviteService.getAccessibleNotebooks(userId);
    const accessible = notebookModel.findByIds(accessibleIds);

    const combined = [...owned];
    const ownedIds = new Set(owned.map((nb) => nb.id));
    for (const nb of accessible) {
      if (!ownedIds.has(nb.id)) {
        combined.push(nb);
      }
    }

    return combined;
  }

  static canEdit(notebookId: string, userId: string): boolean {
    const access = InviteService.checkAccess(notebookId, userId);
    return access.hasAccess && access.role === "editor";
  }

  static canView(notebookId: string, userId: string): boolean {
    const access = InviteService.checkAccess(notebookId, userId);
    return access.hasAccess;
  }

  static update(input: UpdateNotebookInput): Notebook | undefined {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    const isOwner = notebook.ownerId === input.userId;
    if (!isOwner) {
      const canEdit = NotebookService.canEdit(input.notebookId, input.userId);
      if (!canEdit) {
        throw new ForbiddenError("You do not have permission to edit this notebook");
      }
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
      throw new ForbiddenError("Only the owner can delete this notebook");
    }

    return notebookModel.delete(notebookId);
  }

  static duplicate(notebookId: string, userId: string): Notebook | undefined {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== userId) {
      throw new ForbiddenError("Only the owner can duplicate this notebook");
    }

    return notebookModel.duplicate(notebookId, userId);
  }

  static addCell(input: AddCellInput, userId: string): Cell {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    const isOwner = notebook.ownerId === userId;
    if (!isOwner) {
      const canEdit = NotebookService.canEdit(input.notebookId, userId);
      if (!canEdit) {
        throw new ForbiddenError("You do not have permission to edit this notebook");
      }
    }

    return notebookModel.addCell(input.notebookId, {
      type: input.type,
      content: input.content,
      position: input.position,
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

    const isOwner = notebook.ownerId === userId;
    if (!isOwner) {
      const canEdit = NotebookService.canEdit(notebookId, userId);
      if (!canEdit) {
        throw new ForbiddenError("You do not have permission to edit this notebook");
      }
    }

    return notebookModel.updateCell(notebookId, cellId, data);
  }

  static deleteCell(notebookId: string, cellId: string, userId: string): boolean {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    const isOwner = notebook.ownerId === userId;
    if (!isOwner) {
      const canEdit = NotebookService.canEdit(notebookId, userId);
      if (!canEdit) {
        throw new ForbiddenError("You do not have permission to edit this notebook");
      }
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

    const isOwner = notebook.ownerId === userId;
    if (!isOwner) {
      const canEdit = NotebookService.canEdit(notebookId, userId);
      if (!canEdit) {
        throw new ForbiddenError("You do not have permission to execute queries in this notebook");
      }
    }

    const result = await queryModel.execute({ sql });
    const history = queryModel.recordExecution(notebookId, cellId, userId, sql, result);

    return { result, history };
  }

  static getQueryHistory(notebookId: string): import("@/types/query").QueryHistoryEntry[] {
    return queryModel.getHistoryForNotebook(notebookId);
  }
}
