import React from "react";
import { exportToCSV } from "../utils/export";
import type { QueryResult } from "../types/query";
import styles from "./QueryResultTable.module.css";

interface QueryResultTableProps {
  result: QueryResult;
}

const QueryResultTable: React.FC<QueryResultTableProps> = ({ result }) => {
  const { columns, rows, rowCount } = result;
  const hasResults = rowCount > 0 && rows.length > 0;

  const handleDownloadCSV = () => {
    if (!hasResults) return;

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const filename = `query_results_${timestamp}.csv`;
    exportToCSV(rows, filename);
  };

  if (!hasResults) {
    return (
      <div className={styles.empty}>
        <p>No results returned.</p>
      </div>
    );
  }

  return (
    <div className={styles.table}>
      <div className={styles.header}>
        <span className={styles.meta}>
          {rowCount} row{rowCount !== 1 ? "s" : ""} returned in {result.executionTimeMs}ms
        </span>
        <button
          type="button"
          className={styles.downloadBtn}
          onClick={handleDownloadCSV}
        >
          Download CSV
        </button>
      </div>
      <div className={styles.scroll}>
        <table className={styles.tableInner}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {columns.map((col) => (
                  <td key={col}>
                    {row[col] === null || row[col] === undefined
                      ? ""
                      : String(row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default QueryResultTable;
