export interface QueryHistoryEntry {
  id: string;
  notebookId: string;
  userId: string;
  queryText: string;
  executedAt: string;
  resultReference?: string;
}

export class QueryHistoryModel {
  private db = getDatabase();

  create(entry: Omit<QueryHistoryEntry, 'id'>): QueryHistoryEntry {
    const id = crypto.randomUUID();
    const stmt = this.db.prepare(
      `INSERT INTO query_history (id, notebook_id, user_id, query_text, executed_at, result_reference)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      entry.notebookId,
      entry.userId,
      entry.queryText,
      entry.executedAt,
      entry.resultReference || null
    );

    // Prune old entries beyond 100
    this.pruneOldEntries(entry.notebookId, entry.userId, 100);

    return { ...entry, id };
  }

  findByNotebookId(
    notebookId: string,
    userId: string,
    limit: number = 100
  ): QueryHistoryEntry[] {
    const stmt = this.db.prepare(
      `SELECT * FROM query_history
       WHERE notebook_id = ? AND user_id = ?
       ORDER BY executed_at DESC
       LIMIT ?`
    );
    const rows = stmt.all(notebookId, userId, limit) as any[];
    return rows.map(this.mapRowToEntry);
  }

  deleteById(id: string): void {
    const stmt = this.db.prepare(`DELETE FROM query_history WHERE id = ?`);
    stmt.run(id);
  }

  deleteByNotebookId(notebookId: string, userId: string): void {
    const stmt = this.db.prepare(
      `DELETE FROM query_history WHERE notebook_id = ? AND user_id = ?`
    );
    stmt.run(notebookId, userId);
  }

  private pruneOldEntries(notebookId: string, userId: string, keepCount: number): void {
    const countStmt = this.db.prepare(
      `SELECT COUNT(*) as count FROM query_history WHERE notebook_id = ? AND user_id = ?`
    );
    const result = countStmt.get(notebookId, userId) as { count: number };

    if (result.count > keepCount) {
      const deleteStmt = this.db.prepare(
        `DELETE FROM query_history WHERE id IN (
         SELECT id FROM query_history
         WHERE notebook_id = ? AND user_id = ?
         ORDER BY executed_at DESC
         LIMIT -1 OFFSET ?
       )`
      );
      deleteStmt.run(notebookId, userId, keepCount);
    }
  }

  private mapRowToEntry(row: any): QueryHistoryEntry {
    return {
      id: row.id,
      notebookId: row.notebook_id,
      userId: row.user_id,
      queryText: row.query_text,
      executedAt: row.executed_at,
      resultReference: row.result_reference || undefined,
    };
  }
}
