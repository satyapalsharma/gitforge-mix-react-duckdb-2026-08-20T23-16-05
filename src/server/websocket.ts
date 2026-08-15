import { WebSocket, WebSocketServer } from "ws";
import { http } from "http";
import { AuthService } from "@/api/auth";
import { getDatabase } from "@/config/database";

export interface Client {
  userId: string;
  userName: string;
  socket: WebSocket;
}

export interface CursorMessage {
  type: "cursor";
  notebookId: string;
  userId: string;
  userName: string;
  position: {
    line: number;
    ch: number;
  };
}

export interface PresenceMessage {
  type: "presence";
  notebookId: string;
  users: Array<{
    userId: string;
    userName: string;
  }>;
}

export interface JoinMessage {
  type: "join";
  notebookId: string;
  userId: string;
  userName: string;
}

export interface LeaveMessage {
  type: "leave";
  notebookId: string;
  userId: string;
}

export type ClientMessage = JoinMessage | CursorMessage | LeaveMessage;

const notebooks = new Map<string, Set<Client>>();

function getNotebookClients(notebookId: string): Set<Client> {
  if (!notebooks.has(notebookId)) {
    notebooks.set(notebookId, new Set());
  }
  return notebooks.get(notebookId)!;
}

function broadcastToNotebook(
  notebookId: string,
  data: CursorMessage | PresenceMessage,
  excludeClient?: Client
): void {
  const clients = getNotebookClients(notebookId);
  const message = JSON.stringify(data);

  for (const client of clients) {
    if (client !== excludeClient && client.socket.readyState === WebSocket.OPEN) {
      client.socket.send(message);
    }
  }
}

function broadcastPresence(notebookId: string): void {
  const clients = getNotebookClients(notebookId);
  const users = Array.from(clients).map((c) => ({
    userId: c.userId,
    userName: c.userName,
  }));

  const presenceMessage: PresenceMessage = {
    type: "presence",
    notebookId,
    users,
  };

  const message = JSON.stringify(presenceMessage);
  for (const client of clients) {
    if (client.socket.readyState === WebSocket.OPEN) {
      client.socket.send(message);
    }
  }
}

function removeClient(client: Client): void {
  for (const [notebookId, clients] of notebooks.entries()) {
    if (clients.has(client)) {
      clients.delete(client);
      if (clients.size === 0) {
        notebooks.delete(notebookId);
      } else {
        broadcastPresence(notebookId);
      }
      break;
    }
  }
}

export function setupWebSocketServer(server: http.Server): void {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws: WebSocket, req: http.IncomingMessage) => {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const notebookId = url.searchParams.get("notebookId");
    const token = url.searchParams.get("token");
    const userId = url.searchParams.get("userId");
    const userName = url.searchParams.get("userName") || "Anonymous";

    if (!notebookId || !token) {
      ws.close(1008, "Missing notebookId or token");
      return;
    }

    // Verify the user token using Better Auth's session validation
    const session = AuthService.validateSession(token);
    if (!session) {
      ws.close(1008, "Invalid or expired token");
      return;
    }

    // Use the authenticated user ID from the session, fall back to query param
    const authenticatedUserId = session.user.id;

    const client: Client = {
      userId: authenticatedUserId,
      userName,
      socket: ws,
    };

    const clients = getNotebookClients(notebookId);
    clients.add(client);

    // Send presence update to all clients in the notebook
    broadcastPresence(notebookId);

    ws.on("message", (data: WebSocket.RawData) => {
      try {
        const message: ClientMessage = JSON.parse(data.toString());

        switch (message.type) {
          case "join": {
            const joinClients = getNotebookClients(message.notebookId);
            const existing = Array.from(joinClients).find(
              (c) => c.userId === message.userId
            );

            if (!existing) {
              const joinClient: Client = {
                userId: message.userId,
                userName: message.userName,
                socket: ws,
              };
              joinClients.add(joinClient);
              broadcastPresence(message.notebookId);
            }
            break;
          }

          case "cursor": {
            if (message.notebookId === notebookId) {
              const cursorMessage: CursorMessage = {
                type: "cursor",
                notebookId: message.notebookId,
                userId: message.userId,
                userName: message.userName,
                position: message.position,
              };
              broadcastToNotebook(message.notebookId, cursorMessage, client);
            }
            break;
          }

          case "leave": {
            const leaveClient = Array.from(getNotebookClients(message.notebookId)).find(
              (c) => c.userId === message.userId && c.socket === ws
            );

            if (leaveClient) {
              removeClient(leaveClient);
            }
            break;
          }

          default:
            console.warn("Unknown message type:", (message as any).type);
        }
      } catch (error) {
        console.error("Failed to parse WebSocket message:", error);
      }
    });

    ws.on("close", () => {
      removeClient(client);
    });

    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
      removeClient(client);
    });
  });

  console.log("WebSocket server initialized");
}
