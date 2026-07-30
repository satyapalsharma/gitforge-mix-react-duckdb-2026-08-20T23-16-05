import React, { useState, useEffect, useCallback } from 'react';
import { classNames } from '../lib/utils';

interface Notebook {
  id: string;
  title: string;
  description?: string;
  isFavorite: boolean;
  updatedAt: string;
  createdAt: string;
  userId: string;
  visibility: string;
}

interface NotebookListProps {
  notebooks: Notebook[];
  onNotebookUpdated?: (notebook: Notebook) => void;
  onNotebookDeleted?: (id: string) => void;
  onNotebookSelected?: (id: string) => void;
  selectedNotebookId?: string;
}

const StarIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill={filled ? '#fbbf24' : 'none'}
    stroke={filled ? '#fbbf24' : '#9ca3af'}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="star-icon"
  >
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const NotebookList: React.FC<NotebookListProps> = ({
  notebooks: initialNotebooks,
  onNotebookUpdated,
  onNotebookDeleted,
  onNotebookSelected,
  selectedNotebookId,
}) => {
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sorted = [...initialNotebooks].sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) {
        return b.isFavorite ? 1 : -1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    setNotebooks(sorted);
  }, [initialNotebooks]);

  const handleToggleFavorite = useCallback(async (e: React.MouseEvent, notebookId: string) => {
    e.stopPropagation();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/notebooks/${notebookId}/favorite`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        throw new Error(`Failed to update favorite status: ${response.statusText}`);
      }
      const updatedNotebook: Notebook = await response.json();
      setNotebooks((prev) => {
        const updated = prev.map((nb) => (nb.id === notebookId ? updatedNotebook : nb));
        return updated.sort((a, b) => {
          if (a.isFavorite !== b.isFavorite) {
            return b.isFavorite ? 1 : -1;
          }
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        });
      });
      onNotebookUpdated?.(updatedNotebook);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update favorite');
    } finally {
      setLoading(false);
    }
  }, [onNotebookUpdated]);

  const handleNotebookClick = useCallback((id: string) => {
    onNotebookSelected?.(id);
  }, [onNotebookSelected]);

  if (notebooks.length === 0) {
    return (
      <div className="notebook-list-empty">
        <p>No notebooks yet. Create your first notebook to get started.</p>
      </div>
    );
  }

  return (
    <div className="notebook-list-container">
      {error && <div className="notebook-list-error">{error}</div>}
      <ul className="notebook-list">
        {notebooks.map((notebook) => (
          <li
            key={notebook.id}
            className={classNames(
              'notebook-list-item',
              selectedNotebookId === notebook.id && 'notebook-list-item--selected'
            )}
            onClick={() => handleNotebookClick(notebook.id)}
          >
            <div className="notebook-list-item-content">
              <div className="notebook-list-item-header">
                <h3 className="notebook-list-item-title">{notebook.title}</h3>
                <button
                  className="notebook-list-item-favorite"
                  onClick={(e) => handleToggleFavorite(e, notebook.id)}
                  disabled={loading}
                  aria-label={notebook.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  title={notebook.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                >
                  <StarIcon filled={notebook.isFavorite} />
                </button>
              </div>
              {notebook.description && (
                <p className="notebook-list-item-description">{notebook.description}</p>
              )}
              <div className="notebook-list-item-meta">
                <span className="notebook-list-item-date">
                  Updated {new Date(notebook.updatedAt).toLocaleDateString()}
                </span>
                <span className={classNames(
                  'notebook-list-item-visibility',
                  `notebook-list-item-visibility--${notebook.visibility}`
                )}>
                  {notebook.visibility}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default NotebookList;
