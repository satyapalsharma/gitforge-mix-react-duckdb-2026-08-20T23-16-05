import React from "react";
import { QueryResult } from "../types/query";
import { exportToJSON } from "../utils/export";

interface QueryResultTableProps { result: QueryResult; }

const QueryResultTable: React.FC<QueryResultTableProps> = ({ result }) => {
  const { columns, rows, rowCount, executionTimeMs, cached } = result;
  const hasResults = rowCount > 0 && rows.length > 0;
  const handleDownloadJSON = () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    exportToJSON(rows, `query_results_${timestamp}`);
  };
  return (
    <div className="query-result-table">
      <div className="query-result-header">
        <div className="query-result-meta">
          <span className="query-result-count">{rowCount} row{rowCount !== 1 ? "s" : ""}</span>
          <span className="query-result-time">{executionTimeMs}ms</span>
          {cached && <span className="cached-badge" role="status">Cached</span>}
        </div>
        <button className="download-json-button" onClick={handleDownloadJSON} disabled={!hasResults} title={hasResults ? "Download results as JSON" : "No results to download"}>Download JSON</button>
      </div>
      {hasResults ? <div className="table-wrapper"><table className="result-table"><thead><tr>{columns.map((col) => <th key={col}>{col}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{columns.map((col) => <td key={`${rowIndex}-${col}`}>{row[col] !== undefined && row[col] !== null ? String(row[col]) : "NULL"}</td>)}</tr>)}</tbody></table></div> : <div className="no-results">No results returned</div>}
      <style>{`.query-result-table{border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;background:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}.query-result-header{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:#f9fafb;border-bottom:1px solid #e5e7eb}.query-result-meta{display:flex;gap:16px;align-items:center;font-size:14px;color:#6b7280}.query-result-count{font-weight:500}.query-result-time{font-variant-numeric:tabular-nums}.cached-badge{padding:2px 8px;border-radius:999px;background:#dcfce7;color:#166534;font-size:12px;font-weight:600}.download-json-button{padding:6px 14px;font-size:13px;font-weight:500;color:#fff;background:#2563eb;border:none;border-radius:6px;cursor:pointer}.download-json-button:disabled{background:#9ca3af;cursor:not-allowed;opacity:.7}.table-wrapper{overflow-x:auto;max-height:500px;overflow-y:auto}.result-table{width:100%;border-collapse:collapse;font-size:14px}.result-table thead{position:sticky;top:0;z-index:1}.result-table th{background:#f3f4f6;padding:10px 16px;text-align:left;font-weight:600;color:#374151;border-bottom:1px solid #e5e7eb;white-space:nowrap}.result-table td{padding:8px 16px;border-bottom:1px solid #f3f4f6;color:#4b5563;max-width:400px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.result-table tbody tr:hover{background:#f9fafb}.no-results{padding:32px 16px;text-align:center;color:#9ca3af;font-size:14px}`}</style>
    </div>
  );
};
export default QueryResultTable;
