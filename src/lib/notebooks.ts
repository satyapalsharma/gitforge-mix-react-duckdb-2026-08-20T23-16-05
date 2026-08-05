import { getDatabase } from '@/config/database';
import { AppError, BadRequestError, NotFoundError, InternalServerError } from '@/lib/errors';
import { generateId } from '@/lib/utils';

export interface Notebook {
  id: string;
  ownerId: string;
  title: string;
  isArchived: boolean;
  parentFolderId: string | null;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown> | null;
}

export async function createNotebook(
  ownerId: string,
  title: string,
  parentFolderId?: string | null
): Promise<Notebook> {
  try {
    const db = getDatabase();
    const id = generateId();
    const now = new Date();
    const metadata = JSON.stringify({});

    await db.run(
      `INSERT INTO notebooks (id, ownerId, title, isArchived, parentFolderId, createdAt, updatedAt, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, ownerId, title, false, parentFolderId ?? null, now.toISOString(), now.toISOString(), metadata]
    );

    return {
      id,
      ownerId,
      title,
      isArchived: false,
      parentFolderId: parentFolderId ?? null,
      createdAt: now,
      updatedAt: now,
      metadata: {},
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new InternalServerError(
      `Failed to create notebook: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function getNotebookById(id: string): Promise<Notebook | null> {
  try {
    const db = getDatabase();
    const rows = await db.query(`SELECT * FROM notebooks WHERE id = ?`, [id]);

    if (rows.length === 0) return null;

    const row = rows[0] as Record<string, unknown>;
    const isArchived = (row.isArchived as number) === 1 || row.isArchived === true;
    const metadataRaw = row.metadata as string | null;
    let metadata: Record<string, unknown> | null = null;
    if (metadataRaw) {
      try {
        metadata = JSON.parse(metadataRaw);
      } catch {
        metadata = null;
      }
    }

    return {
      id: row.id as string,
      ownerId: row.ownerId as string,
      title: row.title as string,
      isArchived,
      parentFolderId: row.parentFolderId as string | null,
      createdAt: new Date(row.createdAt as string),
      updatedAt: new Date(row.updatedAt as string),
      metadata,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new InternalServerError(
      `Failed to get notebook: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function renameNotebook(id: string, newTitle: string): Promise<void> {
  try {
    const db = getDatabase();
    const now = new Date();

    const result = await db.run(
      `UPDATE notebooks SET title = ?, updatedAt = ? WHERE id = ?`,
      [newTitle, now.toISOString(), id]
    );

    const changes =
      typeof result === 'object' && result !== null && 'changes' in result
        ? (result as any).changes
        : result;

    if (changes === 0) {
      throw new NotFoundError('Notebook not found');
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new InternalServerError(
      `Failed to rename notebook: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function archiveNotebook(id: string): Promise<void> {
  try {
    const db = getDatabase();
    const now = new Date();

    const result = await db.run(
      `UPDATE notebooks SET isArchived = ?, updatedAt = ? WHERE id = ?`,
      [true, now.toISOString(), id]
    );

    const changes =
      typeof result === 'object' && result !== null && 'changes' in result
        ? (result as any).changes
        : result;

    if (changes === 0) {
      throw new NotFoundError('Notebook not found');
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new InternalServerError(
      `Failed to archive notebook: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function unarchiveNotebook(id: string): Promise<void> {
  try {
    const db = getDatabase();
    const now = new Date();

    const result = await db.run(
      `UPDATE notebooks SET isArchived = ?, updatedAt = ? WHERE id = ?`,
      [false, now.toISOString(), id]
    );

    const changes =
      typeof result === 'object' && result !== null && 'changes' in result
        ? (result as any).changes
        : result;

    if (changes === 0) {
      throw new NotFoundError('Notebook not found');
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new InternalServerError(
      `Failed to unarchive notebook: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function deleteNotebook(id: string): Promise<void> {
  try {
    const db = getDatabase();

    const result = await db.run(`DELETE FROM notebooks WHERE id = ?`, [id]);

    const changes =
      typeof result === 'object' && result !== null && 'changes' in result
        ? (result as any).changes
        : result;

    if (changes === 0) {
      throw new NotFoundError('Notebook not found');
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new InternalServerError(
      `Failed to delete notebook: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function moveNotebook(id: string, newParentFolderId: string | null): Promise<void> {
  try {
    const db = getDatabase();
    const now = new Date();

    const result = await db.run(
      `UPDATE notebooks SET parentFolderId = ?, updatedAt = ? WHERE id = ?`,
      [newParentFolderId, now.toISOString(), id]
    );

    const changes =
      typeof result === 'object' && result !== null && 'changes' in result
        ? (result as any).changes
        : result;

    if (changes === 0) {
      throw new NotFoundError('Notebook not found');
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new InternalServerError(
      `Failed to move notebook: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

export async function listNotebooks(
  ownerId: string,
  includeArchived: boolean = false,
  parentFolderId?: string | null
): Promise<Notebook[]> {
  try {
    const db = getDatabase();

    let sql = `SELECT * FROM notebooks WHERE ownerId = ?`;
    const params: (string | boolean | null)[] = [ownerId];

    if (!includeArchived) {
      sql += ` AND isArchived = ?`;
      params.push(false);
    }

    if (parentFolderId !== undefined) {
      if (parentFolderId === null) {
        sql += ` AND parentFolderId IS NULL`;
      } else {
        sql += ` AND parentFolderId = ?`;
        params.push(parentFolderId);
      }
    }

    sql += ` ORDER BY updatedAt DESC`;

    const rows = await db.query(sql, params);

    return rows.map((row: Record<string, unknown>) => {
      const isArchived = (row.isArchived as number) === 1 || row.isArchived === true;
      const metadataRaw = row.metadata as string | null;
      let metadata: Record<string, unknown> | null = null;
      if (metadataRaw) {
        try {
          metadata = JSON.parse(metadataRaw);
        } catch {
          metadata = null;
        }
      }

      return {
        id: row.id as string,
        ownerId: row.ownerId as string,
        title: row.title as string,
        isArchived,
        parentFolderId: row.parentFolderId as string | null,
        createdAt: new Date(row.createdAt as string),
        updatedAt: new Date(row.updatedAt as string),
        metadata,
      };
    });
  } catch (error) {
    throw new InternalServerError(
      `Failed to list notebooks: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
