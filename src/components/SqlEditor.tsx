import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { parseSqlError, computeErrorOffset, type SqlError } from "@/lib/sql-error-parser";

interface SqlEditorProps {
  sql: string;
  onChange: (sql: string) => void;
  onExecute?: () => void;
  error?: string | null;
  placeholder?: string;
  readOnly?: boolean;
}

const SqlEditor: React.FC<SqlEditorProps> = ({
  sql,
  onChange,
  onExecute,
  error,
  placeholder = "Enter SQL query...",
  readOnly = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [internalError, setInternalError] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  const displayError = error ?? internalError;

  // Parse error to extract position info
  const parsedError: SqlError | null = useMemo(() => {
    if (!displayError) return null;
    return parseSqlError(displayError);
  }, [displayError]);

  // Compute the character offset of the error in the SQL string
  const errorOffset: number | undefined = useMemo(() => {
    if (!parsedError?.position || !sql) return undefined;
    const { line, column } = parsedError.position;
    if (line && column) {
      return computeErrorOffset(sql, line, column);
    }
    if (line && parsedError.position.offset > 0) {
      return computeErrorOffsetFromPosition(sql, line, parsedError.position.offset);
    }
    return undefined;
  }, [parsedError, sql]);

  // Sync scroll between textarea and overlay
  const handleScroll = useCallback(() => {
    if (textareaRef.current && overlayRef.current) {
      overlayRef.current.scrollTop = textareaRef.current.scrollTop;
      overlayRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  }, []);

  // Clear error when user edits
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onChange(e.target.value);
      if (internalError) {
        setInternalError(null);
      }
    },
    [onChange, internalError]
  );

  // Handle keyboard shortcuts (Ctrl+Enter / Cmd+Enter to execute)
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        onExecute?.();
      }
      // Tab key inserts tab character
      if (e.key === "Tab") {
        e.preventDefault();
        const start = e.currentTarget.selectionStart;
        const end = e.currentTarget.selectionEnd;
        const newSql = sql.substring(0, start) + "  " + sql.substring(end);
        onChange(newSql);
        // Restore cursor position after state update
        requestAnimationFrame(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
          }
        });
      }
    },
    [onExecute, sql, onChange]
  );

  // Build the highlighted overlay content
  const renderOverlayContent = useMemo(() => {
    if (!errorOffset || errorOffset >= sql.length) {
      // No specific position, just escape and display
      return escapeHtml(sql);
    }

    const before = sql.substring(0, errorOffset);
    // Find the end of the current token (next whitespace, comma, paren, or end of string)
    let end = errorOffset;
    while (end < sql.length && !/[\s,;(){}[\]]/.test(sql[end]!)) {
      end++;
    }
    const token = sql.substring(errorOffset, end);
    const after = sql.substring(end);

    return `${escapeHtml(before)}<span class=\"sql-error-highlight\">${escapeHtml(token)}</span>${escapeHtml(after)}`;
  }, [sql, errorOffset]);

  const showHighlight = !!parsedError?.position && !!errorOffset && errorOffset < sql.length;

  return (
    <div
      className={`sql-editor-container ${isFocused ? "focused" : ""} ${displayError ? "has-error" : ""}`}
    >
      <div className="sql-editor-wrapper">
        {/* Overlay for highlighting */}
        <div
          ref={overlayRef}
          className={`sql-editor-overlay ${showHighlight ? "show-highlight" : ""}`}
          aria-hidden="true"
        >
          <pre className="sql-editor-pre">
            {sql ? (
              <code dangerouslySetInnerHTML={{ __html: renderOverlayContent + "\n" }} />
            ) : (
              <span className="sql-editor-placeholder">{placeholder}</span>
            )}
          </pre>
        </div>

        {/* Actual textarea */}
        <textarea
          ref={textareaRef}
          className="sql-editor-textarea"
          value={sql}
          onChange={handleChange}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={placeholder}
          readOnly={readOnly}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"}
        />
      </div>

      {/* Error message display */}
      {displayError && (
        <div className="sql-editor-error" role="alert">
          <div className="sql-editor-error-icon">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
              <path d="M8 4.5V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <circle cx="8" cy="11.5" r="0.75" fill="currentColor" />
            </svg>
          </div>
          <div className="sql-editor-error-content">
            {parsedError?.position ? (
              <span className="sql-editor-error-location">
                Line {parsedError.position.line}, Column {parsedError.position.column}
              </span>
            ) : null}
            <span className="sql-editor-error-message">{parsedError?.message ?? displayError}</span>
          </div>
        </div>
      )}

      {/* Execute button */}
      {onExecute && (
        <button
          className="sql-editor-execute"
          onClick={onExecute}
          title="Execute query (Ctrl+Enter)"
          type="button"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M4 2.5L13.5 8L4 13.5V2.5Z" fill="currentColor" />
          </svg>
          <span>Run</span>
        </button>
      )}

      <style>{`
        .sql-editor-container {
          position: relative;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          overflow: hidden;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
          background: #ffffff;
        }

        .sql-editor-container.focused {
          border-color: #4f46e5;
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.12);
        }

        .sql-editor-container.has-error {
          border-color: #dc2626;
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
        }

        .sql-editor-wrapper {
          position: relative;
          min-height: 120px;
          max-height: 400px;
          overflow: auto;
        }

        .sql-editor-overlay {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          pointer-events: none;
          overflow: hidden;
          max-height: 400px;
          opacity: 0;
          transition: opacity 0.15s ease;
        }

        .sql-editor-overlay.show-highlight {
          opacity: 1;
        }

        .sql-editor-pre {
          margin: 0;
          padding: 12px 16px;
          font-family: "SF Mono", "Fira Code", "Fira Mono", Menlo, Consolas, monospace;
          font-size: 14px;
          line-height: 1.6;
          color: transparent;
          white-space: pre-wrap;
          word-wrap: break-word;
          overflow-wrap: break-word;
        }

        .sql-editor-pre code {
          font-family: inherit;
          font-size: inherit;
          line-height: inherit;
        }

        .sql-editor-placeholder {
          color: #9ca3af;
        }

        .sql-error-highlight {
          color: transparent;
          text-decoration: underline wavy #dc2626;
          text-decoration-thickness: 2px;
          text-underline-offset: 3px;
        }

        .sql-editor-textarea {
          position: relative;
          width: 100%;
          min-height: 120px;
          max-height: 400px;
          padding: 12px 16px;
          font-family: "SF Mono", "Fira Code", "Fira Mono", Menlo, Consolas, monospace;
          font-size: 14px;
          line-height: 1.6;
          color: #1f2937;
          background: transparent;
          border: none;
          outline: none;
          resize: vertical;
          white-space: pre-wrap;
          word-wrap: break-word;
          overflow-wrap: break-word;
          tab-size: 2;
          box-sizing: border-box;
        }

        .sql-editor-textarea::placeholder {
          color: #9ca3af;
        }

        .sql-editor-error {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          padding: 10px 16px;
          background: #fef2f2;
          border-top: 1px solid #fecaca;
          color: #991b1b;
          font-size: 13px;
          line-height: 1.5;
        }

        .sql-editor-error-icon {
          flex-shrink: 0;
          margin-top: 1px;
          color: #dc2626;
        }

        .sql-editor-error-content {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .sql-editor-error-location {
          font-weight: 600;
          font-size: 12px;
          color: #b91c1c;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .sql-editor-error-message {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }

        .sql-editor-execute {
          position: absolute;
          bottom: 8px;
          right: 8px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          font-size: 13px;
          font-weight: 500;
          color: #ffffff;
          background: #2563eb;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: background-color 0.2s ease;
          z-index: 2;
        }

        .sql-editor-execute:hover {
          background: #1d4ed8;
        }

        .sql-editor-execute:active {
          background: #1e40af;
        }
      `}</style>
    </div>
  );
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export { SqlEditor };
export default SqlEditor;
