import { useState, useEffect, useCallback } from 'react';

interface QueryHistoryEntry {
  id: string;
  queryText: string;
  executedAt: string;
  resultReference?: string;
}

interface QueryHistorySidebarProps {
  notebookId: string;
  onReRunQuery: (queryText: string) => void;
}

export function QueryHistorySidebar({ notebookId, onReRunQuery }: QueryHistorySidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [history, setHistory] = useState<QueryHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`/api/notebooks/${notebookId}/query-history`, {
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        setHistory(data);
      }
    } catch (error) {
      console.error('Failed to fetch query history:', error);
    } finally {
      setIsLoading(false);
    }
  }, [notebookId]);

  useEffect(() => {
    if (isOpen) {
      fetchHistory();
    }
  }, [isOpen, fetchHistory]);

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  };

  const truncateQuery = (query: string, maxLength: number = 60) => {
    // Get first line or first maxLength chars
    const firstLine = query.split('\n')[0];
    if (firstLine.length <= maxLength) return firstLine;
    return firstLine.substring(0, maxLength) + '...';
  };

  return (
    <div className="query-history-sidebar">
      <button
        className="sidebar-toggle"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: '100%',
          padding: '8px 12px',
          backgroundColor: '#f3f4f6',
          border: '1px solid #e5e7eb',
          borderRadius: '6px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '14px',
          fontWeight: 500,
        }}
      >
        <span>📜 Query History</span>
        <span>{isOpen ? '▼' : '▶'}</span>
      </button>

      {isOpen && (
        <div
          className="sidebar-content"
          style={
            {
              border: '1px solid #e5e7eb',
              borderTop: 'none',
              borderRadius: '0 0 6px 6px',
              maxHeight: '400px',
              overflowY: 'auto',
              backgroundColor: '#fafafa',
            }
          }
        >
          <div
            style={
              {
                padding: '8px 12px',
                borderBottom: '1px solid #e5e7eb',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }
            }
          >
            <h3
              style={
                {
                  margin: 0,
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#374151',
                }
              }
            >
              Recent Queries
            </h3>
            {history.length > 0 && (
              <span
                style={{
                  fontSize: '12px',
                  color: '#6b7280',
                }}
              >
                {history.length} {history.length === 1 ? 'query' : 'queries'}
              </span>
            )}
          </div>

          {isLoading ? (
            <div
              style={
                {
                  padding: '20px',
                  textAlign: 'center',
                  color: '#6b7280',
                  fontSize: '14px',
                }
              }
            >
              Loading history...
            </div>
          ) : history.length === 0 ? (
            <div
              style={
                {
                  padding: '20px',
                  textAlign: 'center',
                  color: '#9ca3af',
                  fontSize: '14px',
                }
              }
            >
              No queries executed yet.
            </div>
          ) : (
            <ul
              className="history-list"
              style={
                {
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                }
              }
            >
              {history.map((entry) => (
                <li
                  key={entry.id}
                  className="history-entry"
                  onClick={() => onReRunQuery(entry.queryText)}
                  style={{
                    padding: '10px 12px',
                    borderBottom: '1px solid #f3f4f6',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f3f4f6';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <div
                    className="query-snippet"
                    style={{
                      fontSize: '13px',
                      color: '#1f2937',
                      fontFamily: 'monospace',
                      wordBreak: 'break-word',
                      lineHeight: '1.4',
                    }}
                  >
                    {truncateQuery(entry.queryText)}
                  </div>
                  <div
                    className="query-time"
                    style={{
                      fontSize: '12px',
                      color: '#6b7280',
                      marginTop: '4px',
                    }}
                  >
                    {formatTime(entry.executedAt)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
