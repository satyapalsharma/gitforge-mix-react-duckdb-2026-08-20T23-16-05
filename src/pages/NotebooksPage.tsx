import { useState, useMemo } from "react";
import { useNotebookStore } from "@/stores/notebook.store";
import { useAuthStore } from "@/stores/auth.store";
import type { Notebook } from "@/types/notebook";

export function NotebooksPage() {
  const notebooks = useNotebookStore((state) => state.notebooks);
  const isLoading = useNotebookStore((state) => state.isLoading);
  const fetchNotebooks = useNotebookStore((state) => state.fetchNotebooks);
  const user = useAuthStore((state) => state.user);

  const [searchQuery, setSearchQuery] = useState("");

  // Fetch notebooks when the user is available
  if (user && notebooks.length === 0 && !isLoading) {
    fetchNotebooks(user.id);
  }

  const filteredNotebooks = useMemo(() => {
    if (!searchQuery.trim()) return notebooks;

    const query = searchQuery.trim().toLowerCase();

    return notebooks.filter((notebook: Notebook) => {
      const matchesTitle = notebook.title.toLowerCase().includes(query);

      const matchesTag = notebook.tags?.some((tag) =>
        tag.toLowerCase().includes(query)
      );

      return matchesTitle || matchesTag;
    });
  }, [notebooks, searchQuery]);

  return (
    <div className="notebooks-page">
      <div className="notebooks-header">
        <h1>My Notebooks</h1>
        <div className="search-bar">
          <input
            type="text"
            placeholder="Search notebooks by title or tag..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>
      </div>

      {isLoading && <p className="loading-message">Loading notebooks...</p>}

      {!isLoading && filteredNotebooks.length === 0 && (
        <p className="empty-message">
          {searchQuery.trim()
            ? "No notebooks match your search."
            : "No notebooks yet. Create your first notebook to get started."}
        </p>
      )}

      <div className="notebooks-list">
        {filteredNotebooks.map((notebook) => (
          <div key={notebook.id} className="notebook-card">
            <h2 className="notebook-title">{notebook.title}</h2>
            {notebook.description && (
              <p className="notebook-description">{notebook.description}</p>
            )}
            <div className="notebook-meta">
              <span className="notebook-visibility">{notebook.visibility}</span>
              <span className="notebook-date">
                {new Date(notebook.updatedAt).toLocaleDateString()}
              </span>
            </div>
            {notebook.tags && notebook.tags.length > 0 && (
              <div className="notebook-tags">
                {notebook.tags.map((tag) => (
                  <span key={tag} className="notebook-tag">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <style>{`
        .notebooks-page {
          max-width: 900px;
          margin: 0 auto;
          padding: 24px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }

        .notebooks-header {
          margin-bottom: 24px;
        }

        .notebooks-header h1 {
          font-size: 28px;
          font-weight: 700;
          color: #1a1a2e;
          margin: 0 0 16px 0;
        }

        .search-bar {
          width: 100%;
        }

        .search-input {
          width: 100%;
          padding: 12px 16px;
          font-size: 15px;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .search-input:focus {
          border-color: #4f46e5;
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
        }

        .search-input::placeholder {
          color: #9ca3af;
        }

        .loading-message,
        .empty-message {
          text-align: center;
          color: #6b7280;
          font-size: 15px;
          padding: 40px 0;
        }

        .notebooks-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .notebook-card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          padding: 18px 20px;
          transition: box-shadow 0.2s ease, border-color 0.2s ease;
          cursor: pointer;
        }

        .notebook-card:hover {
          border-color: #c7d2fe;
          box-shadow: 0 4px 12px rgba(79, 70, 229, 0.08);
        }

        .notebook-title {
          font-size: 17px;
          font-weight: 600;
          color: #111827;
          margin: 0 0 6px 0;
        }

        .notebook-description {
          font-size: 14px;
          color: #4b5563;
          margin: 0 0 12px 0;
          line-height: 1.4;
        }

        .notebook-meta {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 13px;
          color: #6b7280;
        }

        .notebook-visibility {
          text-transform: capitalize;
          background: #f3f4f6;
          padding: 2px 8px;
          border-radius: 4px;
          font-weight: 500;
        }

        .notebook-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 10px;
        }

        .notebook-tag {
          background: #eef2ff;
          color: #4f46e5;
          font-size: 12px;
          font-weight: 500;
          padding: 3px 10px;
          border-radius: 9999px;
        }
      `}</style>
    </div>
  );
}
