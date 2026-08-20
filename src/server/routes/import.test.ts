import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import multer from 'multer';
import DuckDB from 'duckdb-async';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Mock authentication middleware to bypass auth in tests
vi.mock('../../api/middleware/auth', () => ({
  getAuthUser: () => ({ id: 'test-user-123', email: 'test@example.com' })
}));

// Mock database module to inject our in-memory DuckDB instance
// Adjust the mock path if your database module lives elsewhere
vi.mock('../../database', () => ({
  getDatabase: () => globalThis.__testDbInstance
}));

// Import the import router under test
import importRouter from './import';

describe('Import Endpoint', () => {
  let app: express.Express;
  let db: DuckDB;
  let server: any;
  let parquetPath: string;

  beforeEach(async () => {
    // Create a fresh in-memory DuckDB for each test
    db = new DuckDB();
    await db.open(':memory:');
    globalThis.__testDbInstance = db;

    // Generate a valid Parquet file using DuckDB itself
    const conn = await db.connect();
    await conn.run(
      'CREATE TABLE sample_parquet_data (id INT, name VARCHAR, value DOUBLE)'
    );
    await conn.run(
      "INSERT INTO sample_parquet_data VALUES (1, 'Alice', 10.5), (2, 'Bob', 20.3), (3, 'Charlie', 30.7)"
    );

    parquetPath = path.join(
      os.tmpdir(),
      `test-import-parquet-${Date.now()}.parquet`
    );
    await conn.run(`COPY sample_parquet_data TO '${parquetPath}' (FORMAT PARQUET)`);
    await conn.close();

    // Setup Express app with multer for multipart file uploads
    app = express();
    const upload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 } // 50 MB limit
    });
    app.use('/api/import', upload.single('file'), importRouter);

    // Start a real HTTP server so we can use fetch
    server = app.listen(0);
    await new Promise<void>((resolve) => {
      server.on('listening', resolve);
    });
  });

  afterEach(async () => {
    // Shutdown server
    if (server) {
      server.close();
      await new Promise<void>((resolve) => {
        server.on('close', resolve);
      });
    }

    // Close in-memory database
    if (db) {
      await db.close();
    }
    globalThis.__testDbInstance = null;

    // Clean up temporary Parquet file
    if (parquetPath && fs.existsSync(parquetPath)) {
      try {
        fs.unlinkSync(parquetPath);
      } catch {
        // ignore cleanup errors
      }
    }
  });

  async function sendImportRequest(
    fileBuffer: Buffer,
    filename: string,
    contentType: string
  ) {
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([fileBuffer], { type: contentType }),
      filename
    );

    const port = (server.address() as any).port;
    const response = await fetch(`http://localhost:${port}/api/import`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-token'
      },
      body: formData as any
    });

    return response;
  }

  it('should import a CSV file and return table information', async () => {
    const csvContent = `id,name,age,score
1,Alice,30,95.5
2,Bob,25,87.3
3,Charlie,35,92.1`;

    const csvBuffer = Buffer.from(csvContent);
    const response = await sendImportRequest(csvBuffer, 'test.csv', 'text/csv');

    expect(response.status).toBe(200);

    const result = await response.json();

    // Assert response contains required fields
    expect(result).toHaveProperty('tableName');
    expect(result).toHaveProperty('previewRows');
    expect(result).toHaveProperty('schema');

    expect(typeof result.tableName).toBe('string');
    expect(result.tableName.length).toBeGreaterThan(0);

    expect(Array.isArray(result.previewRows)).toBe(true);
    expect(result.previewRows.length).toBeGreaterThan(0);

    expect(Array.isArray(result.schema)).toBe(true);
    expect(result.schema.length).toBeGreaterThan(0);

    // Verify schema columns match CSV headers
    const schemaColumns = result.schema.map((col: any) =>
      typeof col === 'string' ? col : col.column_name || col.name
    );
    expect(schemaColumns).toEqual(['id', 'name', 'age', 'score']);

    // Verify preview rows contain expected data
    expect(result.previewRows[0]).toMatchObject({ id: 1, name: 'Alice' });

    // Assert table was actually created in DuckDB
    const conn = await db.connect();
    const tables = await conn.all(
      'SELECT table_name FROM information_schema.tables WHERE table_name = ?',
      [result.tableName]
    );
    expect(tables.length).toBe(1);

    // Verify row count
    const rows = await conn.all(`SELECT * FROM ${result.tableName}`);
    expect(rows.length).toBe(3);
    await conn.close();
  });

  it('should import a Parquet file and return table information', async () => {
    const parquetBuffer = fs.readFileSync(parquetPath);
    const response = await sendImportRequest(
      parquetBuffer,
      'test.parquet',
      'application/octet-stream'
    );

    expect(response.status).toBe(200);

    const result = await response.json();

    // Assert response contains required fields
    expect(result).toHaveProperty('tableName');
    expect(result).toHaveProperty('previewRows');
    expect(result).toHaveProperty('schema');

    expect(typeof result.tableName).toBe('string');
    expect(result.tableName.length).toBeGreaterThan(0);

    expect(Array.isArray(result.previewRows)).toBe(true);
    expect(result.previewRows.length).toBeGreaterThan(0);

    expect(Array.isArray(result.schema)).toBe(true);
    expect(result.schema.length).toBeGreaterThan(0);

    // Assert table was actually created in DuckDB
    const conn = await db.connect();
    const tables = await conn.all(
      'SELECT table_name FROM information_schema.tables WHERE table_name = ?',
      [result.tableName]
    );
    expect(tables.length).toBe(1);

    // Verify data matches original Parquet content
    const rows = await conn.all(`SELECT * FROM ${result.tableName}`);
    expect(rows.length).toBe(3);
    expect(rows[0]).toMatchObject({ id: 1, name: 'Alice', value: 10.5 });
    await conn.close();
  });

  it('should return 400 if no file is uploaded', async () => {
    const port = (server.address() as any).port;
    const response = await fetch(`http://localhost:${port}/api/import`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-token'
      }
    });

    expect(response.status).toBe(400);
  });
});
