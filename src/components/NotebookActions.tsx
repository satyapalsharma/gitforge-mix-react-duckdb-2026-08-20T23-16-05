import { useState, useEffect, useRef } from 'react';
import type { Notebook } from '@/lib/notebooks';

interface NotebookActionsProps {
  notebook: Notebook;
  folders: Notebook[];
  onRename: (id: string, newTitle: string) => Promise<void>;
  onArchive: (id: string) => Promise<void>;
  onUnarchive: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMove: (id: string, parentFolderId: string | null) => Promise<void>;
  onNavigateToFolder: (folderId: string | null) => void;
}

function NotebookActions({
  notebook,
  folders,
  onRename,
  onArchive,
  onUnarchive,
  onDelete,
  onMove,
  onNavigateToFolder,
}: NotebookActionsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(notebook.title);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>(notebook.parentFolderId ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEditTitle(notebook.title);
    setSelectedFolderId(notebook.parentFolderId ?? '');
  }, [notebook.title, notebook.parentFolderId]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleStartRename = () => {
    setIsEditing(true);
  };

  const handleSubmitRename = async () => {
    const trimmed = editTitle.trim();
    if (!trimmed || trimmed === notebook.title) {
      setIsEditing(false);
      setEditTitle(notebook.title);
      return;
    }
    setIsSubmitting(true);
    try {
      await onRename(notebook.id, trimmed);
      setIsEditing(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmitRename();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      setEditTitle(notebook.title);
    }
  };

  const handleArchiveToggle = async () => {
    setIsSubmitting(true);
    try {
      if (notebook.isArchived) {
        await onUnarchive(notebook.id);
      } else {
        await onArchive(notebook.id);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsSubmitting(true);
    try {
      await onDelete(notebook.id);
      setShowDeleteConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMove = async () => {
    const newParentFolderId = selectedFolderId || null;
    setIsSubmitting(true);
    try {
      await onMove(notebook.id, newParentFolderId);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="notebook-detail-header">
        <div className="notebook-detail-title-row">
          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              className="notebook-detail-rename-input"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleSubmitRename}
              onKeyDown={handleKeyDown}
              disabled={isSubmitting}
            />
          ) : (
            <h1 className="notebook-detail-title" onClick={handleStartRename} title="Click to rename">
              {notebook.title}
            </h1>
          )}
          {!isEditing && (
            <button
              className="btn btn-ghost btn-icon"
              onClick={handleStartRename}
              disabled={isSubmitting}
              title="Rename"
            >
              ✏️
            </button>
          )}
        </div>

        <div className="notebook-detail-actions">
          <button
            className="btn btn-secondary"
            onClick={handleArchiveToggle}
            disabled={isSubmitting}
          >
            {notebook.isArchived ? '📤 Unarchive' : '📥 Archive'}
          </button>

          <button
            className="btn btn-danger"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={isSubmitting}
          >
            🗑️ Delete
          </button>

          <div className="folder-selector">
            <label htmlFor="folder-move" className="folder-selector-label">
              Move to:
            </label>
            <select
              id="folder-move"
              className="folder-selector-select"
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
              disabled={isSubmitting}
            >
              <option value="">— Root —</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.title}
                </option>
              ))}
            </select>
            <button
              className="btn btn-secondary"
              onClick={handleMove}
              disabled={isSubmitting || selectedFolderId === (notebook.parentFolderId ?? '')}
            >
              Move
            </button>
          </div>
        </div>
      </div>

      {showDeleteConfirm && (
        <div className="modal-overlay" onClick={() => setShowDeleteConfirm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Delete Notebook</h2>
            <p className="modal-text">
              Are you sure you want to delete <strong>{notebook.title}</strong>? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button className="btn btn-danger" onClick={handleDelete} disabled={isSubmitting}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default NotebookActions;
