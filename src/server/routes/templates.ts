import { Router, Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { getDatabase } from "@/config/database";
import { AuthService } from "@/api/auth";
import { UnauthorizedError, ForbiddenError, NotFoundError, BadRequestError } from "@/lib/errors";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export interface Template {
  id: string;
  name: string;
  description: string | null;
  content: string;
  isPublic: boolean;
  createdBy: string;
  createdAt: string;
}

const router = Router();

function getAuthUser(req: AuthenticatedRequest): { id: string; email: string } {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing or invalid authorization token");
  }

  const token = authHeader.substring(7);
  const session = AuthService.validateSession(token);

  if (!session) {
    throw new UnauthorizedError("Invalid or expired session");
  }

  return { id: session.user.id, email: session.user.email };
}

function getNotebookCells(notebookId: string): Array<{
  id: string;
  sectionId: string | null;
  type: string;
  content: string;
  position: number;
}> {
  const db = getDatabase();
  const stmt = db.prepare(
    "SELECT id, section_id, type, content, position FROM cells WHERE notebook_id = ? ORDER BY position ASC"
  );
  const rows = stmt.all(notebookId) as Array<{
    id: string;
    section_id: string | null;
    type: string;
    content: string;
    position: number;
  }>;
  stmt.close();
  return rows.map((row) => ({
    id: row.id,
    sectionId: row.section_id,
    type: row.type,
    content: row.content,
    position: row.position,
  }));
}

function getNotebookSections(notebookId: string): Array<{
  id: string;
  name: string;
  position: number;
  isCollapsed: boolean;
}> {
  const db = getDatabase();
  const stmt = db.prepare(
    "SELECT id, name, position, is_collapsed FROM notebook_sections WHERE notebook_id = ? ORDER BY position ASC"
  );
  const rows = stmt.all(notebookId) as Array<{
    id: string;
    name: string;
    position: number;
    is_collapsed: number;
  }>;
  stmt.close();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    position: row.position,
    isCollapsed: row.is_collapsed === 1,
  }));
}

/**
 * POST /api/templates
 * Save the current notebook as a template.
 * Body: { name, description?, isPublic? }
 */
