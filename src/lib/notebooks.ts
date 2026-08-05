import { getDatabase } from '../config/database';
import { generateId, formatDate } from './utils';

/**
 * Normalize a tag: trim whitespace and convert to lowercase
 */
export function normalizeTag(tag: string): string {
    return tag.trim().toLowerCase();
}

/**
 * Add a tag to a notebook if not already present
 */
export async function addTag(notebookId: string, tag: string): Promise<void> {
    const db = getDatabase();
    const normalizedTag = normalizeTag(tag);

    if (!normalizedTag) {
        return; // Skip empty tags
    }

    const row = db.prepare('SELECT tags FROM notebooks WHERE id = ?').get(notebookId) as { tags: string | null } | undefined;
    
    if (!row) {
        throw new Error(`Notebook not found: ${notebookId}`);
    }

    const currentTags: string[] = row.tags ? JSON.parse(row.tags) : [];
    
    if (!currentTags.includes(normalizedTag)) {
        currentTags.push(normalizedTag);
        const now = formatDate(new Date());
        db.prepare('UPDATE notebooks SET tags = ?, updated_at = ? WHERE id = ?').run(
            JSON.stringify(currentTags),
            now,
            notebookId
        );
    }
}

/**
 * Remove a tag from a notebook
 */
export async function removeTag(notebookId: string, tag: string): Promise<void> {
    const db = getDatabase();
    const normalizedTag = normalizeTag(tag);

    const row = db.prepare('SELECT tags FROM notebooks WHERE id = ?').get(notebookId) as { tags: string | null } | undefined;
    
    if (!row) {
        throw new Error(`Notebook not found: ${notebookId}`);
    }

    const currentTags: string[] = row.tags ? JSON.parse(row.tags) : [];
    const filteredTags = currentTags.filter((t: string) => t !== normalizedTag);

    if (filteredTags.length !== currentTags.length) {
        const now = formatDate(new Date());
        db.prepare('UPDATE notebooks SET tags = ?, updated_at = ? WHERE id = ?').run(
            JSON.stringify(filteredTags),
            now,
            notebookId
        );
    }
}

/**
 * Replace all tags on a notebook
 */
export async function setTags(notebookId: string, tags: string[]): Promise<void> {
    const db = getDatabase();
    
    const normalizedTags = tags
        .map(t => normalizeTag(t))
        .filter((t): t is string => Boolean(t)); // Remove empty tags

    const now = formatDate(new Date());
    db.prepare('UPDATE notebooks SET tags = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(normalizedTags),
        now,
        notebookId
    );
}

/**
 * Get all tags for a notebook
 */
export async function getTags(notebookId: string): Promise<string[]> {
    const db = getDatabase();
    const row = db.prepare('SELECT tags FROM notebooks WHERE id = ?').get(notebookId) as { tags: string | null } | undefined;
    
    if (!row || !row.tags) {
        return [];
    }

    try {
        return JSON.parse(row.tags);
    } catch {
        return [];
    }
}
