import React, { useState, useMemo } from "react";
import { QueryResult } from "../types/query";
import { exportToJSON } from "../utils/export";

interface QueryResultTableProps {
  result: QueryResult;
}

const QueryResultTable: React.FC<QueryResultTableProps> = ({ result }) => {
  const { columns, rows, rowCount, executionTimeMs } = result;
  const hasResults = rowCount > 0 && rows.length > 0;

  const [selectedColumn, setSelectedColumn] = useState<string>(columns[0] || "");
  const [filterText, setFilterText] = useState<string>("");

  const filteredRows = useMemo(() => {
    if (!filterText.trim()) {
      return rows;
    }
    const lowerFilter = filterText.toLowerCase();
    return rows.filter((row) => {
      const cellValue = row[selectedColumn];
      if (cellValue === undefined || cellValue === null) {
        return false;
      }
      return String(cellValue).toLowerCase().includes(lowerFilter);
    });
  }, [rows, selectedColumn, filterText]);

  const isFiltered = filterText.trim().length > 0;

  const handleClear = () => {
    setFilterText("");
  };

  const handleDownloadJSON = () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    exportToJSON(filteredRows, `query_results_${timestamp}`);
  };

  return (
    <div className="query-result-table">
      <div className="query-result-header">
        <div className="query-result-meta">
          <span className="query-result-count">
            {isFiltered
              ? `${filteredRows.length} of ${rowCount} row${rowCount !== 1 ? "s" : ""}`
              : `${rowCount} row${rowCount !== 1 ? "s" : ""}`}
          </span>
          <span className="query-result-time">{executionTimeMs}ms</span>
        </div>
        <button
          className="download-json-button"
          onClick={handleDownloadJSON}
          disabled={!hasResults}
          title={hasResults ? "Download results as JSON" : "No results to download"}
        >
          Download JSON
        </button>
      </div>

      {hasResults ? (
        <>
          <div className="filter-bar">
            <select
              className="filter-column-select"
              value={selectedColumn}
              onChange={(e) => setSelectedColumn(e.target.value)}
            >
              {columns.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
            <input
              className="filter-text-input"
              type="text"
              placeholder="Filter value..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
            <button
              className="filter-apply-button"
              onClick={() => {}}
              disabled={!filterText.trim()}
            >
              Filter
            </button>
            <button
              className="filter-clear-button"
              onClick={handleClear}
              disabled={!isFiltered}
            >
              Clear
            </button>
          </div>

          <div className="table-wrapper">
            <table className="result-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {columns.map((col) => (
                      <td key={`${rowIndex}-${col}`}>
                        {row[col] !== undefined && row[col] !== null
                          ? String(row[col])
                          : "NULL"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="no-results">No results returned</div>
      )}

      <style>{`
        .query-result-table {
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          overflow: hidden;
          background: #ffffff;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }

        .query-result-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          background: #f9fafb;
          border-bottom: 1px solid #e5e7eb;
        }

        .query-result-meta {
          display: flex;
          gap: 16px;
          font-size: 14px;
          color: #6b7280;
        }

        .query-result-count {
          font-weight: 500;
        }

        .query-result-time {
          font-variant-numeric: tabular-nums;
        }

        .download-json-button {
          padding: 6px 14px;
          font-size: 13px;
          font-weight: 500;
          color: #ffffff;
          background: #2563eb;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .download-json-button:hover:not(:disabled) {
          background: #1d4ed8;
        }

        .download-json-button:disabled {
          background: #9ca3af;
          cursor: not-allowed;
          opacity: 0.7;
        }

        .filter-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 16px;
          background: #f3f4f6;
          border-bottom: 1px solid #e5e7eb;
        }

        .filter-column-select {
          padding: 6px 10px;
          font-size: 13px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          background: #ffffff;
          color: #374151;
          cursor: pointer;
          min-width: 140px;
        }

        .filter-text-input {
          flex: 1;
          padding: 6px 10px;
          font-size: 13px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          background: #ffffff;
          color: #374151;
          outline: none;
          transition: border-color 0.15s ease;
        }

        .filter-text-input:focus {
          border-color: #2563eb;
        }

        .filter-apply-button {
          padding: 6px 14px;
          font-size: 13px;
          font-weight: 500;
          color: #ffffff;
          background: #2563eb;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .filter-apply-button:hover:not(:disabled) {
          background: #1d4ed8;
        }

        .filter-apply-button:disabled {
          background: #9ca3af;
          cursor: not-allowed;
          opacity: 0.7;
        }

        .filter-clear-button {
          padding: 6px 14px;
          font-size: 13px;
          font-weight: 500;
          color: #374151;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .filter-clear-button:hover:not(:disabled) {
          background: #f9fafb;
        }

        .filter-clear-button:disabled {
          color: #9ca3af;
          cursor: not-allowed;
          opacity: 0.7;
        }

        .table-wrapper {
          overflow-x: auto;
          max-height: 500px;
          overflow-y: auto;
        }

        .result-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 14px;
        }

        .result-table thead {
          position: sticky;
          top: 0;
          z-index: 1;
        }

        .result-table th {
          background: #f3f4f6;
          padding: 10px 16px;
          text-align: left;
          font-weight: 600;
          color: #374151;
          border-bottom: 1px solid #e5e7eb;
          white-space: nowrap;
        }

        .result-table td {
          padding: 8px 16px;
          border-bottom: 1px solid #f3f4f6;
          color: #4b5563;
          max-width: 400px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .result-table tbody tr:hover {
          background: #f9fafb;
        }

        .no-results {
          padding: 32px 16px;
          text-align: center;
          color: #9ca3af;
          font-size: 14px;
        }
      `}</style>
    </div>
  );
};

export default QueryResultTable;
