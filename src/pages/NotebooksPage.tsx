import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth.store';
import NotebookList from '@/components/NotebookList';
import FolderBreadcrumb from '@/components/FolderBreadcrumb';
import type { Notebook } from '@/lib/notebooks';

function NotebooksPage() {
  const navigate = useNavigate();
  const { id: notebookId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);

  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [folders, setFolders] = useState<Notebook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const currentFolderId = searchParams.get('folderId');

  const fetchNotebooks = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('includeArchived', String(showArchived));
      if (currentFolderId) {
        params.set('parentFolderId', currentFolderId);
      }

      const response = await axios.get<Notebook[]>('/api/notebooks', {
        params,
      });

      const all = response.data;
      const foldersList = all.filter((nb) => {
        const meta = nb.metadata || {};
        return meta.isFolder === true;
      });
      const notebooksList = all.filter((nb) => {
        const meta = nb.metadata || {};
        return meta.isFolder !== true;
      });

      setFolders(foldersList);
      setNotebooks(notebooksList);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch notebooks';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [user, showArchived, currentFolderId]);

  useEffect(() => {
    fetchNotebooks();
  }, [fetchNotebooks]);

  const handleNavigate = (id: string) => {
    navigate(`/notebooks/${id}`);
  };

  const handleNavigateToFolder = (folderId: string) => {
    setSearchParams({ folderId });
  };

  const handleCreateNotebook = async (title: string) => {
    if (!user) return;
    await axios.post(
      '/api/notebooks',
      { title, parentFolderId: currentFolderId || undefined },
      { headers: { 'Content-Type': 'application/json' } }
    );
    await fetchNotebooks();
  };

  const handleCreateFolder = async (name: string) => {
    if (!user) return;
    await axios.post(
      '/api/notebooks',
      { title: name, parentFolderId: currentFolderId || undefined, metadata: { isFolder: true } },
      { headers: { 'Content-Type': 'application/json' } }
    );
    await fetchNotebooks();
  };

  const handleRename = async (notebookId: string, newTitle: string) => {
    await axios.patch(`/api/notebooks/${notebookId}`, { title: newTitle });
    await fetchNotebooks();
  };

  const handleArchive = async (notebookId: string) => {
    await axios.post(`/api/notebooks/${notebookId}/archive`);
    await fetchNotebooks();
  };

  const handleUnarchive = async (notebookId: string) => {
    await axios.post(`/api/notebooks/${notebookId}/unarchive`);
    await fetchNotebooks();
  };

  const handleDelete = async (notebookId: string) => {
    await axios.delete(`/api/notebooks/${notebookId}`);
    await fetchNotebooks();
  };

  if (!user) {
    return <div className=\"loading-state\">Please log in to view notebooks.</div>;
  }

  return (
    <div>
      <FolderBreadcrumb folders={folders} currentFolderId={currentFolderId} />

      <div className=\"toggle-bar\">
        <label>
          <input
            type=\"checkbox\"
            checked={showArchived}\n
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          {' '}Show archived
        </label>
      </div>

      {error && <div className=\"error-state\">{error}</div>}

      <NotebookList
        notebooks={notebooks}
        folders={folders}
        currentFolderId={currentFolderId}
        onNavigate={handleNavigate}
        onRename={handleRename}
        onArchive={handleArchive}
        onUnarchive={handleUnarchive}
        onDelete={handleDelete}
        onCreateNotebook={handleCreateNotebook}
        onCreateFolder={handleCreateFolder}
        isLoading={isLoading}
      />
    </div>
  );
}

export default NotebooksPage;
