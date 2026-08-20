import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/api/client";
import type { Comment } from "@/types/comment";

interface Collaborator {
  id: string;
  name: string;
  email: string;
  displayName?: string;
}

interface CommentPanelProps {
  notebookId: string;
  queryId?: string | null;
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
}

const CommentPanel: React.FC<CommentPanelProps> = ({
  notebookId,
  queryId,
  isOpen,
  onClose,
  currentUserId,
}) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState("");
  const [mentionIndex, setMentionIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const commentsEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null);
  const mentionRef = useRef<HTMLDivElement>(null);

  // Fetch comments
  const fetchComments = useCallback(async () => {
    if (!notebookId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<{ comments: Comment[] }>(`/notebooks/${notebookId}/comments`);
      let allComments = data.comments || [];
      // Filter by queryId if provided
      if (queryId) {
        allComments = allComments.filter((c) => c.queryId === queryId);
      }
      setComments(allComments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comments");
    } finally {
      setLoading(false);
    }
  }, [notebookId, queryId]);

  // Fetch collaborators for @mentions
  const fetchCollaborators = useCallback(async () => {
    if (!notebookId) return;
    try {
      const data = await api.get<{ success: boolean; collaborators: any[] }>(
        `/notebooks/${notebookId}/collaborators`
      );
      const collabs: Collaborator[] = (data.collaborators || []).map((c) => ({
        id: c.inviteeId || c.id,
        name: c.inviteeEmail || c.name || "",
        email: c.inviteeEmail || c.email || "",
        displayName: c.displayName || c.name || c.inviteeEmail || "",
      }));
      setCollaborators(collabs);
    } catch {
      // Silently fail - mentions are optional
    }
  }, [notebookId]);

  useEffect(() => {
    if (isOpen) {
      fetchComments();
      fetchCollaborators();
    }
  }, [isOpen, fetchComments, fetchCollaborators]);

  // Scroll to bottom when new comments arrive
  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments]);

  // Close mention dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (mentionRef.current && !mentionRef.current.contains(e.target as Node)) {
        setShowMentions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const formatTimestamp = (timestamp: string): string => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const getAuthorName = (comment: Comment): string => {
    if (comment.authorName) return comment.authorName;
    if (comment.authorEmail) return comment.authorEmail.split("@")[0];
    return "Unknown User";
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const comment = await api.post<Comment>(`/notebooks/${notebookId}/comments`, {
        queryId: queryId || null,
        parentId: null,
        content: newComment.trim(),
      });
      setComments((prev) => [...prev, comment]);
      setNewComment("");
      inputRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post comment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReply = async (parentId: string) => {
    if (!replyContent.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const comment = await api.post<Comment>(`/notebooks/${notebookId}/comments`, {
        queryId: queryId || null,
        parentId,
        content: replyContent.trim(),
      });
      setComments((prev) => [...prev, comment]);
      setReplyTo(null);
      setReplyContent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post reply");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete comment");
    }
  };

  // @mention handling
  const handleInputChange = (value: string, isReply: boolean = false) => {
    if (isReply) {
      setReplyContent(value);
    } else {
      setNewComment(value);
    }

    // Check for @mention trigger
    const lastAtIndex = value.lastIndexOf("@");
    if (lastAtIndex >= 0) {
      const afterAt = value.slice(lastAtIndex + 1);
      // Only show if no space after @ (still typing the mention)
      if (!afterAt.includes(" ")) {
        setShowMentions(true);
        setMentionFilter(afterAt.toLowerCase());
        setMentionIndex(0);
        return;
      }
    }
    setShowMentions(false);
  };

  const filteredCollaborators = collaborators.filter((c) => {
    const name = (c.displayName || c.name || c.email).toLowerCase();
    return name.includes(mentionFilter);
  });

  const insertMention = (collaborator: Collaborator) => {
    const name = collaborator.displayName || collaborator.name || collaborator.email.split("@")[0];
    const mention = `@${name} `;

    if (replyTo) {
      // Insert into reply
      const lastAtIndex = replyContent.lastIndexOf("@");
      if (lastAtIndex >= 0) {
        const before = replyContent.slice(0, lastAtIndex);
        setReplyContent(before + mention);
      } else {
        setReplyContent(replyContent + mention);
      }
      setShowMentions(false);
      setMentionFilter("");
      replyInputRef.current?.focus();
    } else {
      // Insert into main input
      const lastAtIndex = newComment.lastIndexOf("@");
      if (lastAtIndex >= 0) {
        const before = newComment.slice(0, lastAtIndex);
        setNewComment(before + mention);
      } else {
        setNewComment(newComment + mention);
      }
      setShowMentions(false);
      setMentionFilter("");
      inputRef.current?.focus();
    }
  };

  const handleMentionKeyDown = (e: React.KeyboardEvent, isReply: boolean = false) => {
    if (showMentions && filteredCollaborators.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((prev) => (prev + 1) % filteredCollaborators.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex((prev) => (prev - 1 + filteredCollaborators.length) % filteredCollaborators.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(filteredCollaborators[mentionIndex]);
        return;
      }
      if (e.key === "Escape") {
        setShowMentions(false);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (isReply && replyTo) {
        handleSubmitReply(replyTo);
      } else {
        handleSubmitComment();
      }
    }
  };

  const renderComment = (comment: Comment, depth: number = 0) => {
    const isOwner = comment.createdBy === currentUserId;
    const isReply = depth > 0;

    return (
      <div
        key={comment.id}
        style={{
          marginLeft: isReply ? 24 : 0,
          marginTop: 12,
          paddingLeft: isReply ? 12 : 0,
          borderLeft: isReply ? "2px solid #e5e7eb" : "none",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              backgroundColor: "#e0e7ff",
              color: "#4f46e5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {getAuthorName(comment).charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 4,
              }}
            >
              <span
                style={{
                  fontWeight: 600,
                  fontSize: 13,
                  color: "#1f2937",
                }}
              >
                {getAuthorName(comment)}
              </span>
              <span
                style={{
                  fontSize: 11,
                  color: "#9ca3af",
                }}
              >
                {formatTimestamp(comment.createdAt)}
              </span>
              {isOwner && (
                <button
                  onClick={() => handleDeleteComment(comment.id)}
                  style={{
                    marginLeft: "auto",
                    background: "none",
                    border: "none",
                    color: "#9ca3af",
                    cursor: "pointer",
                    fontSize: 11,
                    padding: "2px 6px",
                    borderRadius: 4,
                  }}
                  title="Delete comment"
                >
                  Delete
                </button>
              )}
            </div>
            <div
              style={{
                fontSize: 14,
                color: "#374151",
                lineHeight: 1.5,
                wordBreak: "break-word",
              }}
            >
              {comment.content.split(/(@\w+)/g).map((part, i) =>
                part.startsWith("@") ? (
                  <span
                    key={i}
                    style={{
                      color: "#4f46e5",
                      fontWeight: 500,
                    }}
                  >
                    {part}
                  </span>
                ) : (
                  part
                )
              )}
            </div>
            {!isReply && (
              <button
                onClick={() => {
                  setReplyTo(comment.id);
                  setReplyContent("");
                }}
                style={{
                  marginTop: 6,
                  background: "none",
                  border: "none",
                  color: "#6b7280",
                  cursor: "pointer",
                  fontSize: 12,
                  padding: 0,
                }}
              >
                Reply
              </button>
            )}
          </div>
        </div>

        {/* Reply input */}
        {replyTo === comment.id && (
          <div style={{ marginLeft: 42, marginTop: 8 }}>
            <div style={{ position: "relative" }}>
              <textarea
                ref={replyInputRef}
                value={replyContent}
                onChange={(e) => handleInputChange(e.target.value, true)}
                onKeyDown={(e) => handleMentionKeyDown(e, true)}
                placeholder="Write a reply... (use @ to mention)"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  fontSize: 13,
                  border: "1px solid #d1d5db",
                  borderRadius: 8,
                  resize: "vertical",
                  minHeight: 60,
                  fontFamily: "inherit",
                  outline: "none",
                  boxSizing: "border-box",
                }}
                autoFocus
              />
              {showMentions && filteredCollaborators.length > 0 && (
                <div
                  ref={mentionRef}
                  style={{
                    position: "absolute",
                    bottom: "100%",
                    left: 0,
                    right: 0,
                    backgroundColor: "#ffffff",
                    border: "1px solid #e5e7eb",
                    borderRadius: 8,
                    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                    maxHeight: 180,
                    overflowY: "auto",
                    zIndex: 50,
                    marginBottom: 4,
                  }}
                >
                  {filteredCollaborators.map((collab, idx) => (
                    <div
                      key={collab.id}
                      onClick={() => insertMention(collab)}
                      style={{
                        padding: "8px 12px",
                        cursor: "pointer",
                        backgroundColor: idx === mentionIndex ? "#f3f4f6" : "#ffffff",
                        fontSize: 13,
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          backgroundColor: "#e0e7ff",
                          color: "#4f46e5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        {(collab.displayName || collab.name || collab.email).charAt(0).toUpperCase()}
                      </div>
                      <span>
                        {collab.displayName || collab.name || collab.email}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <button
                onClick={() => handleSubmitReply(comment.id)}
                disabled={submitting || !replyContent.trim()}
                style={{
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 500,
                  color: "#ffffff",
                  backgroundColor: submitting || !replyContent.trim() ? "#93c5fd" : "#4f46e5",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                Reply
              </button>
              <button
                onClick={() => {
                  setReplyTo(null);
                  setReplyContent("");
                }}
                style={{
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 500,
                  color: "#374151",
                  backgroundColor: "#f3f4f6",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Render replies recursively */}
        {comment.replies && comment.replies.length > 0 && (
          <div>
            {comment.replies.map((reply) => renderComment(reply, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0,0,0,0.3)",
          zIndex: 40,
        }}
      />

      {/* Drawer */}
      <div
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: 400,
          maxWidth: "100vw",
          backgroundColor: "#ffffff",
          boxShadow: "-4px 0 20px rgba(0,0,0,0.1)",
          zIndex: 50,
          display: "flex",
          flexDirection: "column",
          animation: "slideIn 0.2s ease-out",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 20px",
            borderBottom: "1px solid #e5e7eb",
            flexShrink: 0,
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 600,
                color: "#111827",
              }}
            >
              Comments
              {queryId && (
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 400,
                    color: "#6b7280",
                    marginLeft: 8,
                  }}
                >
                  (query)
                </span>
              )}
            </h3>
            <p
              style={{
                margin: "2px 0 0 0",
                fontSize: 12,
                color: "#6b7280",
              }}
            >
              {comments.length} comment{comments.length !== 1 ? "s" : ""}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              fontSize: 20,
              color: "#6b7280",
              cursor: "pointer",
              padding: 4,
              lineHeight: 1,
            }}
            aria-label="Close comments"
          >
            ×
          </button>
        </div>

        {/* Comments list */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "16px 20px",
          }}
        >
          {loading && comments.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "48px 20px",
                color: "#6b7280",
                fontSize: 14,
              }}
            >
              Loading comments...
            </div>
          ) : comments.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "48px 20px",
                color: "#9ca3af",
                fontSize: 14,
              }}
            >
              <div style={{ fontSize: 32, marginBottom: 8 }}>💬</div>
              <p>No comments yet.</p>
              <p style={{ fontSize: 12, marginTop: 4 }}>
                Be the first to start a discussion!
              </p>
            </div>
          ) : (
            comments.map((comment) => renderComment(comment))
          )}
          <div ref={commentsEndRef} />
        </div>

        {/* Error display */}
        {error && (
          <div
            style={{
              padding: "8px 20px",
              backgroundColor: "#fef2f2",
              color: "#dc2626",
              fontSize: 12,
              borderTop: "1px solid #fecaca",
            }}
          >
            {error}
          </div>
        )}

        {/* New comment input */}
        <div
          style={{
            borderTop: "1px solid #e5e7eb",
            padding: "12px 20px",
            flexShrink: 0,
            position: "relative",
          }}
        >
          <div style={{ position: "relative" }}>
            <textarea
              ref={inputRef}
              value={newComment}
              onChange={(e) => handleInputChange(e.target.value, false)}
              onKeyDown={(e) => handleMentionKeyDown(e, false)}
              placeholder="Add a comment... (use @ to mention)"
              style={{
                width: "100%",
                padding: "10px 12px",
                fontSize: 14,
                border: "1px solid #d1d5db",
                borderRadius: 8,
                resize: "none",
                minHeight: 44,
                maxHeight: 120,
                fontFamily: "inherit",
                outline: "none",
                boxSizing: "border-box",
              }}
              rows={1}
            />
            {showMentions && filteredCollaborators.length > 0 && (
              <div
                ref={mentionRef}
                style={{
                  position: "absolute",
                  bottom: "100%",
                  left: 0,
                  right: 0,
                  backgroundColor: "#ffffff",
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                  maxHeight: 180,
                  overflowY: "auto",
                  zIndex: 50,
                  marginBottom: 4,
                }}
              >
                {filteredCollaborators.map((collab, idx) => (
                  <div
                    key={collab.id}
                    onClick={() => insertMention(collab)}
                    style={{
                      padding: "8px 12px",
                      cursor: "pointer",
                      backgroundColor: idx === mentionIndex ? "#f3f4f6" : "#ffffff",
                      fontSize: 13,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        backgroundColor: "#e0e7ff",
                        color: "#4f46e5",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 11,
                        fontWeight: 600,
                      }}
                    >
                      {(collab.displayName || collab.name || collab.email).charAt(0).toUpperCase()}
                    </div>
                    <span>
                      {collab.displayName || collab.name || collab.email}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: 8,
            }}
          >
            <button
              onClick={handleSubmitComment}
              disabled={submitting || !newComment.trim()}
              style={{
                padding: "8px 18px",
                fontSize: 13,
                fontWeight: 500,
                color: "#ffffff",
                backgroundColor: submitting || !newComment.trim() ? "#93c5fd" : "#4f46e5",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              {submitting ? "Posting..." : "Post Comment"}
            </button>
          </div>
        </div>

        <style>{`
          @keyframes slideIn {
            from {
              transform: translateX(100%);
            }
            to {
              transform: translateX(0);
            }
          }
          textarea::-webkit-scrollbar {
            width: 6px;
          }
          textarea::-webkit-scrollbar-track {
            background: transparent;
          }
          textarea::-webkit-scrollbar-thumb {
            background: #d1d5db;
            border-radius: 3px;
          }
        `}</style>
      </div>
    </>
  );
};

export default CommentPanel;
