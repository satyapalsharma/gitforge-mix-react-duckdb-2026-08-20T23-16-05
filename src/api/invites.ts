import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { InviteService } from "@/services/invite.service";
import { getAuthUser } from "@/middleware/auth";
import { sendInviteSchema, inviteResponseSchema } from "@/lib/validation";
import { BadRequestError, NotFoundError, ForbiddenError, ConflictError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { AuthenticatedRequest } from "@/api/profile";

const router = Router();

/**
 * POST /api/notebooks/:notebookId/invites
 * Send an invite to collaborate on a notebook
 * Body: { inviteeEmail: string, role: 'viewer' | 'editor' }
 */
router.post("/notebooks/:notebookId/invites", async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { notebookId } = req.params;

    const validated = sendInviteSchema.parse({
      ...req.body,
      notebookId,
    });

    const invite = InviteService.sendInvite(validated, user.id);

    const inviteLink = `${req.protocol}://${req.get("host")}/invites/${invite.id}/respond`;

    res.status(201).json({
      success: true,
      invite: {
        id: invite.id,
        notebookId: invite.notebookId,
        inviteeEmail: invite.inviteeEmail,
        role: invite.role,
        status: invite.status,
        createdAt: invite.createdAt,
        inviteLink,
      },
    });
  } catch (error) {
    if (
      error instanceof BadRequestError ||
      error instanceof NotFoundError ||
      error instanceof ForbiddenError ||
      error instanceof ConflictError
    ) {
      res.status(error.statusCode).json({ error: error.message });
    } else if (error instanceof z.ZodError) {
      res.status(400).json({ error: `Validation failed: ${error.errors.map((e) => e.message).join(", ")}` });
    } else {
      console.error("Error sending invite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

/**
 * GET /api/notebooks/:notebookId/invites
 * List all invites for a notebook (owner only)
 */
router.get("/notebooks/:notebookId/invites", async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { notebookId } = req.params;

    const invites = InviteService.getNotebookInvites(notebookId, user.id);

    res.json({
      success: true,
      invites: invites.map((inv) => ({
        id: inv.id,
        notebookId: inv.notebookId,
        inviteeEmail: inv.inviteeEmail,
        role: inv.role,
        status: inv.status,
        createdAt: inv.createdAt,
        updatedAt: inv.updatedAt,
      })),
    });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ForbiddenError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      console.error("Error listing invites:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

/**
 * GET /api/notebooks/:notebookId/collaborators
 * List accepted collaborators for a notebook (owner only)
 */
router.get("/notebooks/:notebookId/collaborators", async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { notebookId } = req.params;

    const collaborators = InviteService.getCollaborators(notebookId, user.id);

    res.json({
      success: true,
      collaborators: collaborators.map((inv) => ({
        id: inv.id,
        inviteeEmail: inv.inviteeEmail,
        inviteeId: inv.inviteeId,
        role: inv.role,
        status: inv.status,
        createdAt: inv.createdAt,
        updatedAt: inv.updatedAt,
      })),
    });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ForbiddenError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      console.error("Error listing collaborators:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

/**
 * DELETE /api/notebooks/:notebookId/invites/:inviteId
 * Revoke a pending invite (owner only)
 */
router.delete("/notebooks/:notebookId/invites/:inviteId", async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { notebookId, inviteId } = req.params;

    const invite = InviteService.getNotebookInvites(notebookId, user.id).find((i) => i.id === inviteId);
    if (!invite) {
      return res.status(404).json({ error: "Invite not found" });
    }

    const updated = InviteService.revokeInvite(inviteId, user.id);
    res.json({ success: true, invite: updated });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ForbiddenError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      console.error("Error revoking invite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

/**
 * DELETE /api/notebooks/:notebookId/collaborators/:userId
 * Remove a collaborator (owner only)
 */
router.delete("/notebooks/:notebookId/collaborators/:userId", async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { notebookId, userId: collaboratorId } = req.params;

    const updated = InviteService.removeCollaborator(notebookId, collaboratorId, user.id);
    res.json({ success: true, invite: updated });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ForbiddenError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      console.error("Error removing collaborator:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

/**
 * GET /api/invites/me
 * Get current user's pending invites
 */
router.get("/invites/me", async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const invites = InviteService.getMyInvites(user.id);

    res.json({
      success: true,
      invites: invites.map((inv) => ({
        id: inv.id,
        notebookId: inv.notebookId,
        inviterId: inv.inviterId,
        inviteeEmail: inv.inviteeEmail,
        role: inv.role,
        status: inv.status,
        createdAt: inv.createdAt,
        updatedAt: inv.updatedAt,
      })),
    });
  } catch (error) {
    if (error instanceof NotFoundError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      console.error("Error fetching user invites:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

/**
 * POST /api/invites/:inviteId/respond
 * Accept or decline an invite
 * Body: { accept: boolean }
 */
router.post("/invites/:inviteId/respond", async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = getAuthUser(req);
    const { inviteId } = req.params;

    const validated = inviteResponseSchema.parse(req.body);

    const invite = InviteService.respondToInvite(inviteId, user.id, validated);

    res.json({
      success: true,
      invite: {
        id: invite.id,
        notebookId: invite.notebookId,
        status: invite.status,
        role: invite.role,
        updatedAt: invite.updatedAt,
      },
    });
  } catch (error) {
    if (
      error instanceof BadRequestError ||
      error instanceof NotFoundError ||
      error instanceof ForbiddenError
    ) {
      res.status(error.statusCode).json({ error: error.message });
    } else if (error instanceof z.ZodError) {
      res.status(400).json({ error: `Validation failed: ${error.errors.map((e) => e.message).join(", ")}` });
    } else {
      console.error("Error responding to invite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

export default router;
