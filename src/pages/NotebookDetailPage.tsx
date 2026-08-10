import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useNotebookStore } from "@/stores/notebook.store";
import { useAuthStore } from "@/stores/auth.store";
import { SqlEditor } from "@/components/SqlEditor";
import { QueryResultTable } from "@/components/QueryResultTable";
import type { Cell, QueryResult } from "@/types/query";

const Toast: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div style={styles.toast}>
      {message}
    </div>
  );
};

const NotebookDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    currentNotebook,
    isLoading,
    error,
    fetchNotebook,
    duplicateNotebook,
    clearError,
    addCell,
    updateCell,
    deleteCell,
    executeCell,
  } = useNotebookStore();

  const [isDuplicating, setIsDuplicating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [editingCellId, setEditingCellId] = useState<string | null>(null);
  const [cellContents, setCellContents] = useState<Record<string, string>>({});
  const [executingCellId, setExecutingCellId] = useState<string | null>(null);
  const [queryResults, setQueryResults] = useState<Record<string, QueryResult>>({});
  const [queryErrors, setQueryErrors] = useState<Record<string, string>>({});

  const editorRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    if (id) {
      fetchNotebook(id);
    }
  }, [id, fetchNotebook]);

  useEffect(() => {
    if (error) {
      setToast(error);
      clearError();
    }
  }, [error, clearError]);

  useEffect(() => {
    if (currentNotebook) {
      const contents: Record<string, string> = {};
      for (const cell of currentNotebook.cells) {
        contents[cell.id] = cell.content;
      }
      setCellContents(contents);
    }
  }, [currentNotebook]);

  const handleDuplicate = useCallback(async () => {
    if (!id || !user) return;

    setIsDuplicating(true);
    try {
      const newNotebook = await duplicateNotebook(id, user.id);
      if (newNotebook) {
        setToast("Notebook duplicated successfully!");
        navigate(`/notebooks/${newNotebook.id}`);
      }
    } catch {
      // Error is handled by the store and shown via toast
    } finally {
      setIsDuplicating(false);
    }
  }, [id, user, duplicateNotebook, navigate]);

  const handleAddCell = useCallback(async () => {
    if (!id || !user || !currentNotebook) return;

    const position = currentNotebook.cells.length;
    try {
      const cell = await addCell(id, "sql", "", position, user.id);
      setCellContents((prev) => ({ ...prev, [cell.id]: "" }));
      setEditingCellId(cell.id);
      // Focus the new cell's editor after render
      setTimeout(() => {
        editorRefs.current[cell.id]?.focus();
      }, 50);
    } catch {
      // Error handled by store
    }
  }, [id, user, currentNotebook, addCell]);

  const handleCellChange = useCallback(
    async (cellId: string, content: string) => {
      setCellContents((prev) => ({ ...prev, [cellId]: content }));
      if (!id || !user) return;

      try {
        await updateCell(id, cellId, { content }, user.id);
      } catch {
        // Error handled by store
      }
    },
    [id, user, updateCell]
  );

  const handleExecute = useCallback(
    async (cellId: string, sql: string) => {
      if (!id || !user) return;

      setExecutingCellId(cellId);
      setQueryErrors((prev) => {
        const next = { ...prev };
        delete next[cellId];
        return next;
      });

      try {
        const result = await executeCell(id, cellId, sql, user.id);
        setQueryResults((prev) => ({ ...prev, [cellId]: result.result }));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Query execution failed";
        setQueryErrors((prev) => ({ ...prev, [cellId]: message }));
      } finally {
        setExecutingCellId(null);
      }
    },
    [id, user, executeCell]
  );

  const handleDeleteCell = useCallback(
    async (cellId: string) => {
      if (!id || !user) return;
      if (!confirm("Delete this cell?")) return;

      try {
        await deleteCell(id, cellId, user.id);
        setCellContents((prev) => {
          const next = { ...prev };
          delete next[cellId];
          return next;
        });
        setQueryResults((prev) => {
          const next = { ...prev };
          delete next[cellId];
          return next;
        });
        setQueryErrors((prev) => {
          const next = { ...prev };
          delete next[cellId];
          return next;
        });
      } catch {
        // Error handled by store
      }
    },
    [id, user, deleteCell]
  );

  if (!currentNotebook && !isLoading) {
    return (
      <div style={styles.container}>
        <div style={styles.errorBox}>
          <h2 style={styles.errorTitle}>Notebook not found</h2>
          <p style={styles.errorText}>The notebook you are looking for does not exist.</p>
        </div>
      </div>
    );
  }

  const isOwner = currentNotebook?.ownerId === user?.id;

  return (
    <div style={styles.container}>
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}

      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={styles.title}>{currentNotebook?.title || "Loading..."}</h1>
          {currentNotebook?.description && (
            <p style={styles.description}>{currentNotebook.description}</p>
          )}
        </div>

        <div style={styles.headerActions}>
          {isOwner && (
            <>
              <button
                onClick={handleAddCell}
                disabled={isLoading}
                style={styles.addCellButton}
              >
                + Add SQL Cell
              </button>
              <button
                onClick={handleDuplicate}
                disabled={isDuplicating || isLoading}
                style={{
                  ...styles.duplicateButton,
                  ...(isDuplicating || isLoading ? styles.buttonDisabled : {}),
                }}
              >
                {isDuplicating ? (
                  <span style={styles.spinner} />
                ) : null}
                <span>{isDuplicating ? "Duplicating..." : "Duplicate Notebook"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div style={styles.content}>
        {isLoading && !currentNotebook ? (
          <div style={styles.loadingBox}>
            <p>Loading notebook...</p>
          </div>
        ) : (
          <div style={styles.cellsContainer}>
            {currentNotebook?.cells && currentNotebook.cells.length > 0 ? (
              currentNotebook.cells.map((cell) => (
                <div key={cell.id} style={styles.cell}>
                  <div style={styles.cellHeader}>
                    <div style={styles.cellHeaderLeft}>
                      <span style={styles.cellType}>{cell.type}</span>
                      <span style={styles.cellPosition}>Position: {cell.position}</span>
                    </div>
                    {isOwner && (
                      <button
                        onClick={() => handleDeleteCell(cell.id)}
                        style={styles.deleteButton}
                        title="Delete cell"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  <div style={styles.cellContent}>
                    {cell.type === "sql" ? (
                      <>
                        <SqlEditor
                          value={cellContents[cell.id] ?? cell.content}
                          onChange={(val) => handleCellChange(cell.id, val)}
                          onExecute={(sql) => handleExecute(cell.id, sql)}
                          placeholder="SELECT * FROM ..."
                          disabled={!isOwner}
                        />
                        {executingCellId === cell.id && (
                          <div style={styles.executingIndicator}>Executing...</div>
                        )}
                        {queryErrors[cell.id] && (
                          <div style={styles.errorBoxSmall}>
                            <strong>Error:</strong> {queryErrors[cell.id]}
                          </div>
                        )}
                        {queryResults[cell.id] && (
                          <div style={styles.resultContainer}>
                            <h4 style={styles.resultTitle}>Result</h4>
                            <QueryResultTable result={queryResults[cell.id]} />
                          </div>
                        )}
                      </>
                    ) : (
                      <pre style={styles.cellPre}>{cell.content}</pre>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div style={styles.emptyState}>
                <p>This notebook has no cells yet.</p>
                {isOwner && (
                  <button
                    onClick={handleAddCell}
                    style={styles.addCellButtonEmpty}
                  >
                    + Add SQL Cell
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: "1200px",
    margin: "0 auto",
    padding: "24px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: "24px",
    paddingBottom: "16px",
    borderBottom: "1px solid #e5e7eb",
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: "28px",
    fontWeight: 700,
    color: "#111827",
    margin: "0 0 8px 0",
  },
  description: {
    fontSize: "16px",
    color: "#6b7280",
    margin: 0,
  },
  headerActions: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
  },
  addCellButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#10b981",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    transition: "background-color 0.2s",
  },
  addCellButtonEmpty: {
    marginTop: "16px",
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#10b981",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    transition: "background-color 0.2s",
  },
  duplicateButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#2563eb",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    transition: "background-color 0.2s",
  },
  buttonDisabled: {
    backgroundColor: "#93c5fd",
    cursor: "not-allowed",
  },
  spinner: {
    display: "inline-block",
    width: "16px",
    height: "16px",
    border: "2px solid #ffffff",
    borderTopColor: "transparent",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },
  content: {
    marginTop: "16px",
  },
  cellsContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  cell: {
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    overflow: "hidden",
    backgroundColor: "#ffffff",
  },
  cellHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 16px",
    backgroundColor: "#f9fafb",
    borderBottom: "1px solid #e5e7eb",
  },
  cellHeaderLeft: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  cellType: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#2563eb",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  cellPosition: {
    fontSize: "12px",
    color: "#9ca3af",
  },
  deleteButton: {
    padding: "4px 12px",
    fontSize: "12px",
    fontWeight: 500,
    color: "#dc2626",
    backgroundColor: "transparent",
    border: "1px solid #fecaca",
    borderRadius: "4px",
    cursor: "pointer",
    transition: "background-color 0.2s",
  },
  cellContent: {
    padding: "16px",
  },
  cellPre: {
    margin: 0,
    fontSize: "14px",
    lineHeight: 1.6,
    color: "#374151",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  },
  loadingBox: {
    textAlign: "center",
    padding: "48px",
    color: "#6b7280",
  },
  emptyState: {
    textAlign: "center",
    padding: "48px",
    color: "#9ca3af",
    border: "2px dashed #e5e7eb",
    borderRadius: "8px",
  },
  errorBox: {
    textAlign: "center",
    padding: "48px",
  },
  errorTitle: {
    fontSize: "20px",
    fontWeight: 600,
    color: "#dc2626",
    margin: "0 0 8px 0",
  },
  errorText: {
    fontSize: "14px",
    color: "#6b7280",
    margin: 0,
  },
  errorBoxSmall: {
    marginTop: "12px",
    padding: "12px",
    backgroundColor: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: "6px",
    color: "#dc2626",
    fontSize: "14px",
  },
  executingIndicator: {
    marginTop: "8px",
    fontSize: "14px",
    color: "#2563eb",
    fontStyle: "italic",
  },
  resultContainer: {
    marginTop: "16px",
  },
  resultTitle: {
    fontSize: "14px",
    fontWeight: 600,
    color: "#374151",
    margin: "0 0 8px 0",
  },
  toast: {
    position: "fixed",
    top: "24px",
    right: "24px",
    padding: "12px 20px",
    backgroundColor: "#10b981",
    color: "#ffffff",
    borderRadius: "8px",
    fontSize: "14px",
    fontWeight: 500,
    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
    zIndex: 1000,
    animation: "slideIn 0.3s ease-out",
  },
};

export default NotebookDetailPage;
