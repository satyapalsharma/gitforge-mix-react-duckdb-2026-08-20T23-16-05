import React, { useState, useEffect } from 'react';
import { api } from '../api/client';

interface ShareModalProps {
  notebookId: string;
  isOpen: boolean;
  onClose: () => void;
  ownerId: string;
  currentUserId: string | null;
}

export function ShareModal({ notebookId, isOpen, onClose, ownerId, currentUserId }: ShareModalProps) {
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publicLink, setPublicLink] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isOwner = currentUserId === ownerId;

  useEffect(() => {
    if (!isOpen) return;

    const fetchNotebook = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await api.get(`/notebooks/${notebookId}`);
        const notebook = response.data as { isPublic: boolean };
        setIsPublic(notebook.isPublic);
        setPublicLink(`${window.location.origin}/notebooks/${notebookId}`);
      } catch (err) {
        setError('Failed to load notebook settings');
      } finally {
        setLoading(false);
      }
    };

    fetchNotebook();
  }, [isOpen, notebookId]);

  const handleToggle = async () => {
    if (!isOwner) return;

    setSaving(true);
    setError(null);
    try {
      const response = await api.patch(`/notebooks/${notebookId}/access`, {
        isPublic: !isPublic,
      });
      setIsPublic(!isPublic);
    } catch (err) {
      setError('Failed to update sharing settings');
    } finally {
      setSaving(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(publicLink);
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Share Notebook</h2>
          <button className="modal-close" onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <p>Loading...</p>
          ) : (
            <>
              <div className="share-mode-toggle">
                <label className="toggle-label">
                  <span className="toggle-option">
                    <input
                      type="radio"
                      name="shareMode"
                      checked={isPublic}
                      onChange={() => !saving && setIsPublic(true)}
                      disabled={!isOwner || saving}
                    />
                    Public link
                  </span>
                  <span className="toggle-option">
                    <input
                      type="radio"
                      name="shareMode"
                      checked={!isPublic}
                      onChange={() => !saving && setIsPublic(false)}
                      disabled={!isOwner || saving}
                    />
                    Restricted
                  </span>
                </label>
              </div>

              {isOwner && (
                <div className="share-actions">
                  <button
                    className="btn-primary"
                    onClick={handleToggle}
                    disabled={saving}
                  >
                    {saving ? 'Saving...' : isPublic ? 'Switch to Restricted' : 'Switch to Public'}
                  </button>
                </div>
              )}

              {isPublic ? (
                <div className="public-link-section">
                  <label>Public Link</label>
                  <div className="link-input-group">
                    <input
                      type="text"
                      readOnly
                      value={publicLink}
                      className="link-input"
                    />
                    <button className="btn-secondary" onClick={copyToClipboard}>
                      Copy
                    </button>
                  </div>
                  <p className="help-text">
                    Anyone with this link can view the notebook.
                  </p>
                </div>
              ) : (
                <div className="restricted-section">
                  <p className="help-text">
                    Only explicitly invited users can view this notebook.
                    The public link is disabled.
                  </p>
                </div>
              )}

              {error && <p className="error-text">{error}</p>}

              {!isOwner && (
                <p className="info-text">
                  {isPublic
                    ? 'This notebook is publicly accessible.'
                    : 'This notebook is restricted to invited users only.'}
                </p>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
