import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useNotebookStore } from "@/stores/notebook.store";
import { useAuthStore } from "@/stores/auth.store";
import type { NotebookSection, Cell } from "@/types/notebook";
import { api } from "@/api/client";
import CommentPanel from "@/components/CommentPanel";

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

const CommentIcon: React.FC<{
  queryId: string;
  onClick: () => void;
  commentCount?: number;
}> = ({ queryId, onClick, commentCount }) => {
  return (
    <button
      onClick={onClick}
      style={styles.commentIconButton}
      title="View comments"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 2H2C1.45 2 1 2.45 1 3v8c0 1.1.9 2 2 2h1l-1 3h10l-1-3h1c1.1 0 2-.9 2-2V3c0-.55-.45-1-1-1z" stroke="currentColor" strokeWidth="1.2" fill="none"/>
        <circle cx="5.5" cy="7.5" r="1.2" fill="currentColor"/>
        <circle cx="8" cy="7.5" r="1.2" fill="currentColor"/>
        <circle cx="10.5" cy="7.5" r="1.2" fill="currentColor"/>
      </svg>
      {commentCount !== undefined && commentCount > 0 && (
        <span style={styles.commentBadge}>{commentCount}</span>
      )}
    </button>
  );
};

const SectionBlock: React.FC<{
  section: NotebookSection;
  cells: Cell[];
  isOwner: boolean;
  allSections: NotebookSection[];
  onToggleCollapse: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onMoveCell: (cellId: string, sectionId: string | undefined) => void;
  onAddCell: () => void;
  onCellContentChange: (cellId: string, content: string) => void;
  onExecuteCell: (cellId: string, sql: string) => void;
  onOpenComments: (cellId: string) => void;
  commentCounts: Record<string, number>;
}> = ({ section, cells, isOwner, allSections, onToggleCollapse, onRename, onDelete, onMoveCell, onAddCell, onCellContentChange, onExecuteCell, onOpenComments, commentCounts }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(section.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSubmitRename = () => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== section.name) {
      onRename(trimmed);
    } else {
      setEditName(section.name);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSubmitRename();
    } else if (e.key === "Escape") {
      setEditName(section.name);
      setIsEditing(false);
    }
  };

  return (
    <div style={styles.sectionBlock}>
      <div style={styles.sectionHeader}>
        <div style={styles.sectionHeaderLeft}>
          <button
            onClick={onToggleCollapse}
            style={styles.collapseButton}
            aria-label={section.isCollapsed ? "Expand section" : "Collapse section"}
          >
            <span style={{ ...styles.collapseIcon, transform: section.isCollapsed ? "rotate(-90deg)" : "rotate(0deg)" }}>▼</span>
          </button>
          {isEditing ? (
            <input
              ref={inputRef}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleSubmitRename}
              onKeyDown={handleKeyDown}
              style={styles.sectionNameInput}
            />
          ) : (
            <h3 style={styles.sectionTitle}>{section.name}</h3>
          )}
          <span style={styles.sectionCellCount}>{cells.length} query{cells.length !== 1 ? "ies" : "y"}</span>
        </div>
        {isOwner && (
          <div style={styles.sectionActions}>
            {!isEditing && (
              <button onClick={() => setIsEditing(true)} style={styles.sectionActionButton} title="Rename section">
                ✎
              </button>
            )}
            <button onClick={onAddCell} style={styles.sectionActionButton} title="Add query to section">
              + Query
            </button>
            <button onClick={onDelete} style={styles.sectionActionButtonDanger} title="Delete section">
              ✕
            </button>
          </div>
        )}
      </div>
      {!section.isCollapsed && (
        <div style={styles.sectionBody}>
          {cells.length > 0 ? (
            cells.map((cell) => (
              <div key={cell.id} style={styles.cell}>
                <div style={styles.cellHeader}>
                  <div style={styles.cellHeaderLeft}>
                    <span style={styles.cellType}>{cell.type}</span>
                    <CommentIcon
                      queryId={cell.id}
                      onClick={() => onOpenComments(cell.id)}
                      commentCount={commentCounts[cell.id]}
                    />
                  </div>
                  <div style={styles.cellActions}>
                    <select
                      value={cell.sectionId ?? ""}
                      onChange={(e) => onMoveCell(cell.id, e.target.value || undefined)}
                      style={styles.sectionSelect}
                      title="Move to section"
                    >
                      <option value="">Ungrouped</option>
                      {allSections
                        .filter((s) => s.id !== section.id)
                        .map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                    </select>
                    <span style={styles.cellPosition}>Position: {cell.position}</span>
                  </div>
                </div>
                <div style={styles.cellContent}>
                  <textarea
                    value={cell.content}
                    onChange={(e) => onCellContentChange(cell.id, e.target.value)}
                    style={styles.cellTextarea}
                    rows={3}
                  />
                  <button
                    onClick={() => onExecuteCell(cell.id, cell.content)}
                    style={styles.executeButton}
                  >
                    Run Query
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div style={styles.emptySection}>
              <p>No queries in this section yet.</p>
              {isOwner && (
                <button onClick={onAddCell} style={styles.addCellButton}>Add Query</button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const UngroupedBlock: React.FC<{
  cells: Cell[];
  isOwner: boolean;
  allSections: NotebookSection[];
  onMoveCell: (cellId: string, sectionId: string | undefined) => void;
  onCellContentChange: (cellId: string, content: string) => void;
  onExecuteCell: (cellId: string, sql: string) => void;
  onOpenComments: (cellId: string) => void;
  commentCounts: Record<string, number>;
}> = ({ cells, isOwner, allSections, onMoveCell, onCellContentChange, onExecuteCell, onOpenComments, commentCounts }) => {
  if (cells.length === 0) return null;

  return (
    <div style={styles.sectionBlock}>
      <div style={styles.sectionHeader}>
        <div style={styles.sectionHeaderLeft}>
          <h3 style={styles.sectionTitle}>Ungrouped</h3>
          <span style={styles.sectionCellCount}>{cells.length} query{cells.length !== 1 ? "ies" : "y"}</span>
        </div>
      </div>
      <div style={styles.sectionBody}>
        {cells.map((cell) => (
          <div key={cell.id} style={styles.cell}>
            <div style={styles.cellHeader}>
              <div style={styles.cellHeaderLeft}>
                <span style={styles.cellType}>{cell.type}</span>
                <CommentIcon
                  queryId={cell.id}
                  onClick={() => onOpenComments(cell.id)}
                  commentCount={commentCounts[cell.id]}
                />
              </div>
              <div style={styles.cellActions}>
                <select
                  value={cell.sectionId ?? ""}
                  onChange={(e) => onMoveCell(cell.id, e.target.value || undefined)}
                  style={styles.sectionSelect}
                  title="Move to section"
                >
                  <option value="">Ungrouped</option>
                  {allSections.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <span style={styles.cellPosition}>Position: {cell.position}</span>
              </div>
            </div>
            <div style={styles.cellContent}>
              <textarea
                value={cell.content}
                onChange={(e) => onCellContentChange(cell.id, e.target.value)}
                style={styles.cellTextarea}
                rows={3}
              />
              <button
                onClick={() => onExecuteCell(cell.id, cell.content)}
                style={styles.executeButton}
              >
                Run Query
              </button>
            </div>
          </div>
        ))}
      </div>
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
    createSection,
    updateSection,
    deleteSection,
    toggleSectionCollapse,
    moveCellToSection,
    addCell,
    updateCell,
    executeCell,
  } = useNotebookStore();

  const [isDuplicating, setIsDuplicating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [newSectionName, setNewSectionName] = useState("");
  const [showAddSection, setShowAddSection] = useState(false);
  const [commentPanelOpen, setCommentPanelOpen] = useState(false);
  const [selectedQueryId, setSelectedQueryId] = useState<string | null>(null);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});

  // Fetch comment counts for all queries in the notebook
  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const fetchCommentCounts = async () => {
      try {
        const data = await api.get<{ comments: any[] }>(`/notebooks/${id}/comments`);
        const counts: Record<string, number> = {};
        for (const comment of data.comments || []) {
          if (comment.queryId) {
            counts[comment.queryId] = (counts[comment.queryId] || 0) + 1;
          }
        }
        if (!cancelled) {
          setCommentCounts(counts);
        }
      } catch {
        // Silently fail - counts are optional
      }
    };

    fetchCommentCounts();

    return () => {
      cancelled = true;
    };
  }, [id]);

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

  const handleCreateSection = useCallback(async () => {
    if (!id || !user || !newSectionName.trim()) return;
    try {
      await createSection(id, newSectionName.trim(), user.id);
      setNewSectionName("");
      setShowAddSection(false);
      setToast("Section created!");
    } catch {
      // handled by store
    }
  }, [id, user, newSectionName, createSection]);

  const handleRenameSection = useCallback(async (sectionId: string, name: string) => {
    if (!id || !user) return;
    try {
      await updateSection(id, sectionId, { name }, user.id);
      setToast("Section renamed!");
    } catch {
      // handled by store
    }
  }, [id, user, updateSection]);

  const handleDeleteSection = useCallback(async (sectionId: string) => {
    if (!id || !user) return;
    if (!window.confirm("Delete this section? Queries in it will become ungrouped.")) return;
    try {
      await deleteSection(id, sectionId, user.id);
      setToast("Section deleted!");
    } catch {
      // handled by store
    }
  }, [id, user, deleteSection]);

  const handleToggleCollapse = useCallback(async (sectionId: string) => {
    if (!id || !user) return;
    try {
      await toggleSectionCollapse(id, sectionId, user.id);
    } catch {
      // handled by store
    }
  }, [id, user, toggleSectionCollapse]);

  const handleMoveCell = useCallback(async (cellId: string, sectionId: string | undefined) => {
    if (!id || !user) return;
    try {
      await moveCellToSection(id, cellId, sectionId, user.id);
    } catch {
      // handled by store
    }
  }, [id, user, moveCellToSection]);

  const handleCellContentChange = useCallback(async (cellId: string, content: string) => {
    if (!id || !user) return;
    try {
      await updateCell(id, cellId, { content }, user.id);
    } catch {
      // handled by store
    }
  }, [id, user, updateCell]);

  const handleExecuteCell = useCallback(async (cellId: string, sql: string) => {
    if (!id || !user) return;
    try {
      await executeCell(id, cellId, sql, user.id);
      setToast("Query executed!");
    } catch {
      // handled by store
    }
  }, [id, user, executeCell]);

  const handleAddCellToSection = useCallback(async (sectionId?: string) => {
    if (!id || !user) return;
    try {
      const cells = currentNotebook?.cells ?? [];
      const position = cells.length;
      await addCell(id, "sql", "", position, user.id, sectionId);
    } catch {
      // handled by store
    }
  }, [id, user, currentNotebook?.cells, addCell]);

  const handleAddUngroupedCell = useCallback(async () => {
    await handleAddCellToSection(undefined);
  }, [handleAddCellToSection]);

  const handleOpenComments = useCallback((cellId: string) => {
    setSelectedQueryId(cellId);
    setCommentPanelOpen(true);
  }, []);

  const handleCloseComments = useCallback(() => {
    setCommentPanelOpen(false);
    setSelectedQueryId(null);
  }, []);

  const getCellsForSection = useCallback((sectionId: string | undefined): Cell[] => {
    if (!currentNotebook) return [];
    return currentNotebook.cells.filter((c) => c.sectionId === sectionId);
  }, [currentNotebook]);

  const ungroupedCells = getCellsForSection(undefined);
  const sections = currentNotebook?.sections ?? [];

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
          <button
            onClick={() => {
              setSelectedQueryId(null);
              setCommentPanelOpen(true);
            }}
            style={styles.commentToggleButton}
            title="View all comments"
          >
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M14 2H2C1.45 2 1 2.45 1 3v8c0 1.1.9 2 2 2h1l-1 3h10l-1-3h1c1.1 0 2-.9 2-2V3c0-.55-.45-1-1-1z" stroke="currentColor" strokeWidth="1.2" fill="none"/>
              <circle cx="5.5" cy="7.5" r="1.2" fill="currentColor"/>
              <circle cx="8" cy="7.5" r="1.2" fill="currentColor"/>
              <circle cx="10.5" cy="7.5" r="1.2" fill="currentColor"/>
            </svg>
            <span>Comments</span>
          </button>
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
          <div style={styles.sectionsContainer}>
            {isOwner && (
              <div style={styles.addSectionBar}>
                {showAddSection ? (
                  <div style={styles.addSectionForm}>
                    <input
                      value={newSectionName}
                      onChange={(e) => setNewSectionName(e.target.value)}
                      placeholder="Section name"
                      style={styles.addSectionInput}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleCreateSection();
                        if (e.key === "Escape") { setShowAddSection(false); setNewSectionName(""); }
                      }}
                      autoFocus
                    />
                    <button onClick={handleCreateSection} style={styles.addSectionSubmit}>Add</button>
                    <button onClick={() => { setShowAddSection(false); setNewSectionName(""); }} style={styles.addSectionCancel}>Cancel</button>
                  </div>
                ) : (
                  <button onClick={() => setShowAddSection(true)} style={styles.addSectionButton}>
                    + Add Section
                  </button>
                )}
              </div>
            )}

            {sections.map((section) => (
              <SectionBlock
                key={section.id}
                section={section}
                cells={getCellsForSection(section.id)}
                isOwner={isOwner}
                allSections={sections}
                onToggleCollapse={() => handleToggleCollapse(section.id)}
                onRename={(name) => handleRenameSection(section.id, name)}
                onDelete={() => handleDeleteSection(section.id)}
                onMoveCell={handleMoveCell}
                onAddCell={() => handleAddCellToSection(section.id)}
                onCellContentChange={handleCellContentChange}
                onExecuteCell={handleExecuteCell}
                onOpenComments={handleOpenComments}
                commentCounts={commentCounts}
              />
            ))}

            <UngroupedBlock
              cells={ungroupedCells}
              isOwner={isOwner}
              allSections={sections}
              onMoveCell={handleMoveCell}
              onCellContentChange={handleCellContentChange}
              onExecuteCell={handleExecuteCell}
              onOpenComments={handleOpenComments}
              commentCounts={commentCounts}
            />

            {isOwner && sections.length === 0 && ungroupedCells.length === 0 && (
              <div style={styles.emptyState}>
                <p>This notebook has no cells yet.</p>
                <button onClick={handleAddUngroupedCell} style={styles.addCellButton}>Add First Query</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Comment Panel */}
      <CommentPanel
        notebookId={id || ""}
        queryId={selectedQueryId}
        isOpen={commentPanelOpen}
        onClose={handleCloseComments}
        currentUserId={user?.id || ""}
      />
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
  commentToggleButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#374151",
    backgroundColor: "#ffffff",
    border: "1px solid #d1d5db",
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
  sectionsContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  addSectionBar: {
    marginBottom: "8px",
  },
  addSectionButton: {
    padding: "10px 16px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#2563eb",
    backgroundColor: "#eff6ff",
    border: "1px dashed #2563eb",
    borderRadius: "8px",
    cursor: "pointer",
    width: "100%",
    textAlign: "center",
  },
  addSectionForm: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
  },
  addSectionInput: {
    flex: 1,
    padding: "10px 14px",
    fontSize: "14px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    outline: "none",
  },
  addSectionSubmit: {
    padding: "10px 16px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#2563eb",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  addSectionCancel: {
    padding: "10px 16px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#374151",
    backgroundColor: "#f3f4f6",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  sectionBlock: {
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    overflow: "hidden",
    backgroundColor: "#ffffff",
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 16px",
    backgroundColor: "#f0f4ff",
    borderBottom: "1px solid #e5e7eb",
  },
  sectionHeaderLeft: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flex: 1,
  },
  collapseButton: {
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: "4px 8px",
    fontSize: "12px",
    color: "#6b7280",
    display: "inline-flex",
    alignItems: "center",
  },
  collapseIcon: {
    display: "inline-block",
    transition: "transform 0.2s ease",
    fontSize: "10px",
  },
  sectionTitle: {
    fontSize: "16px",
    fontWeight: 600,
    color: "#1e3a8a",
    margin: 0,
  },
  sectionNameInput: {
    fontSize: "16px",
    fontWeight: 600,
    color: "#1e3a8a",
    border: "1px solid #2563eb",
    borderRadius: "4px",
    padding: "2px 8px",
    outline: "none",
    minWidth: "120px",
  },
  sectionCellCount: {
    fontSize: "12px",
    color: "#6b7280",
    marginLeft: "8px",
  },
  sectionActions: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
  },
  sectionActionButton: {
    padding: "6px 12px",
    fontSize: "12px",
    fontWeight: 500,
    color: "#2563eb",
    backgroundColor: "#ffffff",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    cursor: "pointer",
  },
  sectionActionButtonDanger: {
    padding: "6px 12px",
    fontSize: "12px",
    fontWeight: 500,
    color: "#dc2626",
    backgroundColor: "#ffffff",
    border: "1px solid #fecaca",
    borderRadius: "6px",
    cursor: "pointer",
  },
  sectionBody: {
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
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
    gap: "10px",
  },
  cellType: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#2563eb",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  commentIconButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    background: "none",
    border: "none",
    color: "#6b7280",
    cursor: "pointer",
    padding: "4px 6px",
    borderRadius: 4,
    position: "relative",
    transition: "color 0.15s",
  },
  commentBadge: {
    position: "absolute",
    top: -2,
    right: -4,
    backgroundColor: "#ef4444",
    color: "#ffffff",
    fontSize: 9,
    fontWeight: 700,
    borderRadius: "50%",
    width: 14,
    height: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    lineHeight: 1,
  },
  cellActions: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  sectionSelect: {
    padding: "4px 8px",
    fontSize: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "4px",
    backgroundColor: "#ffffff",
    cursor: "pointer",
  },
  cellPosition: {
    fontSize: "12px",
    color: "#9ca3af",
  },
  cellContent: {
    padding: "16px",
  },
  cellTextarea: {
    width: "100%",
    margin: "0 0 12px 0",
    padding: "12px",
    fontSize: "14px",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    lineHeight: 1.6,
    color: "#374151",
    border: "1px solid #e5e7eb",
    borderRadius: "6px",
    resize: "vertical",
    boxSizing: "border-box",
    outline: "none",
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
  },
  emptySection: {
    textAlign: "center",
    padding: "32px",
    color: "#9ca3af",
  },
  addCellButton: {
    marginTop: "12px",
    padding: "8px 16px",
    fontSize: "13px",
    fontWeight: 500,
    color: "#2563eb",
    backgroundColor: "#eff6ff",
    border: "1px dashed #2563eb",
    borderRadius: "6px",
    cursor: "pointer",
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
