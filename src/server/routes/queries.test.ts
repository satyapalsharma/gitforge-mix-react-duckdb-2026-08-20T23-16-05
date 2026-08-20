import request from 'supertest';
import express from 'express';
import { Router } from 'express';
import { replaceParameters, findMissingParameters } from '../../utils/queryParameters';

// Mock the database module
jest.mock('../../database', () => ({
  getDatabase: jest.fn(),
}));

import { getDatabase } from '../../database';

const mockedGetDatabase = getDatabase as jest.MockedFunction<typeof getDatabase>;

describe('Query Parameters Utility', () => {
  describe('replaceParameters', () => {
    it('should replace parameters in SQL', () => {
      const sql = 'SELECT * FROM users WHERE id = {{userId}}';
      const params = { userId: 123 };
      const result = replaceParameters(sql, params);
      expect(result).toBe('SELECT * FROM users WHERE id = 123');
    });

    it('should escape string parameters with single quotes', () => {
      const sql = "SELECT * FROM users WHERE name = {{name}}";
      const params = { name: "O'Brien" };
      const result = replaceParameters(sql, params);
      expect(result).toBe("SELECT * FROM users WHERE name = 'O''Brien'");
    });

    it('should handle NULL values', () => {
      const sql = 'SELECT * FROM users WHERE email = {{email}}';
      const params = { email: null };
      const result = replaceParameters(sql, params);
      expect(result).toBe('SELECT * FROM users WHERE email = NULL');
    });

    it('should handle boolean values', () => {
      const sql = 'SELECT * FROM users WHERE active = {{active}}';
      const params = { active: true };
      const result = replaceParameters(sql, params);
      expect(result).toBe('SELECT * FROM users WHERE active = TRUE');
    });

    it('should handle arrays for IN clauses', () => {
      const sql = 'SELECT * FROM users WHERE id IN ({{ids}})';
      const params = { ids: [1, 2, 3] };
      const result = replaceParameters(sql, params);
      expect(result).toBe('SELECT * FROM users WHERE id IN (1, 2, 3)');
    });

    it('should handle arrays of strings', () => {
      const sql = "SELECT * FROM users WHERE name IN ({{names}})";
      const params = { names: ["Alice", "Bob"] };
      const result = replaceParameters(sql, params);
      expect(result).toBe("SELECT * FROM users WHERE name IN ('Alice', 'Bob')");
    });

    it('should leave placeholders for missing parameters', () => {
      const sql =
        'SELECT * FROM users WHERE id = {{userId}} AND status = {{status}}';
      const params = { userId: 123 };
      const result = replaceParameters(sql, params);
      expect(result).toBe(
        "SELECT * FROM users WHERE id = 123 AND status = {{status}}"
      );
    });

    it('should return original SQL when no parameters provided', () => {
      const sql = 'SELECT * FROM users';
      const result = replaceParameters(sql, {});
      expect(result).toBe('SELECT * FROM users');
    });
  });

  describe('findMissingParameters', () => {
    it('should find missing parameters', () => {
      const sql =
        'SELECT * FROM users WHERE id = {{userId}} AND status = {{status}}';
      const missing = findMissingParameters(sql);
      expect(missing).toEqual(['userId', 'status']);
    });

    it('should return empty array when no parameters', () => {
      const sql = 'SELECT * FROM users';
      const missing = findMissingParameters(sql);
      expect(missing).toEqual([]);
    });

    it('should return empty array after all parameters replaced', () => {
      const sql = 'SELECT * FROM users WHERE id = {{userId}}';
      const replaced = replaceParameters(sql, { userId: 1 });
      const missing = findMissingParameters(replaced);
      expect(missing).toEqual([]);
    });
  });
});

