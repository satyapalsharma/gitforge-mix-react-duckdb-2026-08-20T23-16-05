import { getDatabase } from './config/database';
import { Notebook } from '../models/Notebook.model';

const db = getDatabase();
const now = () => new Date().toISOString();

export async function toggleFavorite(notebookId: string): Promise<Notebook> {
  const current = db.prepare('SELECT * FROM notebooks WHERE id = ?').get(notebookId) as any;
  if (!current) {
    throw new Error('Notebook not found');
  }
  const newFavorite = current.isFavorite ? 0 : 1;
  const updatedAt = now();
  const updated = db.prepare(
    'UPDATE notebooks SET isFavorite = ?, updatedAt = ? WHERE id = ?'
  ).run(newFavorite, updatedAt, notebookId);
  
  const notebook = db.prepare('SELECT * FROM notebooks WHERE id = ?').get(notebookId) as Notebook;
  return notebook;
}

export async function getNotebooks(userId: string): Promise<Notebook[]> {
  const notebooks = db.prepare('SELECT * FROM notebooks WHERE userId = ? ORDER BY isFavorite DESC, updatedAt DESC').all(userId) as Notebook[];
  return notebooks;
}

export async function getNotebookById(id: string): Promise<Notebook | null> {
  const notebook = db.prepare('SELECT * FROM notebooks WHERE id = ?').get(id) as Notebook | undefined;
  return notebook || null;
}
