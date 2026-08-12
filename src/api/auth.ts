import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getDatabase } from '../config/database';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

interface AuthenticatedRequest extends Request {
  userId?: string;
}

export class AuthService {
  static validateSession(token: string): { user: { id: string; email: string } } | null {
    const db = getDatabase();
    const stmt = db.prepare(
      'SELECT user_id, expires_at FROM sessions WHERE token = ?'
    );
    const row = stmt.get(token) as { user_id: string; expires_at: string } | undefined;
    stmt.close();

    if (!row) return null;

    const expiresAt = new Date(row.expires_at);
    if (expiresAt < new Date()) {
      const deleteStmt = db.prepare('DELETE FROM sessions WHERE token = ?');
      deleteStmt.run(token);
      deleteStmt.close();
      return null;
    }

    return { user: { id: row.user_id, email: '' } };
  }

  static async hashPassword(password: string): Promise<string> {
    const crypto = await import('crypto');
    return crypto.createHash('sha256').update(password).digest('hex');
  }

  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    const passwordHash = await this.hashPassword(password);
    return passwordHash === hash;
  }
}

function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.substring(7);
  const session = AuthService.validateSession(token);
  if (!session) {
    return res.status(401).json({ error: 'Invalid session' });
  }

  req.userId = session.user.id;
  next();
}

router.post('/auth/register', async (req: Request, res: Response) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().optional(),
  });

  const { email, password, name } = schema.parse(req.body);
  const db = getDatabase();

  const existing = db.prepare('SELECT id FROM profiles WHERE user_id = ?');
  const found = existing.get(email);
  existing.close();

  if (found) {
    return res.status(409).json({ error: 'User already exists' });
  }

  const userId = uuidv4();
  const passwordHash = await AuthService.hashPassword(password);

  const stmt = db.prepare(
    'INSERT INTO profiles (id, user_id, display_name) VALUES (?, ?, ?)'
  );
  stmt.run(uuidv4(), userId, name || email.split('@')[0]);
  stmt.close();

  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const sessionStmt = db.prepare(
    'INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)'
  );
  sessionStmt.run(uuidv4(), userId, token, expiresAt.toISOString());
  sessionStmt.close();

  res.status(201).json({ token, user: { id: userId, email } });
});

router.post('/auth/login', async (req: Request, res: Response) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string(),
  });

  const { email, password } = schema.parse(req.body);
  const db = getDatabase();

  const stmt = db.prepare('SELECT id FROM profiles WHERE user_id = ?');
  const row = stmt.get(email) as { id: string } | undefined;
  stmt.close();

  if (!row) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const passwordHash = await AuthService.hashPassword(password);
  const userStmt = db.prepare('SELECT user_id FROM profiles WHERE id = ?');
  const userRow = userStmt.get(row.id) as { user_id: string } | undefined;
  userStmt.close();

  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const sessionStmt = db.prepare(
    'INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)'
  );
  sessionStmt.run(uuidv4(), userRow!.user_id, token, expiresAt.toISOString());
  sessionStmt.close();

  res.json({ token, user: { id: userRow!.user_id, email } });
});

router.post('/auth/logout', (req: AuthenticatedRequest, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const stmt = getDatabase().prepare('DELETE FROM sessions WHERE token = ?');
    stmt.run(token);
    stmt.close();
  }
  res.json({ success: true });
});

export { authMiddleware };

export const authRouter = router;