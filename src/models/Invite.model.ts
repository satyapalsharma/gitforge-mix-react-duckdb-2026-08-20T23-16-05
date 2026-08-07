import type { NotebookInvite, CollaboratorRole, InviteStatus, SendInviteInput } from "@/types/invite";
import { BaseModel } from "@/models/BaseModel";
import { generateId, formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";

export class InviteModel extends BaseModel<NotebookInvite> {
  protected tableName = "notebook_invites";

  private invites: Map<string, NotebookInvite> = new Map();
  private byNotebook: Map<string, string[]> = new Map();
  private byInviteeEmail: Map<string, string[]> = new Map();

  constructor() {
    super();
  }

  create(input: SendInviteInput, inviterId: string): NotebookInvite {
    const now = new Date();
    const invite: NotebookInvite = {
      id: generateId(),
      notebookId: input.notebookId,
      inviterId,
      inviteeEmail: input.inviteeEmail.trim().toLowerCase(),
      role: input.role,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };

    this.invites.set(invite.id, invite);

    const nbList = this.byNotebook.get(input.notebookId) ?? [];
    nbList.push(invite.id);
    this.byNotebook.set(input.notebookId, nbList);

    const emailList = this.byInviteeEmail.get(invite.inviteeEmail) ?? [];
    emailList.push(invite.id);
    this.byInviteeEmail.set(invite.inviteeEmail, emailList);

    logger.info("Invite created", {
      inviteId: invite.id,
      notebookId: input.notebookId,
      inviteeEmail: invite.inviteeEmail,
    });
    return invite;
  }

  findById(id: string): NotebookInvite | undefined {
    return this.invites.get(id);
  }

  findByNotebook(notebookId: string): NotebookInvite[] {
    const ids = this.byNotebook.get(notebookId) ?? [];
    return ids
      .map((id) => this.invites.get(id))
      .filter((invite): invite is NotebookInvite => invite !== undefined)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  findByInviteeEmail(email: string): NotebookInvite[] {
    const normalized = email.trim().toLowerCase();
    const ids = this.byInviteeEmail.get(normalized) ?? [];
    return ids
      .map((id) => this.invites.get(id))
      .filter((invite): invite is NotebookInvite => invite !== undefined)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  findPendingByNotebook(notebookId: string): NotebookInvite[] {
    return this.findByNotebook(notebookId).filter((inv) => inv.status === "pending");
  }

  findPendingByInviteeEmail(email: string): NotebookInvite[] {
    return this.findByInviteeEmail(email).filter((inv) => inv.status === "pending");
  }

  accept(id: string, userId: string): NotebookInvite | undefined {
    const invite = this.invites.get(id);
    if (!invite || invite.status !== "pending") return undefined;

    const updated: NotebookInvite = {
      ...invite,
      status: "accepted",
      inviteeId: userId,
      updatedAt: new Date(),
    };

    this.invites.set(id, updated);
    logger.info("Invite accepted", { inviteId: id, userId });
    return updated;
  }

  decline(id: string): NotebookInvite | undefined {
    const invite = this.invites.get(id);
    if (!invite || invite.status !== "pending") return undefined;

    const updated: NotebookInvite = {
      ...invite,
      status: "declined",
      updatedAt: new Date(),
    };

    this.invites.set(id, updated);
    logger.info("Invite declined", { inviteId: id });
    return updated;
  }

  revoke(id: string): NotebookInvite | undefined {
    const invite = this.invites.get(id);
    if (!invite || invite.status !== "pending") return undefined;

    const updated: NotebookInvite = {
      ...invite,
      status: "declined",
      updatedAt: new Date(),
    };

    this.invites.set(id, updated);
    logger.info("Invite revoked", { inviteId: id });
    return updated;
  }

  removeCollaborator(notebookId: string, userId: string): NotebookInvite | undefined {
    const candidates = this.findByNotebook(notebookId).filter(
      (inv) => inv.inviteeId === userId && inv.status === "accepted"
    );

    if (candidates.length === 0) return undefined;

    const target = candidates[0];
    const updated: NotebookInvite = {
      ...target,
      status: "declined",
      updatedAt: new Date(),
    };

    this.invites.set(target.id, updated);
    logger.info("Collaborator removed", { inviteId: target.id, userId, notebookId });
    return updated;
  }

  getCollaborators(notebookId: string): NotebookInvite[] {
    return this.findByNotebook(notebookId).filter((inv) => inv.status === "accepted");
  }

  getNotebooksForUser(userId: string): string[] {
    const accepted = Array.from(this.invites.values())
      .filter((inv) => inv.inviteeId === userId && inv.status === "accepted")
      .map((inv) => inv.notebookId);

    return [...new Set(accepted)];
  }

  hasAccess(notebookId: string, userId: string): { hasAccess: boolean; role: CollaboratorRole } {
    const invite = Array.from(this.invites.values()).find(
      (inv) =>
        inv.notebookId === notebookId &&
        inv.inviteeId === userId &&
        inv.status === "accepted"
    );

    if (!invite) return { hasAccess: false, role: "viewer" };
    return { hasAccess: true, role: invite.role };
  }
}
