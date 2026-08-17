import { Router, Request, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '@/config/database';
import { AuthService } from '@/api/auth';
import fs from 'fs';
import path from 'path';
import os from 'os';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (_req, file, cb) => {
    const allowedExtensions = ['.csv', '.parquet'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only CSV and Parquet files are allowed.'));
    }
  },
});

function authenticate(req: Request, res: Response, next: Function): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const token = authHeader.substring(7);
  const session = AuthService.validateSession(token);
  if (!session) {
    return res.status(401).json({ error: 'Invalid session' });
  }
  (req as any).userId = session.user.id;
  next();
}

interface ImportResponse {
  tableName: string;
  preview: Record<string, unknown>[];
  schema: { name: string; type: string }[];
  rowCount: number;
}

router.post(
  '/notebooks/:id/import',
  authenticate,
  upload.single('file'),
  async (req: any, res: Response<ImportResponse | { error: string }>) => {
    const tempFiles: string[] = [];

    try {
      const notebookId = req.params.id;
      const userId = req.userId;

      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      // Verify notebook access
      const db = getDatabase();
      const notebookStmt = db.prepare('SELECT owner_id, is_public FROM notebooks WHERE id = ?');
      const notebookRow = notebookStmt.get(notebookId) as
        | { owner_id: string; is_public: boolean }
        | undefined;
      notebookStmt.close();

      if (!notebookRow) {
        return res.status(404).json({ error: 'Notebook not found' });
      }

      const isOwner = notebookRow.owner_id === userId;
      if (!isOwner && !notebookRow.is_public) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const file = req.file;
      const ext = path.extname(file.originalname).toLowerCase();

      // Write buffer to temp file
      const tempDir = os.tmpdir();
      const tempFileName = `${uuidv4()}${ext}`;
      const tempFilePath = path.join(tempDir, tempFileName);
      fs.writeFileSync(tempFilePath, file.buffer);
      tempFiles.push(tempFilePath);

      // Generate table name
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const sanitizedNotebookId = notebookId.replace(/[^a-zA-Z0-9_]/g, '_');
      const tableName = `notebook_${sanitizedNotebookId}_${timestamp}`;

      // Import data using DuckDB
      let importQuery: string;
      if (ext === '.csv') {
        importQuery = `CREATE TABLE ${tableName} AS SELECT * FROM read_csv('${tempFilePath}', auto_detect=true, header=true)`;
      } else if (ext === '.parquet') {
        importQuery = `CREATE TABLE ${tableName} AS SELECT * FROM read_parquet('${tempFilePath}')`;
      } else {
        return res.status(400).json({ error: 'Unsupported file type' });
      }

      db.exec(importQuery, (err: Error | null) => {
        if (err) {
          tempFiles.forEach((f) => {
            try { fs.unlinkSync(f); } catch { /* ignore cleanup errors */ }
          });
          return res.status(500).json({ error: `Failed to import data: ${err.message}` });
        }

        try {
          // Get schema
          const schemaStmt = db.prepare(`PRAGMA table_info('${tableName}')`);
          const columns = schemaStmt.all() as Array<{ name: string; type: string }>;
          schemaStmt.close();

          const schema = columns.map((col) => ({
            name: col.name,
            type: col.type,
          }));

          // Get preview (first 10 rows)
          const previewStmt = db.prepare(`SELECT * FROM ${tableName} LIMIT 10`);
          const preview = previewStmt.all() as Record<string, unknown>[];
          previewStmt.close();

          // Get total row count
          const countStmt = db.prepare(`SELECT COUNT(*) as count FROM ${tableName}`);
          const countRow = countStmt.get() as { count: number };
          countStmt.close();

          res.json({
            tableName,
            preview,
            schema,
            rowCount: countRow.count,
          });
        } catch (error) {
          console.error('Error querying imported data:', error);
          return res.status(500).json({ error: 'Failed to query imported data' });
        } finally {
          // Clean up temp files
          tempFiles.forEach((f) => {
            try { fs.unlinkSync(f); } catch { /* ignore cleanup errors */ }
          });
        }
      });
    } catch (error) {
      console.error('Import error:', error);
      tempFiles.forEach((f) => {
        try { fs.unlinkSync(f); } catch { /* ignore cleanup errors */ }
      });
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
