import React, { useRef, useEffect, useCallback } from "react";
import { useSqlAutocomplete } from "@/hooks/useSqlAutocomplete";

export interface SqlEditorProps {
  value: string;
  onChange: (value: string) => void;
  onExecute?: (sql: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export const SqlEditor: React.FC<SqlEditorProps> = ({
  value,
  onChange,
  onExecute,
  placeholder = "SELECT * FROM ...",
  disabled = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);

  const {
    suggestions,
    selectedIndex,
    isOpen,
    cursorPosition,
    handleChange,
    handleKeyDown,
    handleSelect,
    close,
    reset,
  } = useSqlAutocomplete();

  useEffect(() => {
    if (mirrorRef.current) {
      mirrorRef.current = document.createElement("div");
      mirrorRef.current.setAttribute("aria-hidden", "true");
      mirrorRef.current.style.position = "absolute";
      mirrorRef.current.style.visibility = "hidden";
      mirrorRef.current.style.whiteSpace = "pre-wrap";
      mirrorRef.current.style.wordWrap = "break-word";
      document.body.appendChild(mirrorRef.current);
    }

    return () => {
      if (mirrorRef.current && document.body.contains(mirrorRef.current)) {
        document.body.removeChild(mirrorRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(event.target as Node)
      ) {
        close();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [close]);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      onChange(newValue);
      handleChange(newValue, e.target.selectionStart);
    },
    [onChange, handleChange]
  );

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const handled = handleKeyDown(e);
      if (handled && suggestions.length > 0 && e.key === "Enter") {
        const selected = suggestions[selectedIndex];
        if (selected && textareaRef.current) {
          const textarea = textareaRef.current;
          const cursorPos = textarea.selectionStart;
          const textBefore = value.slice(0, cursorPos);
          const textAfter = value.slice(cursorPos);
          const wordStart = getWordStart(value, cursorPos);
          const currentWord = value.slice(wordStart, cursorPos);

          const insertion = handleSelect(selected);
          const newValue = textBefore.slice(0, wordStart) + insertion + textAfter;
          onChange(newValue);

          const newCursorPos = wordStart + insertion.length;
          requestAnimationFrame(() => {
            textarea.focus();
            textarea.setSelectionRange(newCursorPos, newCursorPos);
          });
        }
      }
    },
    [handleKeyDown, suggestions, selectedIndex, value, onChange, handleSelect]
  );

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      if (!textareaRef.current) return;
      const textarea = textareaRef.current;
      const cursorPos = textarea.selectionStart;
      const textBefore = value.slice(0, cursorPos);
      const textAfter = value.slice(cursorPos);
      const wordStart = getWordStart(value, cursorPos);
      const currentWord = value.slice(wordStart, cursorPos);

      const insertion = handleSelect(suggestion);
      const newValue = textBefore.slice(0, wordStart) + insertion + textAfter;
      onChange(newValue);

      const newCursorPos = wordStart + insertion.length;
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(newCursorPos, newCursorPos);
      });
    },
    [value, onChange, handleSelect]
  );

  const handleBlur = useCallback(() => {
    // Delay to allow click on suggestion
    setTimeout(() => {
      close();
    }, 150);
  }, [close]);

  const handleExecute = useCallback(() => {
    if (onExecute && value.trim()) {
      onExecute(value.trim());
    }
  }, [onExecute, value]);

  return (
    <div style={styles.container}>
      <div style={styles.editorWrapper}>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleInputKeyDown}
          onBlur={handleBlur}
          onClick={() => {
            if (textareaRef.current) {
              handleChange(value, textareaRef.current.selectionStart);
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          style={styles.textarea}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
        />

        {isOpen && suggestions.length > 0 && (
          <div
            ref={dropdownRef}
            style={{
              ...styles.dropdown,
              ...(cursorPosition ? { top: cursorPosition.top, left: cursorPosition.left } : {}),
            }}
          >
            {suggestions.map((suggestion, index) => (
              <div
                key={suggestion}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSuggestionClick(suggestion);
                }}
                style={{
                  ...styles.suggestionItem,
                  ...(index === selectedIndex ? styles.suggestionItemSelected : {}),
                }}
              >
                <span style={styles.suggestionText}>{suggestion}</span>
                {isTableName(suggestion) && (
                  <span style={styles.suggestionType}>table</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {onExecute && (
        <button
          onClick={handleExecute}
          disabled={disabled || !value.trim()}
          style={styles.executeButton}
        >
          Run
        </button>
      )}
    </div>
  );
};

function isTableName(name: string): boolean {
  return !SQL_KEYWORDS.includes(name.toUpperCase());
}

function getWordStart(text: string, cursorPos: number): number {
  let start = cursorPos;
  while (start > 0 && /[\w]/.test(text[start - 1])) {
    start--;
  }
  return start;
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: "relative",
    display: "flex",
    gap: "8px",
    alignItems: "flex-start",
  },
  editorWrapper: {
    position: "relative",
    flex: 1,
  },
  textarea: {
    width: "100%",
    minHeight: "120px",
    padding: "12px 16px",
    fontFamily: "'SF Mono', 'Fira Code', 'Fira Mono', Menlo, Consolas, monospace",
    fontSize: "14px",
    lineHeight: "1.6",
    color: "#1f2937",
    backgroundColor: "#ffffff",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    outline: "none",
    resize: "vertical",
    transition: "border-color 0.2s",
    boxSizing: "border-box" as const,
  },
  dropdown: {
    position: "fixed",
    zIndex: 1000,
    backgroundColor: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.1)",
    maxHeight: "240px",
    overflowY: "auto" as const,
    minWidth: "200px",
    padding: "4px",
  },
  suggestionItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 12px",
    cursor: "pointer",
    borderRadius: "4px",
    fontSize: "14px",
    color: "#374151",
    transition: "background-color 0.15s",
  },
  suggestionItemSelected: {
    backgroundColor: "#eff6ff",
    color: "#2563eb",
  },
  suggestionText: {
    fontFamily: "'SF Mono', 'Fira Code', 'Fira Mono', Menlo, Consolas, monospace",
  },
  suggestionType: {
    fontSize: "11px",
    color: "#9ca3af",
    fontStyle: "italic",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  executeButton: {
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#2563eb",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    transition: "background-color 0.2s",
    whiteSpace: "nowrap" as const,
  },
};

const { SQL_KEYWORDS } = require("@/lib/sql-keywords");
