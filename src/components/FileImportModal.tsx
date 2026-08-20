import React, { useState, useRef, useCallback } from "react";
import { api } from "../api/client";

export interface ImportPreview {
  tableName: string;
  preview: Record<string, unknown>[];
  schema: { name: string; type: string }[];
  rowCount: number;
}

interface FileImportModalProps {
  isOpen: boolean;
  notebookId: string;
  onClose: () => void;
  onImport: (result: ImportPreview) => void;
}

type UploadStatus = "idle" | "uploading" | "success" | "error";

const FileImportModal: React.FC<FileImportModalProps> = ({
  isOpen,
  notebookId,
  onClose,
  onImport,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = useCallback(() => {
    setFile(null);
    setStatus("idle");
    setProgress(0);
    setError(null);
    setPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handleClose = useCallback(() => {
    resetState();
    onClose();
  }, [onClose, resetState]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const ext = selected.name.toLowerCase().slice(selected.name.lastIndexOf("."));
    if (ext !== ".csv" && ext !== ".parquet") {
      setError("Invalid file type. Only .csv and .parquet files are allowed.");
      setFile(null);
      return;
    }

    setFile(selected);
    setError(null);
    setStatus("idle");
    setProgress(0);
    setPreview(null);
  }, []);

  const handleUpload = useCallback(async () => {
    if (!file || !notebookId) return;

    setStatus("uploading");
    setProgress(0);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const result = await new Promise<ImportPreview>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const url = `/api/notebooks/${notebookId}/import`;

        xhr.open("POST", url);

        // Attach auth token
        const token = localStorage.getItem("auth_token");
        if (token) {
          xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        }

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            setProgress(percent);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText);
              resolve(data);
            } catch {
              reject(new Error("Invalid response from server"));
            }
          } else {
            let message = `Upload failed (${xhr.status})`;
            try {
              const err = JSON.parse(xhr.responseText);
              message = err.error || message;
            } catch {
              // keep default message
            }
            reject(new Error(message));
          }
        };

        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.send(formData);
      });

      setPreview(result);
      setStatus("success");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setError(message);
      setStatus("error");
    }
  }, [file, notebookId]);

  const handleConfirm = useCallback(() => {
    if (preview) {
      onImport(preview);
      handleClose();
    }
  }, [preview, onImport, handleClose]);

  if (!isOpen) return null;

  return (
    <div style={styles.overlay} onClick={handleClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.header}>
          <h2 style={styles.title}>Import File</h2>
          <button style={styles.closeButton} onClick={handleClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div style={styles.body}>
          {/* File Picker */}
          <div style={styles.section}>
            <label style={styles.label}>Select File</label>
            <div style={styles.fileInputRow}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.parquet"
                onChange={handleFileChange}
                disabled={status === "uploading"}
                style={styles.fileInput}
              />
              {file && (
                <span style={styles.fileName}>
                  {file.name} ({(file.size / 1024).toFixed(1)} KB)
                </span>
              )}
            </div>
            <p style={styles.hint}>Supported formats: CSV, Parquet (max 100MB)</p>
          </div>

          {/* Upload Progress */}
          {status === "uploading" && (
            <div style={styles.section}>
              <div style={styles.progressBarContainer}>
                <div
                  style={{
                    ...styles.progressBarFill,
                    width: `${progress}%`,
                  }}
                />
              </div>
              <p style={styles.progressText}>Uploading... {progress}%</p>
            </div>
          )}

          {/* Error */}
          {status === "error" && error && (
            <div style={styles.errorBox}>
              <p style={styles.errorText}>{error}</p>
              <button style={styles.retryButton} onClick={() => setStatus("idle")}>
                Try Again
              </button>
            </div>
          )}

          {/* Preview */}
          {status === "success" && preview && (
            <>
              <div style={styles.section}>
                <h3 style={styles.subTitle}>Schema</h3>
                <div style={styles.schemaContainer}>
                  <table style={styles.schemaTable}>
                    <thead>
                      <tr>
                        <th style={styles.schemaTh}>Column</th>
                        <th style={styles.schemaTh}>Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.schema.map((col) => (
                        <tr key={col.name}>
                          <td style={styles.schemaTd}>{col.name}</td>
                          <td style={styles.schemaTd}>
                            <code style={styles.code}>{col.type}</code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p style={styles.metaText}>
                  {preview.rowCount.toLocaleString()} total rows
                </p>
              </div>

              <div style={styles.section}>
                <h3 style={styles.subTitle}>Preview (first 10 rows)</h3>
                <div style={styles.tableWrapper}>
                  <table style={styles.previewTable}>
                    <thead>
                      <tr>
                        {preview.schema.map((col) => (
                          <th key={col.name} style={styles.previewTh}>
                            {col.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.preview.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {preview.schema.map((col) => (
                            <td key={col.name} style={styles.previewTd}>
                              {row[col.name] !== undefined && row[col.name] !== null
                                ? String(row[col.name])
                                : "NULL"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        <div style={styles.footer}>
          <button style={styles.cancelButton} onClick={handleClose} disabled={status === "uploading"}>
            Cancel
          </button>
          {status === "success" && preview && (
            <button style={styles.confirmButton} onClick={handleConfirm}>
              Confirm Import
            </button>
          )}
          {status === "idle" && file && (
            <button
              style={styles.uploadButton}
              onClick={handleUpload}
              disabled={status === "uploading"}
            >
              Upload
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2000,
    padding: "24px",
  },
  modal: {
    backgroundColor: "#ffffff",
    borderRadius: "12px",
    width: "100%",
    maxWidth: "900px",
    maxHeight: "90vh",
    display: "flex",
    flexDirection: "column",
    boxShadow: "0 20px 60px rgba(0, 0, 0, 0.3)",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 24px",
    borderBottom: "1px solid #e5e7eb",
    backgroundColor: "#f9fafb",
  },
  title: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 600,
    color: "#111827",
  },
  closeButton: {
    background: "none",
    border: "none",
    fontSize: "18px",
    color: "#6b7280",
    cursor: "pointer",
    padding: "4px 8px",
    borderRadius: "4px",
    lineHeight: 1,
  },
  body: {
    padding: "24px",
    overflowY: "auto",
    flex: 1,
  },
  section: {
    marginBottom: "24px",
  },
  label: {
    display: "block",
    fontSize: "14px",
    fontWeight: 500,
    color: "#374151",
    marginBottom: "8px",
  },
  fileInputRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
  },
  fileInput: {
    fontSize: "14px",
    color: "#374151",
  },
  fileName: {
    fontSize: "14px",
    color: "#6b7280",
    fontStyle: "italic",
  },
  hint: {
    fontSize: "12px",
    color: "#9ca3af",
    marginTop: "6px",
    marginBottom: 0,
  },
  progressBarContainer: {
    width: "100%",
    height: "8px",
    backgroundColor: "#e5e7eb",
    borderRadius: "4px",
    overflow: "hidden",
    marginBottom: "8px",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#2563eb",
    borderRadius: "4px",
    transition: "width 0.2s ease",
  },
  progressText: {
    fontSize: "13px",
    color: "#6b7280",
    margin: 0,
  },
  errorBox: {
    padding: "16px",
    backgroundColor: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: "8px",
    marginBottom: "16px",
  },
  errorText: {
    margin: "0 0 12px 0",
    fontSize: "14px",
    color: "#dc2626",
  },
  retryButton: {
    padding: "8px 16px",
    fontSize: "13px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#dc2626",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },
  subTitle: {
    fontSize: "14px",
    fontWeight: 600,
    color: "#374151",
    margin: "0 0 12px 0",
  },
  schemaContainer: {
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    overflow: "hidden",
    marginBottom: "8px",
  },
  schemaTable: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "14px",
  },
  schemaTh: {
    backgroundColor: "#f3f4f6",
    padding: "10px 16px",
    textAlign: "left",
    fontWeight: 600,
    color: "#374151",
    borderBottom: "1px solid #e5e7eb",
  },
  schemaTd: {
    padding: "8px 16px",
    borderBottom: "1px solid #f3f4f6",
    color: "#4b5563",
  },
  code: {
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "13px",
    backgroundColor: "#f3f4f6",
    padding: "2px 6px",
    borderRadius: "4px",
  },
  metaText: {
    fontSize: "13px",
    color: "#6b7280",
    margin: 0,
  },
  tableWrapper: {
    overflowX: "auto",
    maxHeight: "400px",
    overflowY: "auto",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
  },
  previewTable: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "14px",
  },
  previewTh: {
    backgroundColor: "#f3f4f6",
    padding: "10px 16px",
    textAlign: "left",
    fontWeight: 600,
    color: "#374151",
    borderBottom: "1px solid #e5e7eb",
    whiteSpace: "nowrap",
    position: "sticky",
    top: 0,
    zIndex: 1,
  },
  previewTd: {
    padding: "8px 16px",
    borderBottom: "1px solid #f3f4f6",
    color: "#4b5563",
    maxWidth: "300px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  footer: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "12px",
    padding: "16px 24px",
    borderTop: "1px solid #e5e7eb",
    backgroundColor: "#f9fafb",
  },
  cancelButton: {
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#374151",
    backgroundColor: "#ffffff",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    cursor: "pointer",
  },
  uploadButton: {
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#2563eb",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
  confirmButton: {
    padding: "10px 20px",
    fontSize: "14px",
    fontWeight: 500,
    color: "#ffffff",
    backgroundColor: "#10b981",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },
};

export default FileImportModal;
