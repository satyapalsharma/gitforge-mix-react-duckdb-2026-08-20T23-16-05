import { useState, useEffect, useCallback } from 'react';
import { api } from '@/api/client';

export interface ScheduledQuery {
  id: string;
  notebookId: string;
  query: string;
  interval: 'hourly' | 'daily';
  nextRunAt: string;
  lastRunAt: string | null;
  status: 'active' | 'paused' | 'failed';
  createdBy: string;
  createdAt: string;
}

interface ScheduleManagerProps {
  notebookId: string;
  currentQuery: string;
}

const ScheduleManager: React.FC<ScheduleManagerProps> = ({ notebookId, currentQuery }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [schedules, setSchedules] = useState<ScheduledQuery[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [query, setQuery] = useState(currentQuery);
  const [interval, setInterval] = useState<'hourly' | 'daily'>('daily');

  const fetchSchedules = useCallback(async () => {
    if (!notebookId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.listSchedules(notebookId);
      setSchedules(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load schedules');
    } finally {
      setIsLoading(false);
    }
  }, [notebookId]);

  useEffect(() => {
    if (isOpen) {
      fetchSchedules();
    }
  }, [isOpen, fetchSchedules]);

  useEffect(() => {
    setQuery(currentQuery);
  }, [currentQuery]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const newSchedule = await api.createSchedule(notebookId, {
        query: query.trim(),
        interval,
      });
      setSchedules((prev) => [...prev, newSchedule]);
      setQuery('');
      setInterval('daily');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create schedule');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (scheduleId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active';
    try {
      const updated = await api.updateSchedule(scheduleId, { status: newStatus });
      setSchedules((prev) =>
        prev.map((s) => (s.id === scheduleId ? updated : s))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update schedule');
    }
  };

  const handleDelete = async (scheduleId: string) => {
    if (!window.confirm('Delete this scheduled query?')) return;
    try {
      await api.deleteSchedule(scheduleId);
      setSchedules((prev) => prev.filter((s) => s.id !== scheduleId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete schedule');
    }
  };

  const formatNextRun = (iso: string) => {
    const date = new Date(iso);
    return date.toLocaleString();
  };

  const formatCreated = (iso: string) => {
    const date = new Date(iso);
    return date.toLocaleDateString();
  };

  return (
    <div style={styles.container}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          ...styles.toggleButton,
          ...(isOpen ? styles.toggleButtonActive : {}),
        }}
        title="Manage scheduled queries"
      >
        ⏰ Scheduled Queries
      </button>

      {isOpen && (
        <div style={styles.panel}>
          <div style={styles.header}>
            <h3 style={styles.title}>Scheduled Queries</h3>
            <button onClick={() => setIsOpen(false)} style={styles.closeButton}>
              ✕
            </button>
          </div>

          {error && (
            <div style={styles.errorBox}>
              <span>{error}</span>
              <button onClick={() => setError(null)} style={styles.errorDismiss}>
                ✕
              </button>
            </div>
          )}

          <form onSubmit={handleCreate} style={styles.form}>
            <label style={styles.label}>
              SQL Query
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="SELECT * FROM ..."
                rows={3}
                style={styles.textarea}
              />
            </label>

            <div style={styles.formRow}>
              <label style={styles.label}>
                Interval
                <select
                  value={interval}
                  onChange={(e) => setInterval(e.target.value as 'hourly' | 'daily')}
                  style={styles.select}
                >
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                </select>
              </label>

              <button
                type="submit"
                disabled={isSubmitting || !query.trim()}
                style={{
                  ...styles.submitButton,
                  ...(isSubmitting || !query.trim() ? styles.buttonDisabled : {}),
                }}
              >
                {isSubmitting ? 'Creating...' : 'Create Schedule'}
              </button>
            </div>
          </form>

          <div style={styles.divider} />

          {isLoading ? (
            <div style={styles.loadingBox}>
              <p>Loading schedules...</p>
            </div>
          ) : schedules.length === 0 ? (
            <div style={styles.emptyBox}>
              <p>No scheduled queries yet.</p>
              <p style={styles.emptyHint}>Create one above to run this query on a schedule.</p>
            </div>
          ) : (
            <div style={styles.scheduleList}>
              {schedules.map((schedule) => (
                <div key={schedule.id} style={styles.scheduleItem}>
                  <div style={styles.scheduleHeader}>
                    <span
                      style={{
                        ...styles.statusBadge,
                        ...(schedule.status === 'active'
                          ? styles.statusActive
                          : schedule.status === 'paused'
                          ? styles.statusPaused
                          : styles.statusFailed),
                      }}
                    >
                      {schedule.status}
                    </span>
                    <span style={styles.intervalBadge}>{schedule.interval}</span>
                  </div>

                  <pre style={styles.queryPreview}>{schedule.query}</pre>

                  <div style={styles.scheduleMeta}>
                    <span>Next run: {formatNextRun(schedule.nextRunAt)}</span>
                    {schedule.lastRunAt && (
                      <span>Last run: {formatNextRun(schedule.lastRunAt)}</span>
                    )}
                    <span>Created: {formatCreated(schedule.createdAt)}</span>
                  </div>

                  <div style={styles.scheduleActions}>
                    <button
                      onClick={() => handleToggleStatus(schedule.id, schedule.status)}
                      style={styles.actionButton}
                      title={schedule.status === 'active' ? 'Pause' : 'Resume'}
                    >
                      {schedule.status === 'active' ? '⏸ Pause' : '▶ Resume'}
                    </button>
                    <button
                      onClick={() => handleDelete(schedule.id)}
                      style={styles.deleteButton}
                      title="Delete"
                    >
                      🗑 Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
    display: 'inline-block',
  },
  toggleButton: {
    padding: '10px 20px',
    fontSize: '14px',
    fontWeight: 500,
    color: '#374151',
    backgroundColor: '#f3f4f6',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background-color 0.2s',
  },
  toggleButtonActive: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
    color: '#1e40af',
  },
  panel: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: '8px',
    width: '480px',
    maxWidth: 'calc(100vw - 48px)',
    maxHeight: '70vh',
    overflowY: 'auto',
    backgroundColor: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '12px',
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)',
    zIndex: 100,
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: '18px',
    fontWeight: 600,
    color: '#111827',
    margin: 0,
  },
  closeButton: {
    background: 'none',
    border: 'none',
    fontSize: '16px',
    cursor: 'pointer',
    color: '#6b7280',
    padding: '4px 8px',
  },
  errorBox: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 14px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    color: '#dc2626',
    fontSize: '13px',
  },
  errorDismiss: {
    background: 'none',
    border: 'none',
    color: '#dc2626',
    cursor: 'pointer',
    fontSize: '14px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '13px',
    fontWeight: 500,
    color: '#374151',
  },
  textarea: {
    width: '100%',
    padding: '10px 12px',
    fontSize: '13px',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    lineHeight: 1.5,
    color: '#374151',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    resize: 'vertical',
    boxSizing: 'border-box',
    outline: 'none',
  },
  formRow: {
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-end',
  },
  select: {
    padding: '10px 12px',
    fontSize: '14px',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    minWidth: '140px',
  },
  submitButton: {
    padding: '10px 20px',
    fontSize: '14px',
    fontWeight: 500,
    color: '#ffffff',
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  buttonDisabled: {
    backgroundColor: '#93c5fd',
    cursor: 'not-allowed',
  },
  divider: {
    height: '1px',
    backgroundColor: '#e5e7eb',
    margin: '4px 0',
  },
  loadingBox: {
    textAlign: 'center',
    padding: '24px',
    color: '#6b7280',
    fontSize: '14px',
  },
  emptyBox: {
    textAlign: 'center',
    padding: '24px',
    color: '#9ca3af',
    fontSize: '14px',
  },
  emptyHint: {
    fontSize: '12px',
    marginTop: '4px',
  },
  scheduleList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  scheduleItem: {
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    padding: '14px',
    backgroundColor: '#f9fafb',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  scheduleHeader: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
  },
  statusBadge: {
    fontSize: '11px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  statusActive: {
    backgroundColor: '#d1fae5',
    color: '#065f46',
  },
  statusPaused: {
    backgroundColor: '#fef3c7',
    color: '#92400e',
  },
  statusFailed: {
    backgroundColor: '#fee2e2',
    color: '#991b1b',
  },
  intervalBadge: {
    fontSize: '11px',
    fontWeight: 500,
    color: '#4b5563',
    backgroundColor: '#e5e7eb',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  queryPreview: {
    margin: 0,
    padding: '10px',
    backgroundColor: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    fontSize: '12px',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    color: '#374151',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    maxHeight: '120px',
    overflowY: 'auto',
  },
  scheduleMeta: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '12px',
    fontSize: '12px',
    color: '#6b7280',
  },
  scheduleActions: {
    display: 'flex',
    gap: '8px',
  },
  actionButton: {
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 500,
    color: '#2563eb',
    backgroundColor: '#ffffff',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  deleteButton: {
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 500,
    color: '#dc2626',
    backgroundColor: '#ffffff',
    border: '1px solid #fecaca',
    borderRadius: '6px',
    cursor: 'pointer',
  },
};

export default ScheduleManager;
