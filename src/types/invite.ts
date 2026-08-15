export type InviteStatus = "pending" | "accepted" | "declined";

export type CollaboratorRole = "viewer" | "editor";

export interface NotebookInvite {
  id: string;
  notebookId: string;
  inviterId: string;
  inviteeEmail: string;
  inviteeId?: string;
  role: CollaboratorRole;
  status: InviteStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SendInviteInput {
  notebookId: string;
  inviteeEmail: string;
  role: CollaboratorRole;
}

export interface InviteResponseInput {
  accept: boolean;
}