router.post("/templates", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = getAuthUser(req);
    const { notebookId } = req.body as { notebookId?: string };

    if (!notebookId) {
      return res.status(400).json({ error: "notebookId is required in request body" });
    }

    const db = getDatabase();

    // Verify the notebook exists and the user owns it
    const notebookStmt = db.prepare(
      "SELECT id, title, description, visibility, owner_id FROM notebooks WHERE id = ?"
    );
    const notebookRow = notebookStmt.get(notebookId) as
      | { id: string; title: string; description: string; visibility: string; owner_id: string }
      | undefined;
    notebookStmt.close();

    if (!notebookRow) {
      return res.status(404).json({ error: "Notebook not found" });
    }

    if (notebookRow.owner_id !== user.id) {
      return res.status(403).json({ error: "Not authorized to template this notebook" });
    }

    // Validate request body
    const schema = z.object({
      name: z.string().min(1, "Template name is required"),
      description: z.string().optional(),
      isPublic: z.boolean().default(false),
    });
    const { name, description, isPublic } = schema.parse(req.body);

    // Gather cells and sections
    const cells = getNotebookCells(notebookId);
    const sections = getNotebookSections(notebookId);

    // Build the template content payload
    const templateContent = JSON.stringify({
      notebook: {
        title: notebookRow.title,
        description: notebookRow.description,
        visibility: notebookRow.visibility,
      },
      cells,
      sections,
    });

    const templateId = uuidv4();
    const now = new Date().toISOString();

    const insertStmt = db.prepare(
      "INSERT INTO notebook_templates (id, name, description, content, is_public, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    insertStmt.run(templateId, name, description || null, templateContent, isPublic ? 1 : 0, user.id, now);
    insertStmt.close();

    const template: Template = {
      id: templateId,
      name,
      description: description || null,
      content: templateContent,
      isPublic: isPublic,
      createdBy: user.id,
      createdAt: now,
    };

    res.status(201).json(template);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0]?.message || "Validation error" });
    }
    if (
      error instanceof UnauthorizedError ||
      error instanceof ForbiddenError ||
      error instanceof NotFoundError
    ) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error creating template:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/templates
 * List public templates (and optionally the authenticated user's own private ones).
 */
router.get("/templates", async (req: AuthenticatedRequest, res: Response) => {
  try {
    let userId: string | null = null;

    try {
      const user = getAuthUser(req);
      userId = user.id;
    } catch {
      // Not authenticated — only public templates will be returned
    }

    const db = getDatabase();
    let templates: Template[];

    if (userId) {
      const stmt = db.prepare(
        "SELECT id, name, description, content, is_public, created_by, created_at FROM notebook_templates WHERE is_public = TRUE OR created_by = ? ORDER BY created_at DESC"
      );
      const rows = stmt.all(userId) as Array<{
        id: string;
        name: string;
        description: string | null;
        content: string;
        is_public: number;
        created_by: string;
        created_at: string;
      }>;
      stmt.close();
      templates = rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        content: row.content,
        isPublic: row.is_public === 1,
        createdBy: row.created_by,
        createdAt: row.created_at,
      }));
    } else {
      const stmt = db.prepare(
        "SELECT id, name, description, content, is_public, created_by, created_at FROM notebook_templates WHERE is_public = TRUE ORDER BY created_at DESC"
      );
      const rows = stmt.all() as Array<{
        id: string;
        name: string;
        description: string | null;
        content: string;
        is_public: number;
        created_by: string;
        created_at: string;
      }>;
      stmt.close();
      templates = rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        content: row.content,
        isPublic: row.is_public === 1,
        createdBy: row.created_by,
        createdAt: row.created_at,
      }));
    }

    res.json(templates);
  } catch (error) {
    console.error("Error listing templates:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/templates/:id
 * Get a single template by ID.
 * Public templates are accessible to all; private templates only to their creator.
 */
router.get("/templates/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDatabase();

    let userId: string | null = null;
    try {
      const user = getAuthUser(req);
      userId = user.id;
    } catch {
      // Not authenticated
    }

    const stmt = db.prepare(
      "SELECT id, name, description, content, is_public, created_by, created_at FROM notebook_templates WHERE id = ?"
    );
    const row = stmt.get(id) as
      | {
          id: string;
          name: string;
          description: string | null;
          content: string;
          is_public: number;
          created_by: string;
          created_at: string;
        }
      | undefined;
    stmt.close();

    if (!row) {
      return res.status(404).json({ error: "Template not found" });
    }

    // Check access: public templates are accessible to all; private only to creator
    if (row.is_public === 0 && row.created_by !== userId) {
      return res.status(403).json({ error: "Not authorized to view this template" });
    }

    const template: Template = {
      id: row.id,
      name: row.name,
      description: row.description,
      content: row.content,
      isPublic: row.is_public === 1,
      createdBy: row.created_by,
      createdAt: row.created_at,
    };

    res.json(template);
  } catch (error) {
    console.error("Error fetching template:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/templates/:id/instantiate
 * Create a new notebook from the template.
 * Body: { notebookName }
 * Copies the notebook metadata, cells, and sections from the template.
 */
router.post("/templates/:id/instantiate", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = getAuthUser(req);
    const { id } = req.params;

    const schema = z.object({
      notebookName: z.string().min(1, "notebookName is required"),
    });
    const { notebookName } = schema.parse(req.body);

    const db = getDatabase();

    // Fetch the template
    const templateStmt = db.prepare(
      "SELECT id, name, description, content, is_public, created_by, created_at FROM notebook_templates WHERE id = ?"
    );
    const templateRow = templateStmt.get(id) as
      | {
          id: string;
          name: string;
          description: string | null;
          content: string;
          is_public: number;
          created_by: string;
          created_at: string;
        }
      | undefined;
    templateStmt.close();

    if (!templateRow) {
      return res.status(404).json({ error: "Template not found" });
    }

    // Check access: public templates are accessible to all; private only to creator
    if (templateRow.is_public === 0 && templateRow.created_by !== user.id) {
      return res.status(403).json({ error: "Not authorized to use this template" });
    }

    // Parse the template content
    let parsedContent: {
      notebook: { title: string; description: string; visibility: string };
      cells: Array<{
        id: string;
        sectionId: string | null;
        type: string;
        content: string;
        position: number;
      }>;
      sections: Array<{
        id: string;
        name: string;
        position: number;
        isCollapsed: boolean;
      }>;
    };

    try {
      parsedContent = JSON.parse(templateRow.content);
    } catch {
      return res.status(500).json({ error: "Template content is corrupted" });
    }

    const now = new Date().toISOString();
    const newNotebookId = uuidv4();

    // Create the new notebook record
    const notebookInsert = db.prepare(
      "INSERT INTO notebooks (id, title, description, visibility, owner_id, team_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    notebookInsert.run(
      newNotebookId,
      notebookName,
      parsedContent.notebook.description || null,
      parsedContent.notebook.visibility || "private",
      user.id,
      null,
      now,
      now
    );
    notebookInsert.close();

    // Create sections for the new notebook
    if (parsedContent.sections && parsedContent.sections.length > 0) {
      const sectionInsert = db.prepare(
        "INSERT INTO notebook_sections (id, notebook_id, name, position, is_collapsed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      );
      for (const section of parsedContent.sections) {
        const sectionId = uuidv4();
        sectionInsert.run(
          sectionId,
          newNotebookId,
          section.name,
          section.position,
          section.isCollapsed ? 1 : 0,
          now,
          now
        );
      }
      sectionInsert.close();
    }

    // Create cells for the new notebook
    if (parsedContent.cells && parsedContent.cells.length > 0) {
      const cellInsert = db.prepare(
        "INSERT INTO cells (id, notebook_id, section_id, type, content, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      );
      for (const cell of parsedContent.cells) {
        const cellId = uuidv4();
        cellInsert.run(
          cellId,
          newNotebookId,
          cell.sectionId || null,
          cell.type,
          cell.content,
          cell.position,
          now,
          now
        );
      }
      cellInsert.close();
    }

    // Fetch the newly created notebook
    const newNotebookStmt = db.prepare("SELECT * FROM notebooks WHERE id = ?");
    const newNotebookRow = newNotebookStmt.get(newNotebookId) as
      | {
          id: string;
          title: string;
          description: string | null;
          visibility: string;
          owner_id: string;
          team_id: string | null;
          created_at: string;
          updated_at: string;
        }
      | undefined;
    newNotebookStmt.close();

    if (!newNotebookRow) {
      return res.status(500).json({ error: "Failed to create notebook from template" });
    }

    res.status(201).json({
      id: newNotebookRow.id,
      title: newNotebookRow.title,
      description: newNotebookRow.description,
      visibility: newNotebookRow.visibility,
      ownerId: newNotebookRow.owner_id,
      teamId: newNotebookRow.team_id,
      createdAt: newNotebookRow.created_at,
      updatedAt: newNotebookRow.updated_at,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0]?.message || "Validation error" });
    }
    if (
      error instanceof UnauthorizedError ||
      error instanceof ForbiddenError ||
      error instanceof NotFoundError
    ) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error instantiating template:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export const templatesRouter = router;
