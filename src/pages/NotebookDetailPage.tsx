import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useNotebookStore } from "@/stores/notebook.store";
import { useAuthStore } from "@/stores/auth.store";
import SqlEditor from "@/components/SqlEditor";
import QueryResultTable from "@/components/QueryResultTable";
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

interface CellWithResult extends Cell {
  result?: QueryResult;
  isExecuting?: boolean;
  error?: string;
}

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
  const [cellsWithResults, setCellsWithResults] = useState<Map<string, CellWithResult>>(new Map());
  const [editingCellId, setEditingCellId] = useState<string | null>(null);
  const [newCellType, setNewCellType] = useState<Cell["type"]>("sql");
  const resultsEndRef = useRef<HTMLDivElement>(null);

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

  const handleAddCell = useCallback(async () => {
    if (!id || !user) return;

    const position = currentNotebook?.cells?.length ?? 0;
    try {
      const cell = await addCell(id, newCellType, "", position, user.id);
      setEditingCellId(cell.id);
    } catch {
      // Error handled by store
    }
  }, [id, user, currentNotebook?.cells?.length, newCellType, addCell]);

  const handleUpdateCellContent = useCallback(
    async (cellId: string, content: string) => {
      if (!id || !user) return;

      setCellsWithResults((prev) => {
        const next = new Map(prev);
        const existing = next.get(cellId);
        if (existing) {
          next.set(cellId, { ...existing, content });
        }
        return next;
      });

      try {
        await updateCell(id, cellId, { content }, user.id);
      } catch {
        // Error handled by store
      }
    },
    [id, user, updateCell]
  );

  const handleDeleteCell = useCallback(
    async (cellId: string) => {
      if (!id || !user) return;

      try {
        await deleteCell(id, cellId, user.id);
        setCellsWithResults((prev) => {
          const next = new Map(prev);
          next.delete(cellId);
          return next;
        });
        if (editingCellId === cellId) {
          setEditingCellId(null);
        }
      } catch {
        // Error handled by store
      }
    },
    [id, user, deleteCell, editingCellId]
  );

  const handleExecuteCell = useCallback(
    async (cellId: string, sql: string) => {
      if (!id || !user) return;

      setCellsWithResults((prev) => {
        const next = new Map(prev);
        next.set(cellId, {
          ...(next.get(cellId) ?? { id: cellId, type: "sql", content: sql, position: 0 }),
          isExecuting: true,
          error: undefined,
        });
        return next;
      });

      try {
        const { result } = await executeCell(id, cellId, sql, user.id);
        setCellsWithResults((prev) => {
          const next = new Map(prev);
          next.set(cellId, {
            ...(next.get(cellId) ?? { id: cellId, type: "sql", content: sql, position: 0 }),
            result,
            isExecuting: false,
            error: undefined,
          });
          return next;
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Execution failed";
        setCellsWithResults((prev) => {
          const next = new Map(prev);
          next.set(cellId, {
            ...(next.get(cellId) ?? { id: cellId, type: "sql", content: sql, position: 0 }),
            isExecuting: false,
            error: message,
          });
          return next;
        });
      }
    },
    [id, user, executeCell]
  );

  const handleStartEdit = useCallback((cellId: string) => {
    setEditingCellId(cellId);
  }, []);

  const handleStopEdit = useCallback(() => {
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
            {currentNotebook?.cells && currentNotebook?.cells.length > 0 ? (
              currentNotebook.cells.map((cell, index) => {
                const cellResult = cellsWithResults.get(cell.id);
                const isEditing = editingCellId === cell.id;

                return (
                  <div key={cell.id} style={styles.cell}>
                    <div style={styles.cellHeader}>
                      <div style={styles.cellHeaderLeft}>
                        <span style={styles.cellType}>{cell.type}</span>
                        <span style={styles.cellPosition}>Position: {cell.position}</span>
                      </div>
                      {isOwner && (
                        <div style={styles.cellActions}>
                          {!isEditing && (
                            <>
                              <button
                                onClick={() => handleStartEdit(cell.id)}
                                style={styles.iconButton}
                                title="Edit cell"
                              >
                                ✏️
                              </button>
                              <button
                                onClick={() => handleDeleteCell(cell.id)}
                                style={styles.iconButton}
                                title="Delete cell"
                              >
                                🗑️
                              </button>
                            </>
                          )}
                          {isEditing && (
                            <button
                              onClick={handleStopEdit}
                              style={styles.iconButton}
                              title="Stop editing"
                            >
                              ✅
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={styles.cellContent}>
                      {cell.type === "sql" ? (
                        <div style={styles.sqlEditorContainer}>
                          {isEditing ? (
                            <div style={styles.editorWrapper}>
                              <SqlEditor
                                value={cell.content}
                                onChange={(newValue) =>
                                  handleUpdateCellContent(cell.id, newValue)
                                }
                                onExecute={() => handleExecuteCell(cell.id, cell.content)}
                                placeholder="Enter SQL query..."
                              />
                              <div style={styles.editorFooter}>
                                <span style={styles.editorHint}>
                                  Press Ctrl+Enter (Cmd+Enter) to execute
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div
                              style={styles.sqlDisplay}
                              onClick={() => isOwner && handleStartEdit(cell.id)}
                            >
                              {cell.content ? (
                                <SqlEditor
                                  value={cell.content}
                                  onChange={() => {}}
                                  readOnly
                                />
                              ) : (
                                <div style={styles.emptyCell}>
                                  Click to add SQL query...
                                </div>
                              )}
                            </div>
                          )}

                          {isEditing && (
                            <div style={styles.executeRow}>
                              <button
                                onClick={() => handleExecuteCell(cell.id, cell.content)}
                                disabled={cellResult?.isExecuting}
                                style={{
                                  ...styles.executeButton,
                                  ...(cellResult?.isExecuting ? styles.buttonDisabled : {}),
                                }}
                              >
                                {cellResult?.isExecuting ? "Executing..." : "▶ Execute"}
                              </button>
                            </div>
                          )}

                          {!isEditing && isOwner && (
                            <div style={styles.executeRow}>
                              <button
                                onClick={() => handleExecuteCell(cell.id, cell.content)}
                                disabled={cellResult?.isExecuting}
                                style={{
                                  ...styles.executeButton,
                                  ...(cellResult?.isExecuting ? styles.buttonDisabled : {}),
                                }}
                              >
                                {cellResult?.isExecuting ? "Executing..." : "▶ Execute"}
                              </button>
                            </div>
                          )}

                          {cellResult?.result && (
                            <div style={styles.resultContainer}>
                              <QueryResultTable result={cellResult.result} />
                            </div>
                          )}

                          {cellResult?.error && (
                            <div style={styles.errorContainer}>
                              <strong>Error:</strong> {cellResult.error}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={styles.cellPre}>{cell.content || "(empty)"}</div>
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

            {isOwner && (
              <div style={styles.addCellContainer}>
                <select
                  value={newCellType}
                  onChange={(e) => setNewCellType(e.target.value as Cell["type"])}
                  style={styles.cellTypeSelect}
                >
                  <option value="sql">SQL</option>
                  <option value="markdown">Markdown</option>
                  <option value="text">Text</option>
                </select>
                <button onClick={handleAddCell} style={styles.addCellButton}>
                  + Add Cell
                </button>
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
  cellActions: {
    display: "flex",
    gap: "8px",
  },
  iconButton: {
    background: "none",
    border: "none",
    cursor: "pointer",
    fontSize: "16px",
    padding: "4px 8px",
    borderRadius: "4px",
    transition: "background-color 0.15s ease",
  },
  cellContent: {
    padding: "16px",
  },
  sqlEditorContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  editorWrapper: {
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    overflow: "hidden",
    height: "200px",
  },
  sqlDisplay: {
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    overflow: "hidden",
    cursor: "pointer",
  },
  emptyCell: {
    padding: "40px 16px",
    textAlign: "center",
    color: "#9ca3af",
    fontSize: "14px",
  },
  editorFooter: {
    display: "flex",
    justifyContent: "flex-end",
    padding: "0 4px",
  },
  editorHint: {
    fontSize: "12px",
    color: "#9ca3af",
  },
  executeRow: {
    display: "flex",
    justifyContent: "flex-start",
  },
  executeButton: {
    padding: "8px 16px",
    fontSize: "13px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#2563eb",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    transition: "background 0.15s ease",
  },
  resultContainer: {
    marginTop: "12px",
  },
  errorContainer: {
    marginTop: "12px",
    padding: "12px 16px",
    backgroundColor: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: "6px",
    color: "#dc2626",
    fontSize: "14px",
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
  addCellContainer: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
    marginTop: "8px",
  },
  cellTypeSelect: {
    padding: "8px 12px",
    fontSize: "14px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    backgroundColor: "#ffffff",
    cursor: "pointer",
  },
  addCellButton: {
    padding: "8px 16px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#2563eb",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    transition: "background 0.15s ease",
  },
};

export default NotebookDetailPage;
