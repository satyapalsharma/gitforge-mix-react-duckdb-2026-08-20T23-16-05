import React, { useState, useEffect } from 'react';
import { NotebookList } from './components/NotebookList';
import { NotebookActions } from './components/NotebookActions';
import { ShareModal } from './components/ShareModal';
import { api } from './api/client';
import { getDatabase, initializeDatabase } from './config/database';
import { notebooksRouter } from './api/notebooks';
import { authRouter, authMiddleware } from './api/auth';
import express from 'express';

interface Notebook {
  id: string;
  title: string;
  content?: string;
  folderId?: string;
  ownerId: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function App() {
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const DuckDB = (await import('duckdb-async')).default;
      const db = new DuckDB();
      await db.open(':memory:');
      await initializeDatabase(db);
      (window as unknown as { db: DuckDB }).db = db;

      const app = express();
      app.use(express.json());
      app.use('/api', authRouter);
      app.use('/api', authMiddleware, notebooksRouter);

      (window as unknown as { apiApp: express.Express }).apiApp = app;

      const token = localStorage.getItem('auth_token');
      if (token) {
        setCurrentUserId('user-1');
      }

      setLoading(false);
    };

    init();
  }, []);

  useEffect(() => {
    const fetchNotebooks = async () => {
      try {
        const response = await api.get('/notebooks');
        setNotebooks(response.data as Notebook[]);
      } catch (err) {
        console.error('Failed to fetch notebooks:', err);
      }
    };

    if (!loading) {
      fetchNotebooks();
    }
  }, [loading]);

  const handleCreateNotebook = async () => {
    try {
      const response = await api.post('/notebooks', {
        title: 'New Notebook',
        content: '',
      });
      const notebook = response.data as Notebook;
      setNotebooks((prev) => [...prev, notebook]);
    } catch (err) {
      console.error('Failed to create notebook:', err);
    }
  };

  const handleDeleteNotebook = (id: string) => {
    setNotebooks((prev) => prev.filter((nb) => nb.id !== id));
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Notebooks</h1>
        <button className="btn-primary" onClick={handleCreateNotebook}>
          New Notebook
        </button>
      </header>

      <main className="app-main">
        <NotebookList
          notebooks={notebooks}
          currentUserId={currentUserId}
          onNotebookClick={(id) => console.log('Notebook clicked:', id)}
          onDelete={handleDeleteNotebook}
        />
      </main>
    </div>
  );
}

export default App;
