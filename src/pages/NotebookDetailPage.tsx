import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth.store';
import NotebookActions from '@/components/NotebookActions';
import type { Notebook } from '@/lib/notebooks';

interface Folder {
  id: string;
  title: string;
  parentFolderId: string | null;
}

function NotebookDetailPage() {
  const { id: notebookId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [breadcrumbTrail, setBreadcrumbTrail] = useState<Folder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotebook = useCallback(async () => {
    if (!notebookId || !user) return;
    setIsLoading(true);
    setError(null);
    try {
      const response = await axios.get<Notebook>(`/api/notebooks/${notebookId}`);
      setNotebook(response.data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch notebook';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [notebookId, user]);

  const fetchFolders = useCallback(async () => {
    if (!user) return;
    try {
      const response = await axios.get<Notebook[]>('/api/notebooks', {
        params: { includeArchived: 'true' },
      });
      const all = response.data;
      const foldersList = all
        .filter((nb) => {
          const meta = nb.metadata || {};
          return meta.isFolder === true;
        })
        .map((nb) => ({
          id: nb.id,
          title: nb.title,
          parentFolderId: nb.parentFolderId,
        }));
      setFolders(foldersList);
    } catch {
      // Silently fail folder fetch; detail page can still work without folders
    }
  }, [user]);

  useEffect(() => {
    fetchNotebook();
    fetchFolders();
  }, [fetchNotebook, fetchFolders]);

  useEffect(() => {
    if (!notebook || !folders.length) return;

    const trail: Folder[] = [];
    let currentParentId: string | null = notebook.parentFolderId;

    while (currentParentId) {
      const folder = folders.find((f) => f.id === currentParentId);
      if (!folder) break;
      trail.unshift(folder);
      currentParentId = folder.parentFolderId;
    }

    setBreadcrumbTrail(trail);
  }, [notebook, folders]);

  const handleRename = async (id: string, newTitle: string) => {
    await axios.patch(`/api/notebooks/${id}`, { title: newTitle });
    await fetchNotebook();
  };

  const handleArchive = async (id: string) => {
    await axios.post(`/api/notebooks/${id}/archive`);
    await fetchNotebook();
  };

  const handleUnarchive = async (id: string) => {
    await axios.post(`/api/notebooks/${id}/unarchive`);
    await fetchNotebook();
  };

  const handleDelete = async (id: string) => {
    await axios.delete(`/api/notebooks/${id}`);
    navigate('/notebooks');
  };

  const handleMove = async (id: string, parentFolderId: string | null) => {
    await axios.post(`/api/notebooks/${id}/move`, { parentFolderId });
    await fetchNotebook();
    await fetchFolders();
  };

  const handleNavigateToFolder = (folderId: string | null) => {
    if (folderId === null) {
      navigate('/notebooks');
    } else {
      navigate(`/notebooks?folderId=${folderId}`);
    }
  };

  if (!user) {
    return <div className="loading-state">Please log in to view notebooks.</div>;
  }

  if (isLoading) {
    return <div className="loading-state">Loading notebook...</div>;
  }

  if (error || !notebook) {
    return (
      <div className="notebook-detail-error">
        <p>{error || 'Notebook not found'}</p>
        <button className="btn btn-primary" onClick={() => navigate('/notebooks')}>
          Back to Notebooks
        </button>
      </div>
    );
  }

  return (
    <div className="notebook-detail-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <span
          className="breadcrumb-item"
          onClick={() => navigate('/notebooks')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && navigate('/notebooks')}
        >
          Home
        </span>
        {breadcrumbTrail.map((folder, index) => (
          <span key={folder.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <span className="breadcrumb-separator">/</span>
            {index === breadcrumbTrail.length - 1 ? (
              <span className="breadcrumb-current">{folder.title}</span>
            ) : (
              <span
                className="breadcrumb-item"
                onClick={() => handleNavigateToFolder(folder.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleNavigateToFolder(folder.id)}
              >
                {folder.title}
              </span>
            )}
          </span>
        ))}
        <span className="breadcrumb-separator">/</span>
        <span className="breadcrumb-current">{notebook.title}</span>
      </nav>

      <NotebookActions
        notebook={notebook}
        folders={folders}
        onRename={handleRename}
        onArchive={handleArchive}
        onUnarchive={handleUnarchive}
        onDelete={handleDelete}
        onMove={handleMove}
        onNavigateToFolder={handleNavigateToFolder}
      />

      <div className="notebook-detail-content">
        <div className="notebook-detail-placeholder">
          <div className="placeholder-icon">📓</div>
          <h2>Notebook Content</h2>
          <p>This is the detail view for <strong>{notebook.title}</strong>.</p>
          <p className="placeholder-hint">Cells and query results will appear here.</p>
        </div>
      </div>
    </div>
  );
}

export default NotebookDetailPage;
