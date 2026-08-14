import React, { useRef, useState, useCallback } from 'react';
import { api } from '../api/client';
import { ShareModal } from './ShareModal';

interface NotebookActionsProps {
  notebookId: string;
  ownerId: string;
  currentUserId: string | null;
  onArchiveToggle?: (id: string) => void;
  onDelete?: (id: string) => void;
  onMove?: (id: string) => void;
}

export function NotebookActions({
  notebookId,
  ownerId,
  currentUserId,
  onArchiveToggle,
  onDelete,
  onMove,
}: NotebookActionsProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [editTitle, setEditTitle] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  const handleStartRename = () => {
    setIsEditing(true);
  };

  const handleSubmitRename = async () => {
    const trimmed = editTitle.trim();
    if (!trimmed) return;

    try {
      await api.put(`/notebooks/${notebookId}`, { title: trimmed });
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to rename notebook:', err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmitRename();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!onArchiveToggle) return;
    try {
      await api.post(`/notebooks/${notebookId}/archive`);
      onArchiveToggle(notebookId);
    } catch (err) {
      console.error('Failed to archive notebook:', err);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    if (!confirm('Are you sure you want to delete this notebook?')) return;

    try {
      await api.delete(`/notebooks/${notebookId}`);
      onDelete(notebookId);
    } catch (err) {
      console.error('Failed to delete notebook:', err);
    }
  };

  const handleMove = async () => {
    if (!onMove) return;
    onMove(notebookId);
  };

  return (
    <>
      <div className="notebook-actions">
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={handleSubmitRename}
            onKeyDown={handleKeyDown}
            autoFocus
            className="rename-input"
          />
        ) : (
          <h3 className="notebook-title" onDoubleClick={handleStartRename}>
            {editTitle || 'Notebook'}
          </h3>
        )}

        <div className="action-buttons">
          <button
            className="action-btn share-btn"
            onClick={() => setShowShareModal(true)}
            title="Share"
          >
            Share
          </button>
          <button
            className="action-btn rename-btn"
            onClick={handleStartRename}
            title="Rename"
          >
            Rename
          </button>
          <button
            className="action-btn archive-btn"
            onClick={handleArchiveToggle}
            title="Archive"
          >
            Archive
          </button>
          <button
            className="action-btn delete-btn"
            onClick={handleDelete}
            title="Delete"
          >
            Delete
          </button>
          <button
            className="action-btn move-btn"
            onClick={handleMove}
            title="Move"
          >
            Move
          </button>
        </div>
      </div>

      <ShareModal
        notebookId={notebookId}
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        ownerId={ownerId}
        currentUserId={currentUserId}
      />
    </>
  );
}
