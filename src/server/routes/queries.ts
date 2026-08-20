import { Router } from 'express';
import { getDatabase } from '../database';
import { getAuthUser } from '../api/middleware/auth';
import { replaceParameters, findMissingParameters } from '../../utils/queryParameters';

const router = Router();

/**
 * Execute a SQL query with optional parameter substitution.
 * Accepts POST requests with body: { sql: string, parameters?: Record<string, unknown> }
 */
router.post('/execute', async (req, res) => {
  try {
    const { sql, parameters } = req.body;

    // Validate SQL is provided
    if (!sql || typeof sql !== 'string') {
      return res.status(400).json({ error: 'SQL query is required' });
    }

    const trimmedSql = sql.trim();

    if (!trimmedSql) {
      return res.status(400).json({ error: 'SQL query cannot be empty' });
    }

    let finalSql = trimmedSql;

    // Replace parameters if provided
    if (parameters && typeof parameters === 'object' && !Array.isArray(parameters)) {
      finalSql = replaceParameters(trimmedSql, parameters as Record<string, unknown>);

      // Check for missing parameters (any {{param}} that wasn't replaced)
      const missingParams = findMissingParameters(finalSql);
      if (missingParams.length > 0) {
        return res.status(400).json({
          error: `Missing parameters: ${missingParams.join(', ')}`,
          missingParameters: missingParams,
        });
      }
    }

    // Execute query with DuckDB
    const db = getDatabase();
    const result = await db.query(finalSql);

    // Convert DuckDB result to JSON-serializable format
    const columns = result.columns;
    const rows = result.toArray().map((row) => {
      const obj: Record<string, unknown> = {};
      columns.forEach((col, index) => {
        obj[col] = row[index];
      });
      return obj;
    });

    res.json({
      columns,
      rows,
      rowCount: rows.length,
    });
  } catch (error) {
    console.error('Query execution error:', error);

    // Handle DuckDB-specific errors
    if (error instanceof Error) {
      return res.status(400).json({
        error: error.message,
      });
    }

    res.status(500).json({ error: 'Query execution failed' });
  }
});

export default router;
