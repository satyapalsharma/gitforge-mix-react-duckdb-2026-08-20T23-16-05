import { useState } from 'react';
import type { Notebook } from '@/lib/notebooks';

interface NotebookListProps {
  notebooks: Notebook[];
  folders: Notebook[];
  currentFolderId: string | null;
  onNavigate: (notebookId: string) => void;
  onRename: (notebookId: string, newTitle: string) => Promise<void>;
  onArchive: (notebookId: string) => Promise<void>;
  onUnarchive: (notebookId: string) => Promise<void>;
  onDelete: (notebookId: string) => Promise<void>;
  onCreateNotebook: (title: string) => Promise<void>;
  onCreateFolder: (name: string) => Promise<void>;
  isLoading?: boolean;
}

function NotebookList({
  notebooks,
  folders,
  currentFolderId,
  onNavigate,
  onRename,
  onArchive,
  onUnarchive,
  onDelete,
  onCreateNotebook,
  onCreateFolder,
  isLoading = false,
}: NotebookListProps) {
  const [newNotebookTitle, setNewNotebookTitle] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateNotebook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotebookTitle.trim()) return;
    setIsSubmitting(true);
    try {
      await onCreateNotebook(newNotebookTitle.trim());
      setNewNotebookTitle('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setIsSubmitting(true);
    try {
      await onCreateFolder(newFolderName.trim());
      setNewFolderName('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const startRename = (id: string, currentTitle: string) => {
    setRenamingId(id);
    setRenameValue(currentTitle);
  };

  const submitRename = async (id: string) => {
    if (!renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    setIsSubmitting(true);
    try {
      await onRename(id, renameValue.trim());
      setRenamingId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setIsSubmitting(true);
    try {
      await onDelete(id);
      setDeleteConfirmId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  };

  if (isLoading) {
    return <div className="loading-state">Loading notebooks...</div>;
  }

  return (
    <div>
      {/* Create forms */}
      <div className="notebooks-header">
        <h1>Notebooks</h1>
        <div className="notebooks-actions">
          <form onSubmit={handleCreateNotebook} className="notebooks-actions">
            <input
              type="text"
              className="inline-input"
              placeholder="New notebook title..."
              value={newNotebookTitle}
              onChange={(e) => setNewNotebookTitle(e.target.value)}
              disabled={isSubmitting}
            />
            <button type="submit" className="btn btn-primary" disabled={isSubmitting || !newNotebookTitle.trim()}>
              + Notebook
            </button>
          </form>
          <form onSubmit={handleCreateFolder} className="notebooks-actions">
            <input
              type="text"
              className="inline-input"
              placeholder="New folder name..."
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              disabled={isSubmitting}
            />
            <button type="submit" className="btn btn-secondary" disabled={isSubmitting || !newFolderName.trim()}>
              + Folder
            </button>
          </form>
        </div>
      </div>

      {/* Folders section */}
      {folders.length > 0 && (
        <>
          <h2 className="section-title">Folders</h2>
          <ul className="notebook-list">
            {folders.map((folder) => (
              <li key={folder.id} className="notebook-item is-folder">
                <div className="notebook-info" onClick={() => onNavigate(folder.id)} style={{ cursor: 'pointer' }}>
                  {renamingId === folder.id ? (
                    <input
                      type="text"
                      className="inline-input"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => submitRename(folder.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitRename(folder.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <>
                      <div className="notebook-title">📁 {folder.title}</div>
                      <div className="notebook-meta">Updated {formatDate(folder.updatedAt)}</div>
                    </>
                  )}
                </div>
                <div className="notebook-actions">
                  <button
                    className="btn btn-ghost"
                    title="Rename"
                    onClick={() => startRename(folder.id, folder.title)}
                    disabled={renamingId !== null || isSubmitting}
                  >
                    ✏️
                  </button>
                  <button
                    className="btn btn-ghost"
                    title={folder.isArchived ? 'Unarchive' : 'Archive'}
                    onClick={() => folder.isArchived ? onUnarchive(folder.id) : onArchive(folder.id)}
                    disabled={isSubmitting}
                  >
                    {folder.isArchived ? '📤' : '📥'}
                  </button>
                  <button
                    className="btn btn-ghost"
                    title="Delete"
                    onClick={() => setDeleteConfirmId(folder.id)}
                    disabled={isSubmitting}
                  >
                    🗑️
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Notebooks section */}
      {notebooks.length > 0 && (
        <>
          <h2 className="section-title">Notebooks</h2>
          <ul className="notebook-list">
            {notebooks.map((notebook) => (
              <li key={notebook.id} className={`notebook-item ${notebook.isArchived ? 'is-archived' : ''}`}>
                <div className="notebook-info" onClick={() => onNavigate(notebook.id)} style={{ cursor: 'pointer' }}>
                  {renamingId === notebook.id ? (
                    <input
                      type="text"
                      className="inline-input"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => submitRename(notebook.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitRename(notebook.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <>
                      <div className="notebook-title">{notebook.title}</div>
                      <div className="notebook-meta">Updated {formatDate(notebook.updatedAt)}</div>
                    </>
                  )}
                </div>
                <div className="notebook-actions">
                  <button
                    className="btn btn-ghost"
                    title="Rename"
                    onClick={() => startRename(notebook.id, notebook.title)}
                    disabled={renamingId !== null || isSubmitting}
                  >
                    ✏️
                  </button>
                  <button
                    className="btn btn-ghost"
                    title={notebook.isArchived ? 'Unarchive' : 'Archive'}
                    onClick={() => notebook.isArchived ? onUnarchive(notebook.id) : onArchive(notebook.id)}
                    disabled={isSubmitting}
                  >
                    {notebook.isArchived ? '📤' : '📥'}
                  </button>
                  <button
                    className="btn btn-ghost"
                    title="Delete"
                    onClick={() => setDeleteConfirmId(notebook.id)}
                    disabled={isSubmitting}
                  >
                    🗑️
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Empty state */}
      {folders.length === 0 && notebooks.length === 0 && (
        <div className="empty-state">No notebooks yet. Create one above to get started.</div>
      )}

      {/* Delete confirmation dialog */}
      {deleteConfirmId && (
        <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Delete Notebook</h2>
            <p style={{ marginBottom: '1rem', color: '#6b7280' }}>
              Are you sure you want to delete this notebook? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirmId(null)} disabled={isSubmitting}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirmId)} disabled={isSubmitting}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotebookList;
