import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useNotebookStore } from "@/stores/notebook.store";
import { useAuthStore } from "@/stores/auth.store";
import SqlEditor from "@/components/SqlEditor";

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

type CellErrorMap = Record<string, string>;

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
    executeCell,
  } = useNotebookStore();

  const [isDuplicating, setIsDuplicating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [cellErrors, setCellErrors] = useState<CellErrorMap>({});
  const [editingCellId, setEditingCellId] = useState<string | null>(null);
  const [cellSql, setCellSql] = useState<Record<string, string>>({});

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

  const handleExecuteCell = useCallback(
    async (cellId: string) => {
      if (!id || !user) return;
      const sql = cellSql[cellId] ?? currentNotebook?.cells.find((c) => c.id === cellId)?.content ?? "";
      try {
        await executeCell(id, cellId, sql, user.id);
        setCellErrors((prev) => {
          const next = { ...prev };
          delete next[cellId];
          return next;
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to execute query";
        setCellErrors((prev) => ({ ...prev, [cellId]: message }));
      }
    },
    [id, user, executeCell, cellSql, currentNotebook]
  );

  const handleCellChange = useCallback((cellId: string, content: string) => {
    setCellSql((prev) => ({ ...prev, [cellId]: content }));
    setCellErrors((prev) => {
      if (prev[cellId]) {
        const next = { ...prev };
        delete next[cellId];
        return next;
      }
      return prev;
    });
  }, []);

  const handleCellEditStart = useCallback((cellId: string, content: string) => {
    setEditingCellId(cellId);
    setCellSql((prev) => {
      if (!(cellId in prev)) {
        return { ...prev, [cellId]: content };
      }
      return prev;
    });
  }, []);

  const handleCellEditStop = useCallback(() => {
    setEditingCellId(null);
  }, []);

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
              currentNotebook.cells.map((cell) => {
                const isSqlCell = cell.type === "sql";
                const isEditing = editingCellId === cell.id;
                const currentSql = cellSql[cell.id] ?? cell.content;
                const cellError = cellErrors[cell.id];

                return (
                  <div key={cell.id} style={styles.cell}>
                    <div style={styles.cellHeader}>
                      <span style={styles.cellType}>{cell.type}</span>
                      <span style={styles.cellPosition}>Position: {cell.position}</span>
                    </div>
                    <div style={styles.cellContent}>
                      {isSqlCell && isOwner ? (
                        <SqlEditor
                          sql={currentSql}
                          onChange={(val) => handleCellChange(cell.id, val)}
                          onExecute={() => handleExecuteCell(cell.id)}
                          error={cellError ?? null}
                          placeholder="Enter SQL query..."
                        />
                      ) : (
                        <pre style={styles.cellPre}>{cell.content}</pre>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={styles.emptyState}>
                <p>This notebook has no cells yet.</p>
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
  cellContent: {
    padding: "0",
  },
  cellPre: {
    margin: 0,
    padding: "16px",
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
