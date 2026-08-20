import { useState, useMemo, useCallback, useEffect } from "react";
import { SqlEditor } from "./SqlEditor";
import { extractParameters, replaceParameters, validateParameters } from "@/utils/queryParameters";

interface QueryEditorProps {
  sql: string;
  onChange: (sql: string) => void;
  onExecute: (sql: string) => void | Promise<void>;
  error?: string | null;
  placeholder?: string;
  readOnly?: boolean;
  isLoading?: boolean;
}

export const QueryEditor: React.FC<QueryEditorProps> = ({
  sql,
  onChange,
  onExecute,
  error,
  placeholder = "Enter SQL query...",
  readOnly = false,
  isLoading = false,
}) => {
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [paramErrors, setParamErrors] = useState<string[]>([]);
  const [showParams, setShowParams] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);

  const parameters = useMemo(() => extractParameters(sql), [sql]);
  const hasParameters = parameters.length > 0;

  // Clear validation errors when the SQL changes
  useEffect(() => {
    setParamErrors([]);
  }, [sql]);

  const handleExecute = useCallback(async () => {
    if (hasParameters) {
      const validation = validateParameters(parameters, paramValues);
      if (!validation.valid) {
        setParamErrors(validation.errors);
        return;
      }
      setParamErrors([]);
      const replacedSql = replaceParameters(sql, paramValues);
      setIsExecuting(true);
      try {
        await onExecute(replacedSql);
      } finally {
        setIsExecuting(false);
      }
    } else {
      setIsExecuting(true);
      try {
        await onExecute(sql);
      } finally {
        setIsExecuting(false);
      }
    }
  }, [hasParameters, parameters, paramValues, sql, onExecute]);

  const handleParamChange = useCallback((name: string, value: string) => {
    setParamValues((prev) => ({ ...prev, [name]: value }));
    if (paramErrors.length > 0) {
      setParamErrors([]);
    }
  }, [paramErrors.length]);

  return (
    <div className="query-editor">
      {hasParameters && (
        <div className="query-params-panel">
          <button
            type="button"
            className="query-params-toggle"
            onClick={() => setShowParams((prev) => !prev)}
          >
            <span
              className="query-params-toggle-icon"
              style={{ transform: showParams ? "rotate(90deg)" : "rotate(0deg)" }}
            >
              ▶
            </span>
            Parameters ({parameters.length})
          </button>
          {showParams && (
            <div className="query-params-form">
              {parameters.map((name) => (
                <div key={name} className="query-param-field">
                  <label htmlFor={`param-${name}`} className="query-param-label">
                    {name}
                  </label>
                  <input
                    id={`param-${name}`}
                    type="text"
                    className="query-param-input"
                    value={paramValues[name] || ""}
                    onChange={(e) => handleParamChange(name, e.target.value)}
                    placeholder={`Enter value for ${name}`}
                  />
                </div>
              ))}
              {paramErrors.length > 0 && (
                <div className="query-param-errors">
                  {paramErrors.map((err, idx) => (
                    <div key={idx} className="query-param-error">
                      {err}
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="query-params-run"
                onClick={handleExecute}
                disabled={isExecuting || isLoading}
              >
                {isExecuting ? "Running..." : "Run with Parameters"}
              </button>
            </div>
          )}
        </div>
      )}
      <SqlEditor
        sql={sql}
        onChange={onChange}
        onExecute={handleExecute}
        error={error}
        placeholder={placeholder}
        readOnly={readOnly}
      />
      <style>{`
        .query-editor {
          display: flex;
          flex-direction: column;
        }

        .query-params-panel {
          border: 1px solid #d1d5db;
          border-bottom: none;
          border-radius: 8px 8px 0 0;
          background: #f9fafb;
          overflow: hidden;
          margin-bottom: -1px;
        }

        .query-params-toggle {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 10px 16px;
          font-size: 13px;
          font-weight: 600;
          color: #374151;
          background: #f3f4f6;
          border: none;
          cursor: pointer;
          text-align: left;
          transition: background-color 0.2s;
        }

        .query-params-toggle:hover {
          background: #e5e7eb;
        }

        .query-params-toggle-icon {
          font-size: 10px;
          transition: transform 0.2s ease;
          display: inline-block;
        }

        .query-params-form {
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          border-top: 1px solid #e5e7eb;
        }

        .query-param-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .query-param-label {
          font-size: 12px;
          font-weight: 600;
          color: #4b5563;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .query-param-input {
          padding: 8px 12px;
          font-size: 14px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
          background: #ffffff;
          color: #1f2937;
        }

        .query-param-input:focus {
          border-color: #4f46e5;
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.12);
        }

        .query-param-errors {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 10px 12px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 6px;
        }

        .query-param-error {
          font-size: 13px;
          color: #991b1b;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }

        .query-params-run {
          align-self: flex-start;
          padding: 8px 16px;
          font-size: 13px;
          font-weight: 500;
          color: #ffffff;
          background: #2563eb;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: background-color 0.2s;
        }

        .query-params-run:hover {
          background: #1d4ed8;
        }

        .query-params-run:active {
          background: #1e40af;
        }

        .query-params-run:disabled {
          background: #93c5fd;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};
