import React, { useState, useEffect, useCallback } from 'react';
import NotebookList from '../components/NotebookList';
import { Notebook } from '../models/Notebook.model';

const NotebooksPage: React.FC = () => {
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotebooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/notebooks');
      if (!response.ok) {
        throw new Error(`Failed to fetch notebooks: ${response.statusText}`);
      }
      const data: Notebook[] = await response.json();
      setNotebooks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notebooks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotebooks();
  }, [fetchNotebooks]);

  const handleNotebookUpdated = useCallback((updatedNotebook: Notebook) => {
    setNotebooks((prev) => prev.map((nb) => (nb.id === updatedNotebook.id ? updatedNotebook : nb)));
  }, []);

  const handleNotebookDeleted = useCallback((deletedId: string) => {
    setNotebooks((prev) => prev.filter((nb) => nb.id !== deletedId));
  }, []);

  const handleNotebookSelected = useCallback((id: string) => {
    console.log('Selected notebook:', id);
  }, []);

  if (loading) {
    return (
      <div className="notebooks-page">
        <div className="notebooks-page-header">
          <h1>Notebooks</h1>
        </div>
        <div className="notebooks-page-loading">Loading notebooks...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="notebooks-page">
        <div className="notebooks-page-header">
          <h1>Notebooks</h1>
        </div>
        <div className="notebooks-page-error">{error}</div>
      </div>
    );
  }

  return (
    <div className="notebooks-page">
      <div className="notebooks-page-header">
        <h1>Notebooks</h1>
      </div>
      <NotebookList
        notebooks={notebooks}
        onNotebookUpdated={handleNotebookUpdated}
        onNotebookDeleted={handleNotebookDeleted}
        onNotebookSelected={handleNotebookSelected}
      />
    </div>
  );
};

export default NotebooksPage;
