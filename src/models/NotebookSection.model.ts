import type { NotebookSection, CreateSectionInput, UpdateSectionInput } from "@/types/notebook";
import { BaseModel } from "@/models/BaseModel";
import { generateId, formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { getDatabase } from "@/config/database";

export class NotebookSectionModel extends BaseModel<NotebookSection> {
  protected tableName = "notebook_sections";

  private sections: Map<string, NotebookSection> = new Map();

  constructor() {
    super();
  }

  create(input: CreateSectionInput): NotebookSection {
    const now = new Date();
    const section: NotebookSection = {
      id: generateId(),
      notebookId: input.notebookId,
      name: input.name,
      position: input.position ?? 0,
      isCollapsed: false,
      createdAt: now,
      updatedAt: now,
    };

    this.sections.set(section.id, section);
    this.persist(section);
    logger.info("Section created", { sectionId: section.id, notebookId: input.notebookId });
    return section;
  }

  findById(id: string): NotebookSection | undefined {
    return this.sections.get(id);
  }

  findByNotebook(notebookId: string): NotebookSection[] {
    return Array.from(this.sections.values())
      .filter((s) => s.notebookId === notebookId)
      .sort((a, b) => a.position - b.position);
  }

  update(sectionId: string, input: UpdateSectionInput): NotebookSection | undefined {
    const section = this.sections.get(sectionId);
    if (!section || section.notebookId !== input.notebookId) return undefined;

    const updated: NotebookSection = {
      ...section,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
      ...(input.isCollapsed !== undefined ? { isCollapsed: input.isCollapsed } : {}),
      updatedAt: new Date(),
    };

    this.sections.set(sectionId, updated);
    this.persist(updated);
    logger.info("Section updated", { sectionId, notebookId: input.notebookId });
    return updated;
  }

  delete(sectionId: string, notebookId: string): boolean {
    const section = this.sections.get(sectionId);
    if (!section || section.notebookId !== notebookId) return false;

    const deleted = this.sections.delete(sectionId);
    if (deleted) {
      this.removePersisted(sectionId);
      logger.info("Section deleted", { sectionId, notebookId });
    }
    return deleted;
  }

  reorder(notebookId: string, sectionIds: string[]): NotebookSection[] {
    const updated: NotebookSection[] = [];
    sectionIds.forEach((id, index) => {
      const section = this.sections.get(id);
      if (section && section.notebookId === notebookId) {
        const reordered = { ...section, position: index, updatedAt: new Date() };
        this.sections.set(id, reordered);
        this.persist(reordered);
        updated.push(reordered);
      }
    });
    return updated;
  }

  duplicateForNotebook(sourceNotebookId: string, targetNotebookId: string): NotebookSection[] {
    const sourceSections = this.findByNotebook(sourceNotebookId);
    const now = new Date();
    const newSections: NotebookSection[] = [];

    sourceSections.forEach((section, index) => {
      const newSection: NotebookSection = {
        ...section,
        id: generateId(),
        notebookId: targetNotebookId,
        position: index,
        createdAt: now,
        updatedAt: now,
      };
      this.sections.set(newSection.id, newSection);
      this.persist(newSection);
      newSections.push(newSection);
    });

    logger.info("Sections duplicated", {
      sourceNotebookId,
      targetNotebookId,
      count: newSections.length,
    });
    return newSections;
  }

  private persist(section: NotebookSection): void {
    try {
      const db = getDatabase();
      db.run(
        `INSERT OR REPLACE INTO notebook_sections (id, notebook_id, name, position, is_collapsed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          section.id,
          section.notebookId,
          section.name,
          section.position,
          section.isCollapsed ? 1 : 0,
          formatDate(section.createdAt),
          formatDate(section.updatedAt),
        ]
      );
    } catch (error) {
      logger.error("Failed to persist section", error);
    }
  }

  private removePersisted(sectionId: string): void {
    try {
      const db = getDatabase();
      db.run(`DELETE FROM notebook_sections WHERE id = ?`, [sectionId]);
    } catch (error) {
      logger.error("Failed to remove persisted section", error);
    }
  }

  toJSON(): NotebookSection {
    throw new Error("Use toJSON on a specific section instance");
  }
}
