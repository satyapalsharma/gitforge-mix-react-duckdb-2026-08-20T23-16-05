import { useState, useEffect, useMemo } from 'react';
import { useNotebookStore } from '../stores/notebook.store';
import { useAuthStore } from '../stores/auth.store';
import TagFilter from '../components/TagFilter';
import type { Notebook } from '../types/notebook';

function NotebooksPage() {
  const { notebooks, fetchNotebooks, isLoading, error } = useNotebookStore();
  const { user } = useAuthStore();
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchNotebooks(user.id);
    }
  }, [user, fetchNotebooks]);

  // Extract all unique tags across all notebooks
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    notebooks.forEach((notebook: Notebook) => {
      const tags = notebook.tags || [];
      tags.forEach((tag: string) => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [notebooks]);

  // Filter notebooks by selected tag
  const filteredNotebooks = useMemo(() => {
    if (!selectedTag) return notebooks;
    return notebooks.filter((notebook: Notebook) => {
      const tags = notebook.tags || [];
      return tags.includes(selectedTag);
    });
  }, [notebooks, selectedTag]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading notebooks...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-red-500">{error}</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">My Notebooks</h2>
        <TagFilter tags={allTags} selectedTag={selectedTag} onSelectTag={setSelectedTag} />
      </div>

      {selectedTag && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-sm text-gray-600">Filtering by tag:</span>
          <span className="tag-chip">{selectedTag}</span>
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Clear filter
          </button>
        </div>
      )}

      {filteredNotebooks.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
          <div className="text-gray-500">
            {selectedTag
              ? `No notebooks found with tag "${selectedTag}"`
              : 'No notebooks yet. Create your first notebook to get started.'}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredNotebooks.map((notebook: Notebook) => (
            <div
              key={notebook.id}
              className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => {
                window.location.hash = `#/notebooks/${notebook.id}`;
              }}
            >
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{notebook.title}</h3>
              {notebook.description && (
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">{notebook.description}</p>
              )}
              <div className="flex flex-wrap gap-1 mb-3">
                {(notebook.tags || []).map((tag: string) => (
                  <span key={tag} className="tag-chip">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="text-xs text-gray-400">
                Updated: {new Date(notebook.updatedAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default NotebooksPage;
