import type { Notebook, NotebookCreateInput, NotebookUpdateInput, Cell } from "@/types/notebook";
import { BaseModel } from "@/models/BaseModel";
import { generateId, formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";

export class NotebookModel extends BaseModel<Notebook> {
  protected tableName = "notebooks";

  private notebooks: Map<string, Notebook> = new Map();
  private cells: Map<string, Cell> = new Map();

  constructor() {
    super();
  }

  create(input: NotebookCreateInput, ownerId: string): Notebook {
    const now = new Date();
    const notebook: Notebook = {
      id: generateId(),
      title: input.title,
      description: input.description,
      visibility: input.visibility,
      ownerId,
      teamId: input.teamId,
      tags: input.tags ?? [],
      createdAt: now,
      updatedAt: now,
      cells: [],
    };

    this.notebooks.set(notebook.id, notebook);
    logger.info("Notebook created", { notebookId: notebook.id, title: notebook.title });
    return notebook;
  }

  findById(id: string): Notebook | undefined {
    const notebook = this.notebooks.get(id);
    if (!notebook) return undefined;

    const notebookCells = Array.from(this.cells.values())
      .filter((cell) => cell.notebookId === id)
      .sort((a, b) => a.position - b.position);

    return {
      ...notebook,
      cells: notebookCells,
    };
  }

  findByOwner(ownerId: string): Notebook[] {
    return Array.from(this.notebooks.values())
      .filter((nb) => nb.ownerId === ownerId)
      .map((nb) => {
        const notebookCells = Array.from(this.cells.values())
          .filter((cell) => cell.notebookId === nb.id)
          .sort((a, b) => a.position - b.position);
        return { ...nb, cells: notebookCells };
      });
  }

  findByIds(ids: string[]): Notebook[] {
    return ids
      .map((id) => this.notebooks.get(id))
      .filter((nb): nb is Notebook => nb !== undefined)
      .map((nb) => {
        const notebookCells = Array.from(this.cells.values())
          .filter((cell) => cell.notebookId === nb.id)
          .sort((a, b) => a.position - b.position);
        return { ...nb, cells: notebookCells };
      });
  }

  update(id: string, input: NotebookUpdateInput): Notebook | undefined {
    const notebook = this.notebooks.get(id);
    if (!notebook) return undefined;

    const updated: Notebook = {
      ...notebook,
      ...input,
      updatedAt: new Date(),
    };

    this.notebooks.set(id, updated);
    logger.info("Notebook updated", { notebookId: id });
    return updated;
  }

  delete(id: string): boolean {
    const deleted = this.notebooks.delete(id);
    if (deleted) {
      const cellsToDelete = Array.from(this.cells.keys()).filter(
        (cellId) => this.cells.get(cellId)?.notebookId === id
      );
      cellsToDelete.forEach((cellId) => this.cells.delete(cellId));
      logger.info("Notebook deleted", { notebookId: id });
    }
    return deleted;
  }

  duplicate(id: string, newOwnerId: string): Notebook | undefined {
    const notebook = this.notebooks.get(id);
    if (!notebook) return undefined;

    const now = new Date();
    const newId = generateId();

    const newNotebook: Notebook = {
      ...notebook,
      id: newId,
      title: `${notebook.title} (Copy)`,
      ownerId: newOwnerId,
      createdAt: now,
      updatedAt: now,
      cells: [],
    };

    this.notebooks.set(newId, newNotebook);

    const originalCells = Array.from(this.cells.values())
      .filter((cell) => cell.notebookId === id)
      .sort((a, b) => a.position - b.position);

    originalCells.forEach((cell, index) => {
      const newCell: Cell = {
        ...cell,
        id: generateId(),
        notebookId: newId,
        position: index,
        createdAt: now,
        updatedAt: now,
      };
      this.cells.set(newCell.id, newCell);
    });

    logger.info("Notebook duplicated", { originalId: id, newId });
    return newNotebook;
  }

  addCell(notebookId: string, cell: Omit<Cell, "id" | "notebookId" | "createdAt" | "updatedAt">): Cell {
    const notebook = this.notebooks.get(notebookId);
    if (!notebook) {
      throw new Error("Notebook not found");
    }

    const now = new Date();
    const newCell: Cell = {
      ...cell,
      id: generateId(),
      notebookId,
      createdAt: now,
      updatedAt: now,
    };

    this.cells.set(newCell.id, newCell);
    logger.info("Cell added", { cellId: newCell.id, notebookId });
    return newCell;
  }

  updateCell(notebookId: string, cellId: string, data: Partial<Cell>): Cell | undefined {
    const cell = this.cells.get(cellId);
    if (!cell || cell.notebookId !== notebookId) return undefined;

    const updated: Cell = {
      ...cell,
      ...data,
      updatedAt: new Date(),
    };

    this.cells.set(cellId, updated);
    logger.info("Cell updated", { cellId, notebookId });
    return updated;
  }

  deleteCell(notebookId: string, cellId: string): boolean {
    const cell = this.cells.get(cellId);
    if (!cell || cell.notebookId !== notebookId) return false;

    const deleted = this.cells.delete(cellId);
    if (deleted) {
      logger.info("Cell deleted", { cellId, notebookId });
    }
    return deleted;
  }

  toJSON(): Notebook {
    throw new Error("Use toJSON on a specific notebook instance");
  }
}
