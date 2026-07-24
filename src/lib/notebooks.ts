import { getDatabase } from "@/config/database";
import { logger } from "@/lib/logger";
import { generateId } from "@/lib/utils";
import type { Notebook, NotebookCell, QueryHistoryEntry } from "@/types";

const db = getDatabase();

const now = () => new Date().toISOString();

/**
 * Toggle the favorite status of a notebook.
 * Reads the current value, flips it, and updates the record along with updatedAt.
 */
export async function toggleFavorite(notebookId: string): Promise<Notebook> {
  try {
    // Fetch current notebook state
    const current = db.prepare(
      "SELECT id, title, description, ownerId, teamId, visibility, isFavorite, createdAt, updatedAt FROM notebooks WHERE id = ?"
    ).get(notebookId) as (Notebook & { isFavorite: number }) | undefined;

    if (!current) {
      throw new Error(`Notebook not found: ${notebookId}`);
    }

    const newFavorite = current.isFavorite ? 0 : 1;
    const updatedAt = now();

    db.prepare(
      "UPDATE notebooks SET isFavorite = ?, updatedAt = ? WHERE id = ?"
    ).run(newFavorite, updatedAt, notebookId);

    return {
      id: current.id,
      title: current.title,
      description: current.description ?? null,
      ownerId: current.ownerId,
      teamId: current.teamId ?? null,
      visibility: current.visibility,
      isFavorite: Boolean(newFavorite),
      createdAt: current.createdAt,
      updatedAt,
    };
  } catch (error) {
    logger.error("Failed to toggle favorite for notebook", { notebookId, error });
    throw error;
  }
}