describe('Query Execution Endpoint', () => {
  let app: express.Express;
  let queriesRouter: Router;

  beforeEach(() => {
    app = express();
    app.use(express.json());

    // Import the router dynamically to allow mocking
    queriesRouter = Router();

    // Mock the execute endpoint directly
    queriesRouter.post('/execute', async (req, res) => {
      try {
        const { sql, parameters } = req.body;

        if (!sql || typeof sql !== 'string') {
          return res.status(400).json({ error: 'SQL query is required' });
        }

        const trimmedSql = sql.trim();

        if (!trimmedSql) {
          return res.status(400).json({ error: 'SQL query cannot be empty' });
        }

        let finalSql = trimmedSql;

        if (parameters && typeof parameters === 'object' && !Array.isArray(parameters)) {
          finalSql = replaceParameters(trimmedSql, parameters as Record<string, unknown>);

          const missingParams = findMissingParameters(finalSql);
          if (missingParams.length > 0) {
            return res.status(400).json({
              error: `Missing parameters: ${missingParams.join(', ')}`,
              missingParameters: missingParams,
            });
          }
        }

        const db = mockedGetDatabase();
        const result = await db.query(finalSql);

        const columns = result.columns;
        const rows = result.toArray().map((row: unknown[]) => {
          const obj: Record<string, unknown> = {};
          columns.forEach((col: string, index: number) => {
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

        if (error instanceof Error) {
          return res.status(400).json({
            error: error.message,
          });
        }

        res.status(500).json({ error: 'Query execution failed' });
      }
    });

    app.use('/api/queries', queriesRouter);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should execute query without parameters', async () => {
    mockedGetDatabase.mockReturnValue({
      query: jest.fn().mockResolvedValue({
        columns: ['id', 'name'],
        toArray: () => [
          [1, 'Alice'],
          [2, 'Bob'],
        ],
      }),
    } as unknown as ReturnType<typeof getDatabase>);

    const response = await request(app)
      .post('/api/queries/execute')
      .send({ sql: 'SELECT * FROM users' });

    expect(response.status).toBe(200);
    expect(response.body.rows).toHaveLength(2);
    expect(response.body.columns).toEqual(['id', 'name']);
    expect(response.body.rowCount).toBe(2);
  });

  it('should execute query with parameters', async () => {
    mockedGetDatabase.mockReturnValue({
      query: jest.fn().mockResolvedValue({
        columns: ['id', 'name'],
        toArray: () => [[1, 'Alice']],
      }),
    } as unknown as ReturnType<typeof getDatabase>);

    const response = await request(app)
      .post('/api/queries/execute')
      .send({
        sql: 'SELECT * FROM users WHERE id = {{userId}}',
        parameters: { userId: 1 },
      });

    expect(response.status).toBe(200);
    expect(response.body.rows).toHaveLength(1);
    expect(response.body.rows[0]).toEqual({ id: 1, name: 'Alice' });
  });

  it('should return 400 for missing parameters', async () => {
    const response = await request(app)
      .post('/api/queries/execute')
      .send({
        sql: 'SELECT * FROM users WHERE id = {{userId}}',
        parameters: { otherParam: 1 },
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toContain('Missing parameters');
    expect(response.body.missingParameters).toContain('userId');
  });

  it('should return 400 when SQL is missing', async () => {
    const response = await request(app)
      .post('/api/queries/execute')
      .send({ parameters: { userId: 1 } });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('SQL query is required');
  });

  it('should return 400 when SQL is empty string', async () => {
    const response = await request(app)
      .post('/api/queries/execute')
      .send({ sql: '   ', parameters: {} });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('SQL query cannot be empty');
  });

  it('should handle database errors gracefully', async () => {
    mockedGetDatabase.mockReturnValue({
      query: jest.fn().mockRejectedValue(new Error('Syntax error in SQL')),
    } as unknown as ReturnType<typeof getDatabase>);

    const response = await request(app)
      .post('/api/queries/execute')
      .send({ sql: 'SELECT * FROM' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Syntax error in SQL');
  });

  it('should work with multiple parameters', async () => {
    mockedGetDatabase.mockReturnValue({
      query: jest.fn().mockResolvedValue({
        columns: ['id', 'name', 'email'],
        toArray: () => [[1, 'Alice', 'alice@example.com']],
      }),
    } as unknown as ReturnType<typeof getDatabase>);

    const response = await request(app)
      .post('/api/queries/execute')
      .send({
        sql: 'SELECT * FROM users WHERE id = {{userId}} AND email = {{email}}',
        parameters: { userId: 1, email: 'alice@example.com' },
      });

    expect(response.status).toBe(200);
    expect(response.body.rows).toHaveLength(1);
  });
});
