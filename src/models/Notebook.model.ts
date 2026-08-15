import type { Notebook, NotebookCreateInput, NotebookUpdateInput, Cell } from "@/types/notebook";
import { BaseModel } from "@/models/BaseModel";
import { generateId, formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { NotebookSectionModel } from "@/models/NotebookSection.model";

export class NotebookModel extends BaseModel<Notebook> {
  protected tableName = "notebooks";

  private notebooks: Map<string, Notebook> = new Map();
  private cells: Map<string, Cell> = new Map();
  private sectionModel = new NotebookSectionModel();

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
      sections: [],
    };

    this.notebooks.set(notebook.id, notebook);
    this.persist(notebook);
    logger.info("Notebook created", { notebookId: notebook.id, title: notebook.title });
    return notebook;
  }

  findById(id: string): Notebook | undefined {
    const notebook = this.notebooks.get(id);
    if (!notebook) return undefined;

    const notebookCells = Array.from(this.cells.values())
      .filter((cell) => cell.notebookId === id)
      .sort((a, b) => a.position - b.position);

    const sections = this.sectionModel.findByNotebook(id);

    return {
      ...notebook,
      cells: notebookCells,
      sections,
    };
  }

  findByOwner(ownerId: string): Notebook[] {
    return Array.from(this.notebooks.values())
      .filter((nb) => nb.ownerId === ownerId)
      .map((nb) => {
        const notebookCells = Array.from(this.cells.values())
          .filter((cell) => cell.notebookId === nb.id)
          .sort((a, b) => a.position - b.position);
        const sections = this.sectionModel.findByNotebook(nb.id);
        return { ...nb, cells: notebookCells, sections };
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
    this.persist(updated);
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

      const sectionsToDelete = this.sectionModel.findByNotebook(id);
      sectionsToDelete.forEach((s) => this.sectionModel.delete(s.id, id));

      this.removePersisted(id);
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
      sections: [],
    };

    this.notebooks.set(newId, newNotebook);
    this.persist(newNotebook);

    const originalCells = Array.from(this.cells.values())
      .filter((cell) => cell.notebookId === id)
      .sort((a, b) => a.position - b.position);

    originalCells.forEach((cell, index) => {
      const newCell: Cell = {
        ...cell,
        id: generateId(),
        notebookId: newId,
        sectionId: cell.sectionId ? undefined : undefined,
        position: index,
        createdAt: now,
        updatedAt: now,
      };
      this.cells.set(newCell.id, newCell);
      this.persistCell(newCell);
    });

    const newSections = this.sectionModel.duplicateForNotebook(id, newId);
    newNotebook.sections = newSections;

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
    this.persistCell(newCell);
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
    this.persistCell(updated);
    logger.info("Cell updated", { cellId, notebookId });
    return updated;
  }

  deleteCell(notebookId: string, cellId: string): boolean {
    const cell = this.cells.get(cellId);
    if (!cell || cell.notebookId !== notebookId) return false;

    const deleted = this.cells.delete(cellId);
    if (deleted) {
      try {
        const db = getDatabase();
        db.run(`DELETE FROM cells WHERE id = ?`, [cellId]);
      } catch (error) {
        logger.error("Failed to delete cell from DB", error);
      }
      logger.info("Cell deleted", { cellId, notebookId });
    }
    return deleted;
  }

  private persist(notebook: Notebook): void {
    try {
      const db = getDatabase();
      db.run(
        `INSERT OR REPLACE INTO notebooks (id, title, description, visibility, owner_id, team_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          notebook.id,
          notebook.title,
          notebook.description ?? null,
          notebook.visibility,
          notebook.ownerId,
          notebook.teamId ?? null,
          formatDate(notebook.createdAt),
          formatDate(notebook.updatedAt),
        ]
      );
    } catch (error) {
      logger.error("Failed to persist notebook", error);
    }
  }

  private persistCell(cell: Cell): void {
    try {
      const db = getDatabase();
      db.run(
        `INSERT OR REPLACE INTO cells (id, notebook_id, section_id, type, content, position, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cell.id,
          cell.notebookId,
          cell.sectionId ?? null,
          cell.type,
          cell.content,
          cell.position,
          formatDate(cell.createdAt),
          formatDate(cell.updatedAt),
        ]
      );
    } catch (error) {
      logger.error("Failed to persist cell", error);
    }
  }

  private removePersisted(notebookId: string): void {
    try {
      const db = getDatabase();
      db.run(`DELETE FROM notebooks WHERE id = ?`, [notebookId]);
    } catch (error) {
      logger.error("Failed to remove persisted notebook", error);
    }
  }

  toJSON(): Notebook {
    throw new Error("Use toJSON on a specific notebook instance");
  }
}
