import { useEffect, useRef, useState, useCallback } from "react";

// ── WebSocket message types ──────────────────────────────────────────────────

export interface CursorMessage {
  type: "cursor";
  userId: string;
  x: number;
  y: number;
  userName: string;
  color: string;
}

export interface PresenceMessage {
  type: "presence";
  users: Array<{
    userId: string;
    userName: string;
    color: string;
  }>;
}

export interface JoinMessage {
  type: "join";
  notebookId: string;
  userId: string;
}

export interface LeaveMessage {
  type: "leave";
  notebookId: string;
  userId: string;
}

export interface CursorUpdateMessage {
  type: "cursor_update";
  notebookId: string;
  userId: string;
  x: number;
  y: number;
}

export type ServerMessage = CursorMessage | PresenceMessage;

export interface CursorData {
  x: number;
  y: number;
  userName: string;
  color: string;
}

export interface ActiveUser {
  userId: string;
  userName: string;
  color: string;
}

export interface UseCollaborationResult {
  cursors: Record<string, CursorData>;
  activeUsers: ActiveUser[];
  sendCursor: (x: number, y: number) => void;
  isConnected: boolean;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getWebSocketUrl(notebookId: string, userId: string): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const host = window.location.host;
  return `${protocol}//${host}/ws?notebookId=${encodeURIComponent(notebookId)}&userId=${encodeURIComponent(userId)}`;
}

// Simple throttle: ensures `fn` is called at most once per `delay` ms.
function throttle<T extends (...args: unknown[]) => void>(
  fn: T,
  delay: number
): T {
  let lastCall = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  return ((...args: unknown[]) => {
    const now = Date.now();
    const remaining = delay - (now - lastCall);

    if (remaining <= 0) {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      lastCall = now;
      fn(...args);
    } else if (!timer) {
      timer = setTimeout(() => {
        lastCall = Date.now();
        timer = null;
        fn(...args);
      }, remaining);
    }
  }) as T;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useCollaboration(
  notebookId: string,
  userId: string
): UseCollaborationResult {
  const [cursors, setCursors] = useState<Record<string, CursorData>>({});
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const throttledSendRef = useRef<((x: number, y: number) => void) | null>(null);

  // Stable reference to the latest state so the throttled closure always
  // reads current values without re-creating the throttle wrapper.
  const notebookIdRef = useRef(notebookId);
  const userIdRef = useRef(userId);
  notebookIdRef.current = notebookId;
  userIdRef.current = userId;

  // Build the throttled sendCursor once per WebSocket lifecycle.
  const buildThrottledSender = useCallback(
    (ws: WebSocket) => {
      const send = (x: number, y: number) => {
        if (ws.readyState === WebSocket.OPEN) {
          const payload: CursorUpdateMessage = {
            type: "cursor_update",
            notebookId: notebookIdRef.current,
            userId: userIdRef.current,
            x,
            y,
          };
          ws.send(JSON.stringify(payload));
        }
      };
      return throttle(send, 50);
    },
    []
  );

  useEffect(() => {
    if (!notebookId || !userId) return;

    const url = getWebSocketUrl(notebookId, userId);
    const ws = new WebSocket(url);
    wsRef.current = ws;

    const handleOpen = () => {
      setIsConnected(true);
      // Announce presence immediately after the connection is open.
      const joinPayload: JoinMessage = {
        type: "join",
        notebookId,
        userId,
      };
      ws.send(JSON.stringify(joinPayload));
    };

    const handleMessage = (event: MessageEvent) => {
      try {
        const data: ServerMessage = JSON.parse(event.data);

        switch (data.type) {
          case "cursor": {
            setCursors((prev) => ({
              ...prev,
              [data.userId]: {
                x: data.x,
                y: data.y,
                userName: data.userName,
                color: data.color,
              },
            }));
            break;
          }

          case "presence": {
            setActiveUsers(
              data.users.map((u) => ({
                userId: u.userId,
                userName: u.userName,
                color: u.color,
              }))
            );
            break;
          }

          default:
            break;
        }
      } catch {
        // Ignore malformed messages.
      }
    };

    const handleClose = () => {
      setIsConnected(false);
    };

    const handleError = () => {
      setIsConnected(false);
    };

    ws.addEventListener("open", handleOpen);
    ws.addEventListener("message", handleMessage);
    ws.addEventListener("close", handleClose);
    ws.addEventListener("error", handleError);

    // Build the throttled sender now that the socket exists.
    throttledSendRef.current = buildThrottledSender(ws);

    // ── Cleanup ────────────────────────────────────────────────────────────
    return () => {
      ws.removeEventListener("open", handleOpen);
      ws.removeEventListener("message", handleMessage);
      ws.removeEventListener("close", handleClose);
      ws.removeEventListener("error", handleError);

      // Tell the server we're leaving before closing.
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        const leavePayload: LeaveMessage = {
          type: "leave",
          notebookId,
          userId,
        };
        try {
          ws.send(JSON.stringify(leavePayload));
        } catch {
          // Connection may already be dead – ignore.
        }
      }

      ws.close();
      wsRef.current = null;
      throttledSendRef.current = null;
    };
  }, [notebookId, userId, buildThrottledSender]);

  // Public sendCursor – delegates to the throttled wrapper.
  const sendCursor = useCallback((x: number, y: number) => {
    if (throttledSendRef.current) {
      throttledSendRef.current(x, y);
    }
  }, []);

  return {
    cursors,
    activeUsers,
    sendCursor,
    isConnected,
  };
}
