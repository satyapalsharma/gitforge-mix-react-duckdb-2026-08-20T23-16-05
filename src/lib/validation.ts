import { z } from "zod";
import type { NotebookCreateInput, NotebookUpdateInput } from "@/types/notebook";
import type { TeamCreateInput } from "@/types/team";
import type { QueryExecutionRequest } from "@/types/query";
import type { SendInviteInput, InviteResponseInput } from "@/types/invite";

export const emailSchema = z.string().email();

export const passwordSchema = z.string().min(8).max(100);

export const notebookCreateSchema: z.ZodType<NotebookCreateInput> =
  z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional(),
    visibility: z.enum(["private", "team", "public"]),
    teamId: z.string().uuid().optional(),
    tags: z.array(z.string()).optional(),
    isFavorite: z.boolean().optional(),
    parentFolderId: z.string().uuid().optional(),
    content: z.record(z.unknown()).optional(),
  });

export const notebookUpdateSchema: z.ZodType<NotebookUpdateInput> =
  z.object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    visibility: z.enum(["private", "team", "public"]).optional(),
    tags: z.array(z.string()).optional(),
    isFavorite: z.boolean().optional(),
    parentFolderId: z.string().uuid().optional(),
    content: z.record(z.unknown()).optional(),
  });

export const teamCreateSchema: z.ZodType<TeamCreateInput> = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});

export const queryExecutionSchema: z.ZodType<QueryExecutionRequest> = z.object({
  sql: z.string().min(1),
  databaseId: z.string().uuid().optional(),
  parameters: z.record(z.unknown()).optional(),
});

export const sendInviteSchema: z.ZodType<SendInviteInput> = z.object({
  notebookId: z.string().min(1),
  inviteeEmail: z.string().email(),
  role: z.enum(["viewer", "editor"]),
});

export const inviteResponseSchema: z.ZodType<InviteResponseInput> = z.object({
  accept: z.boolean(),
});
