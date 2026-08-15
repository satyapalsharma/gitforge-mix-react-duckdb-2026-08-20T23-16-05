import { InviteModel } from "@/models/Invite.model";
import { NotebookModel } from "@/models/Notebook.model";
import { UserModel } from "@/models/User.model";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { SendInviteInput, InviteResponseInput, NotebookInvite } from "@/types/invite";
import { generateId } from "@/lib/utils";

const inviteModel = new InviteModel();
const notebookModel = new NotebookModel();
const userModel = new UserModel();

export class InviteService {
  static sendInvite(input: SendInviteInput, inviterId: string): NotebookInvite {
    const notebook = notebookModel.findById(input.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== inviterId) {
      throw new ForbiddenError("Only the notebook owner can send invites");
    }

    const normalizedEmail = input.inviteeEmail.trim().toLowerCase();

    if (normalizedEmail === notebook.ownerId) {
      throw new BadRequestError("Cannot invite the notebook owner");
    }

    const existingPending = inviteModel
      .findByNotebook(input.notebookId)
      .find(
        (inv) =>
          inv.inviteeEmail === normalizedEmail && inv.status === "pending"
      );

    if (existingPending) {
      throw new ConflictError("An invite has already been sent to this email");
    }

    const existingAccepted = inviteModel
      .findByNotebook(input.notebookId)
      .find(
        (inv) =>
          inv.inviteeEmail === normalizedEmail && inv.status === "accepted"
      );

    if (existingAccepted) {
      throw new ConflictError("This user is already a collaborator on this notebook");
    }

    return inviteModel.create(input, inviterId);
  }

  static getNotebookInvites(notebookId: string, requesterId: string): NotebookInvite[] {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== requesterId) {
      throw new ForbiddenError("Only the notebook owner can view invites");
    }

    return inviteModel.findByNotebook(notebookId);
  }

  static getMyInvites(userId: string): NotebookInvite[] {
    const user = userModel.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    return inviteModel.findByInviteeEmail(user.email);
  }

  static respondToInvite(
    inviteId: string,
    userId: string,
    input: InviteResponseInput
  ): NotebookInvite {
    const invite = inviteModel.findById(inviteId);
    if (!invite) {
      throw new NotFoundError("Invite not found");
    }

    if (invite.status !== "pending") {
      throw new BadRequestError("This invite has already been responded to");
    }

    const user = userModel.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    const normalizedUserEmail = user.email.trim().toLowerCase();
    if (invite.inviteeEmail !== normalizedUserEmail) {
      throw new ForbiddenError("This invite is not for you");
    }

    if (input.accept) {
      return inviteModel.accept(inviteId, userId)!;
    } else {
      return inviteModel.decline(inviteId)!;
    }
  }

  static revokeInvite(inviteId: string, requesterId: string): NotebookInvite {
    const invite = inviteModel.findById(inviteId);
    if (!invite) {
      throw new NotFoundError("Invite not found");
    }

    const notebook = notebookModel.findById(invite.notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== requesterId) {
      throw new ForbiddenError("Only the notebook owner can revoke invites");
    }

    const updated = inviteModel.revoke(inviteId);
    if (!updated) {
      throw new BadRequestError("Cannot revoke this invite");
    }

    return updated;
  }

  static removeCollaborator(
    notebookId: string,
    userId: string,
    requesterId: string
  ): NotebookInvite {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== requesterId) {
      throw new ForbiddenError("Only the notebook owner can remove collaborators");
    }

    const updated = inviteModel.removeCollaborator(notebookId, userId);
    if (!updated) {
      throw new NotFoundError("Collaborator not found");
    }

    return updated;
  }

  static getCollaborators(notebookId: string, requesterId: string): NotebookInvite[] {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      throw new NotFoundError("Notebook not found");
    }

    if (notebook.ownerId !== requesterId) {
      throw new ForbiddenError("Only the notebook owner can view collaborators");
    }

    return inviteModel.getCollaborators(notebookId);
  }

  static getAccessibleNotebooks(userId: string): string[] {
    return inviteModel.getNotebooksForUser(userId);
  }

  static checkAccess(
    notebookId: string,
    userId: string
  ): { hasAccess: boolean; role: "viewer" | "editor"; isOwner: boolean } {
    const notebook = notebookModel.findById(notebookId);
    if (!notebook) {
      return { hasAccess: false, role: "viewer", isOwner: false };
    }

    if (notebook.ownerId === userId) {
      return { hasAccess: true, role: "editor", isOwner: true };
    }

    const access = inviteModel.hasAccess(notebookId, userId);
    return { hasAccess: access.hasAccess, role: access.role, isOwner: false };
  }
}
