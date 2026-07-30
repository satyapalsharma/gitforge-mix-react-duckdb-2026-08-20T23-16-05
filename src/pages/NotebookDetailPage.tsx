import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useNotebookStore } from '../stores/notebook.store';
import { api } from '../api/client';

function NotebookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentNotebook, fetchNotebook, isLoading, error } = useNotebookStore();
  const [tagInput, setTagInput] = useState('');
  const [isAddingTags, setIsAddingTags] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetchNotebook(id);
    }
  }, [id, fetchNotebook]);

  const tags = useMemo(() => {
    if (!currentNotebook) return [];
    return currentNotebook.tags || [];
  }, [currentNotebook]);

  const handleAddTags = async () => {
    if (!id || !tagInput.trim()) return;

    const newTags = tagInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0);

    if (newTags.length === 0) return;

    setIsAddingTags(true);
    setAddError(null);

    try {
      // Call POST /api/notebooks/:id/tags for each tag
      await Promise.all(
        newTags.map((tag) => api.post(`/notebooks/${id}/tags`, { tag }))
      );
      setTagInput('');
      // Refresh the notebook to get updated tags
      await fetchNotebook(id);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add tags');
    } finally {
      setIsAddingTags(false);
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (!id) return;

    try {
      await api.delete(`/notebooks/${id}/tags/${encodeURIComponent(tagToRemove)}`);
      await fetchNotebook(id);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to remove tag');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTags();
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading notebook...</div>
      </div>
    );
  }

  if (error || !currentNotebook) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-red-500">{error || 'Notebook not found'}</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-sm text-blue-600 hover:text-blue-800 mb-4 inline-flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to notebooks
        </button>
        <h1 className="text-3xl font-bold text-gray-900">{currentNotebook.title}</h1>
        {currentNotebook.description && (
          <p className="mt-2 text-gray-600">{currentNotebook.description}</p>
        )}
        <div className="mt-2 text-sm text-gray-500">
          Created: {new Date(currentNotebook.createdAt).toLocaleDateString()}
        </div>
      </div>

      {/* Tag Editing Section */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Tags</h2>

        {/* Current Tags */}
        <div className="flex flex-wrap gap-2 mb-4">
          {tags.length === 0 ? (
            <span className="text-sm text-gray-500">No tags yet</span>
          ) : (
            tags.map((tag) => (
              <span key={tag} className="tag-chip">
                {tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="tag-chip-remove"
                  title={`Remove ${tag}`}
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>

        {/* Add Tags Input */}
        <div className="flex gap-2">
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add tags (comma-separated)"
            className="tag-input flex-1"
            disabled={isAddingTags}
          />
          <button
            type="button"
            onClick={handleAddTags}
            disabled={isAddingTags || !tagInput.trim()}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isAddingTags ? 'Adding...' : 'Add Tags'}
          </button>
        </div>

        {addError && (
          <div className="mt-3 text-sm text-red-600">{addError}</div>
        )}
      </div>

      {/* Notebook Content Placeholder */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Notebook Content</h2>
        <div className="text-gray-500 text-sm">
          Notebook cells and content would be displayed here.
        </div>
      </div>
    </div>
  );
}

export default NotebookDetailPage;
