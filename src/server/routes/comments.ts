import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { getDatabase } from "@/config/database";
import { v4 as uuidv4 } from "uuid";
import { getAuthUser } from "@/api/middleware/auth";
import { BadRequestError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";

const router = Router();

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Comment {
  id: string;
  notebookId: string;
  queryId: string | null;
  parentId: string | null;
  content: string;
  createdBy: string;
  createdAt: string;
  authorName?: string;
  authorEmail?: string;
  replies?: Comment[];
}

// ---------------------------------------------------------------------------
// Mock Email Service
// ---------------------------------------------------------------------------

interface EmailMessage {
  to: string;
  subject: string;
  body: string;
}

class MockEmailService {
  private static instance: MockEmailService;
  private queue: EmailMessage[] = [];

  private constructor() {}

  static getInstance(): MockEmailService {
    if (!MockEmailService.instance) {
      MockEmailService.instance = new MockEmailService();
    }
    return MockEmailService.instance;
  }

  async sendEmail(to: string, subject: string, body: string): Promise<void> {
    const message: EmailMessage = { to, subject, body };
    this.queue.push(message);
    logger.info(`[MockEmail] To: ${to}, Subject: ${subject}`);
    console.log(`[Mock Email Service] Sending email to ${to}: ${subject}`);
  }

  getQueue(): EmailMessage[] {
    return [...this.queue];
  }

  clearQueue(): void {
    this.queue = [];
  }
}

export const emailService = MockEmailService.getInstance();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function checkNotebookAccess(
  notebookId: string,
  userId: string | null
): { canAccess: boolean; isOwner: boolean } {
  const db = getDatabase();
  const stmt = db.prepare("SELECT owner_id, is_public FROM notebooks WHERE id = ?");
  const row = stmt.get(notebookId) as
    | { owner_id: string; is_public: boolean }
    | undefined;
  stmt.close();

  if (!row) {
    return { canAccess: false, isOwner: false };
  }

  const isOwner = row.owner_id === userId;
  if (isOwner) {
    return { canAccess: true, isOwner: true };
  }

  if (row.is_public) {
    return { canAccess: true, isOwner: false };
  }

  if (!userId) {
    return { canAccess: false, isOwner: false };
  }

  const inviteStmt = db.prepare(
    "SELECT id FROM notebook_invites WHERE notebook_id = ? AND user_id = ?"
  );
  const invite = inviteStmt.get(notebookId, userId);
  inviteStmt.close();

  return { canAccess: !!invite, isOwner: false };
}

function buildCommentTree(comments: Comment[]): Comment[] {
  const map = new Map<string, Comment>();
  const roots: Comment[] = [];

  for (const comment of comments) {
    map.set(comment.id, { ...comment, replies: [] });
  }

  for (const comment of comments) {
    const node = map.get(comment.id)!;
    if (comment.parentId && map.has(comment.parentId)) {
      const parent = map.get(comment.parentId)!;
      parent.replies = parent.replies || [];
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function extractMentions(content: string): string[] {
  const mentionRegex = /@(\w+)/g;
  const mentions: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = mentionRegex.exec(content)) !== null) {
    mentions.push(match[1]);
  }

  return mentions;
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * GET /api/notebooks/:id/comments
 * List all comments for a notebook (including threaded structure)
 */
router.get("/notebooks/:id/comments", async (req: Request, res: Response) => {
  try {
    const user = getAuthUser(req);
    const { id: notebookId } = req.params;

    const access = checkNotebookAccess(notebookId, user.id);
    if (!access.canAccess) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const db = getDatabase();

    const stmt = db.prepare(
      "SELECT id, notebook_id, query_id, parent_id, content, created_by, created_at FROM comments WHERE notebook_id = ? ORDER BY created_at ASC"
    );
    const rows = stmt.all(notebookId) as any[];
    stmt.close();

    if (rows.length === 0) {
      return res.json({ comments: [] });
    }

    // Collect unique author IDs
    const authorIds = [...new Set(rows.map((r) => r.created_by))];
    const authorMap = new Map<string, { name: string; email: string }>();

    for (const authorId of authorIds) {
      const userStmt = db.prepare("SELECT name, email FROM users WHERE id = ?");
      const userRow = userStmt.get(authorId) as
        | { name: string; email: string }
        | undefined;
      userStmt.close();

      if (userRow) {
        authorMap.set(authorId, { name: userRow.name, email: userRow.email });
      }
    }

    const comments: Comment[] = rows.map((row) => ({
      id: row.id,
      notebookId: row.notebook_id,
      queryId: row.query_id,
      parentId: row.parent_id,
      content: row.content,
      createdBy: row.created_by,
      createdAt: row.created_at,
      authorName: authorMap.get(row.created_by)?.name,
      authorEmail: authorMap.get(row.created_by)?.email,
    }));

    const threadedComments = buildCommentTree(comments);

    res.json({ comments: threadedComments });
  } catch (error) {
    console.error("Error fetching comments:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/notebooks/:id/comments
 * Create a comment (body: { queryId, parentId, content })
 * Parses @mentions and sends email notifications
 */
router.post("/notebooks/:id/comments", async (req: Request, res: Response) => {
  try {
    const user = getAuthUser(req);
    const { id: notebookId } = req.params;

    const access = checkNotebookAccess(notebookId, user.id);
    if (!access.canAccess) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const schema = z.object({
      queryId: z.string().optional(),
      parentId: z.string().optional(),
      content: z.string().min(1, "Comment content is required"),
    });

    const { queryId, parentId, content } = schema.parse(req.body);

    // If parentId is provided, verify it exists and belongs to the same notebook
    if (parentId) {
      const parentStmt = getDatabase().prepare(
        "SELECT id, notebook_id FROM comments WHERE id = ?"
      );
      const parentRow = parentStmt.get(parentId) as
        | { id: string; notebook_id: string }
        | undefined;
      parentStmt.close();

      if (!parentRow) {
        return res.status(404).json({ error: "Parent comment not found" });
      }

      if (parentRow.notebook_id !== notebookId) {
        return res
          .status(400)
          .json({ error: "Parent comment does not belong to this notebook" });
      }
    }

    const db = getDatabase();
    const commentId = uuidv4();
    const createdAt = new Date().toISOString();

    const stmt = db.prepare(
      "INSERT INTO comments (id, notebook_id, query_id, parent_id, content, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    stmt.run(commentId, notebookId, queryId || null, parentId || null, content, user.id, createdAt);
    stmt.close();

    // Fetch the created comment with author info
    const newStmt = db.prepare(
      "SELECT id, notebook_id, query_id, parent_id, content, created_by, created_at FROM comments WHERE id = ?"
    );
    const row = newStmt.get(commentId) as any;
    newStmt.close();

    const authorStmt = db.prepare("SELECT name, email FROM users WHERE id = ?");
    const authorRow = authorStmt.get(user.id) as
      | { name: string; email: string }
      | undefined;
    authorStmt.close();

    const comment: Comment = {
      id: row.id,
      notebookId: row.notebook_id,
      queryId: row.query_id,
      parentId: row.parent_id,
      content: row.content,
      createdBy: row.created_by,
      createdAt: row.created_at,
      authorName: authorRow?.name,
      authorEmail: authorRow?.email,
    };

    // Parse @mentions and send email notifications
    const mentions = extractMentions(content);

    if (mentions.length > 0) {
      for (const mention of mentions) {
        const userStmt = db.prepare(
          "SELECT id, name, email FROM users WHERE name = ? OR displayName = ?"
        );
        const mentionedUser = userStmt.get(mention, mention) as
          | { id: string; name: string; email: string }
          | undefined;
        userStmt.close();

        if (mentionedUser && mentionedUser.email) {
          // Don't notify the comment author about their own mention
          if (mentionedUser.id !== user.id) {
            try {
              await emailService.sendEmail(
                mentionedUser.email,
                "You were mentioned in a comment",
                `Hi ${mentionedUser.name},\n\nYou were mentioned in a comment on notebook ${notebookId}.\n\nComment: "${content}"\n\nBy: ${authorRow?.name || "Unknown"}\n\nView the notebook to respond.`
              );
            } catch (emailError) {
              logger.error(
                `Failed to send mention email to ${mentionedUser.email}:`,
                emailError
              );
            }
          }
        }
      }
    }

    res.status(201).json(comment);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: `Validation failed: ${error.errors.map((e) => e.message).join(", ")}`,
      });
    }
    console.error("Error creating comment:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * DELETE /api/comments/:id
 * Delete a comment (only by author or notebook owner)
 */
router.delete("/comments/:id", async (req: Request, res: Response) => {
  try {
    const user = getAuthUser(req);
    const { id: commentId } = req.params;

    const db = getDatabase();

    // Fetch the comment
    const stmt = db.prepare(
      "SELECT id, notebook_id, created_by FROM comments WHERE id = ?"
    );
    const row = stmt.get(commentId) as
      | { id: string; notebook_id: string; created_by: string }
      | undefined;
    stmt.close();

    if (!row) {
      return res.status(404).json({ error: "Comment not found" });
    }

    // Check if user is the comment author or notebook owner
    const isAuthor = row.created_by === user.id;

    const notebookStmt = db.prepare(
      "SELECT owner_id FROM notebooks WHERE id = ?"
    );
    const notebookRow = notebookStmt.get(row.notebook_id) as
      | { owner_id: string }
      | undefined;
    notebookStmt.close();

    const isOwner = notebookRow?.owner_id === user.id;

    if (!isAuthor && !isOwner) {
      return res
        .status(403)
        .json({ error: "Not authorized to delete this comment" });
    }

    const deleteStmt = db.prepare("DELETE FROM comments WHERE id = ?");
    deleteStmt.run(commentId);
    deleteStmt.close();

    res.status(204).send();
  } catch (error) {
    console.error("Error deleting comment:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
