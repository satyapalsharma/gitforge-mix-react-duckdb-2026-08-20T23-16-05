import { useMemo } from "react";
import type { CursorData, ActiveUser } from "@/hooks/useCollaboration";

// ── Color palette ────────────────────────────────────────────────────────────

const CURSOR_COLORS = [
  "#ef4444", // red
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#06b6d4", // cyan
  "#3b82f6", // blue
  "#6366f1", // indigo
  "#a855f7", // purple
  "#ec4899", // pink
  "#14b8a6", // teal
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

export function getColorForUserId(userId: string): string {
  const index = hashString(userId) % CURSOR_COLORS.length;
  return CURSOR_COLORS[index];
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: "none",
    zIndex: 9999,
    overflow: "hidden",
  },
  cursorIndicator: {
    position: "absolute",
    display: "flex",
    alignItems: "center",
    gap: "4px",
    pointerEvents: "none",
    transition: "left 0.08s linear, top 0.08s linear",
    whiteSpace: "nowrap",
  },
  cursorDot: {
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    flexShrink: 0,
    boxShadow: "0 0 0 2px rgba(255,255,255,0.9), 0 1px 3px rgba(0,0,0,0.3)",
  },
  cursorLabel: {
    fontSize: "11px",
    fontWeight: 600,
    lineHeight: "16px",
    padding: "1px 6px",
    borderRadius: "4px",
    color: "#ffffff",
    boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
    maxWidth: "150px",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  panel: {
    position: "fixed",
    bottom: "24px",
    right: "24px",
    backgroundColor: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
    padding: "12px 16px",
    zIndex: 10000,
    pointerEvents: "auto",
    minWidth: "180px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  panelTitle: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#6b7280",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    margin: "0 0 8px 0",
  },
  userItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "4px 0",
    fontSize: "13px",
    color: "#374151",
  },
  userColorDot: {
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  userName: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
};

// ── Component ────────────────────────────────────────────────────────────────

interface CollaboratorCursorsProps {
  cursors: Record<string, CursorData>;
  activeUsers: ActiveUser[];
}

export function CollaboratorCursors({ cursors, activeUsers }: CollaboratorCursorsProps) {
  const cursorEntries = useMemo(
    () => Object.entries(cursors),
    [cursors]
  );

  return (
    <>
      {/* Cursor indicators are rendered by the parent inside the editor overlay */}

      {/* Collaborators panel */}
      <div style={styles.panel} aria-label="Collaborators">
        <p style={styles.panelTitle}>Collaborators ({activeUsers.length})</p>
        {activeUsers.length === 0 ? (
          <p style={{ fontSize: "12px", color: "#9ca3af", margin: 0 }}>
            No other users online
          </p>
        ) : (
          activeUsers.map((user) => (
            <div key={user.userId} style={styles.userItem}>
              <span
                style={{ ...styles.userColorDot, backgroundColor: user.color }}
                aria-hidden="true"
              />
              <span style={styles.userName} title={user.userName}>
                {user.userName}
              </span>
            </div>
          ))
        )}
      </div>
    </>
  );
}

// ── Cursor indicator sub-component ───────────────────────────────────────────

interface CursorIndicatorProps {
  x: number;
  y: number;
  userName: string;
  color: string;
}

export function CursorIndicator({ x, y, userName, color }: CursorIndicatorProps) {
  return (
    <div
      style={{ ...styles.cursorIndicator, left: x, top: y }}
      aria-hidden="true"
    >
      <span style={{ ...styles.cursorDot, backgroundColor: color }} />
      <span style={{ ...styles.cursorLabel, backgroundColor: color }}>
        {userName}
      </span>
    </div>
  );
}

// ── Editor overlay wrapper ───────────────────────────────────────────────────

interface CursorOverlayProps {
  children: React.ReactNode;
  cursors: Record<string, CursorData>;
}

export function CursorOverlay({ children, cursors }: CursorOverlayProps) {
  const cursorEntries = Object.entries(cursors);

  return (
    <div style={styles.overlay} aria-hidden="true">
      {children}
      {cursorEntries.map(([userId, data]) => (
        <CursorIndicator
          key={userId}
          x={data.x}
          y={data.y}
          userName={data.userName}
          color={data.color}
        />
      ))}
    </div>
  );
}
