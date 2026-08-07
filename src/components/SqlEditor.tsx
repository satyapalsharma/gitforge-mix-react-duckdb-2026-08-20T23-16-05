import React, { useEffect, useRef, useCallback } from "react";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { sql, SQLite } from "@codemirror/lang-sql";
import { keymap } from "@codemirror/view";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { syntaxHighlighting, defaultHighlightStyle } from "@codemirror/language";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { getSchemaTables, getSchemaKeywords, buildSchemaCompletionSource } from "@/lib/sql-schema";

interface SqlEditorProps {
  value: string;
  onChange: (value: string) => void;
  onExecute?: () => void;
  placeholder?: string;
  readOnly?: boolean;
  className?: string;
}

const SqlEditor: React.FC<SqlEditorProps> = ({
  value,
  onChange,
  onExecute,
  placeholder = "Enter SQL query...",
  readOnly = false,
  className = "",
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const schemaRef = useRef<{ label: string; type: string }[]>([]);

  const loadSchema = useCallback(async () => {
    try {
      const tables = await getSchemaTables();
      schemaRef.current = buildSchemaCompletionSource(tables);
    } catch {
      schemaRef.current = [];
    }
  }, []);

  useEffect(() => {
    loadSchema();
    const interval = setInterval(loadSchema, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [loadSchema]);

  useEffect(() => {
    if (!editorRef.current) return;

    const schemaCompletionSource = (context: any) => {
      const word = context.matchBefore(/\w*/);
      if (!word || (word.from === word.to && !context.explicit)) return null;

      const options = schemaRef.current.map((item) => ({
        label: item.label,
        type: item.type,
      }));

      const keywords = getSchemaKeywords().map((kw) => ({
        label: kw,
        type: "keyword",
      }));

      const allOptions = [...keywords, ...options];

      const filtered = allOptions.filter((opt) =>
        opt.label.toLowerCase().startsWith(word.text.toLowerCase())
      );

      if (filtered.length === 0) return null;

      return {
        from: word.from,
        options: filtered.map((opt) => ({
          label: opt.label,
          type: opt.type,
          boost: opt.type === "table" ? 10 : opt.type === "column" ? 5 : 0,
        })),
      };
    };

    const customTheme = EditorView.theme({
      "&": {
        height: "100%",
        fontSize: "14px",
        fontFamily: '"Fira Code", "JetBrains Mono", "SF Mono", "Cascadia Code", "Consolas", "Monaco", monospace',
        backgroundColor: "#ffffff",
        borderRadius: "8px",
      },
      ".cm-scroller": {
        fontFamily: '"Fira Code", "JetBrains Mono", "SF Mono", "Cascadia Code", "Consolas", "Monaco", monospace',
        fontSize: "14px",
        lineHeight: "1.6",
        overflow: "auto",
      },
      ".cm-content": {
        caretColor: "#111827",
        padding: "12px 0",
      },
      "&.cm-focused .cm-cursor": {
        borderLeftColor: "#2563eb",
      },
      ".cm-gutters": {
        backgroundColor: "#f9fafb",
        color: "#9ca3af",
        border: "none",
        borderRight: "1px solid #e5e7eb",
        minWidth: "48px",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "#f3f4f6",
        color: "#6b7280",
      },
      ".cm-line": {
        padding: "0 16px",
      },
      ".cm-selectionBackground": {
        backgroundColor: "#dbeafe !important",
      },
      ".cm-selectionMatch": {
        backgroundColor: "#dbeafe",
      },
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        sql({ dialect: SQLite }),
        keymap.of([...defaultKeymap, ...searchKeymap, indentWithTab]),
        highlightSelectionMatches(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        customTheme,
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChange(update.state.doc.toString());
          }
        }),
        EditorView.editable.of(!readOnly),
        placeholder,
        EditorView.contentAttributes.of({ "aria-label": "SQL Editor" }),
        EditorView.inputAttributes.of({ "aria-autocomplete": "list" }),
      ],
    });

    const view = new EditorView({
      state,
      parent: editorRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [onChange, placeholder, readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const currentContent = view.state.doc.toString();
    if (currentContent !== value) {
      view.dispatch({
        changes: {
          from: 0,
          to: currentContent.length,
          insert: value,
        },
      });
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    if (onExecute) {
      const handleKeyDown = (event: KeyboardEvent) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
          event.preventDefault();
          onExecute();
        }
      };

      view.contentDOM.addEventListener("keydown", handleKeyDown);
      return () => {
        view.contentDOM.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [onExecute]);

  return (
    <div
      ref={editorRef}
      className={`sql-editor ${className}`}
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: "8px",
        overflow: "hidden",
        height: "100%",
        minHeight: "200px",
      }}
    />
  );
};

export default SqlEditor;
