import type { APIRoute } from "@/types";
import { NotebookService } from "@/services/notebook.service";
import { toggleFavorite } from "@/lib/notebooks";
import { NotFoundError, BadRequestError, UnauthorizedError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { getCurrentUser } from "@/services/auth.service";

/**
 * PATCH /api/notebooks/:id/favorite
 * Toggles the favorite status of a notebook.
 */
export const patchFavorite: APIRoute = async (request, context) => {
  try {
    const user = getCurrentUser(request);
    if (!user) {
      throw new UnauthorizedError("You must be logged in to favorite a notebook");
    }

    const notebookId = context.params?.id;
    if (!notebookId) {
      throw new BadRequestError("Notebook ID is required");
    }

    // Verify notebook exists and user has access
    const notebook = NotebookService.getNotebook(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    // Only owner or team members can favorite
    const isOwner = notebook.ownerId === user.id;
    const isTeamMember = notebook.teamId
      ? NotebookService.isTeamMember(notebook.teamId, user.id)
      : false;

    if (!isOwner && !isTeamMember) {
      throw new UnauthorizedError("You do not have access to this notebook");
    }

    const updated = await toggleFavorite(notebookId);

    return {
      status: 200,
      body: { data: updated },
    };
  } catch (error) {
    logger.error("PATCH /api/notebooks/:id/favorite failed", { error });
    throw error;
  }
};
