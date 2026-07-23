import type { Team, TeamCreateInput, TeamMember } from "@/types/team";
import { TeamModel } from "@/models/Team.model";
import { BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { teamCreateSchema } from "@/lib/validation";
import { generateId } from "@/lib/utils";

const teamModel = new TeamModel();

export interface CreateTeamInput {
  input: TeamCreateInput;
  ownerId: string;
}

export interface AddMemberInput {
  teamId: string;
  userId: string;
  role?: TeamMember["role"];
}

export class TeamService {
  static create(input: CreateTeamInput): Team {
    const validated = teamCreateSchema.parse(input.input);
    return teamModel.create(validated, input.ownerId);
  }

  static findById(teamId: string): Team | undefined {
    return teamModel.findById(teamId);
  }

  static findByUser(userId: string): Team[] {
    return teamModel.findByOwner(userId);
  }

  static update(teamId: string, data: Partial<Omit<Team, "id" | "ownerId" | "createdAt">>, userId: string): Team | undefined {
    const team = teamModel.findById(teamId);
    if (!team) {
      throw new NotFoundError("Team not found");
    }

    const userRole = teamModel.getUserRole(teamId, userId);
    if (userRole !== "owner" && userRole !== "admin") {
      throw new ForbiddenError("You do not have permission to update this team");
    }

    return teamModel.update(teamId, data);
  }

  static delete(teamId: string, userId: string): boolean {
    const team = teamModel.findById(teamId);
    if (!team) {
      throw new NotFoundError("Team not found");
    }

    if (team.ownerId !== userId) {
      throw new ForbiddenError("Only the team owner can delete the team");
    }

    return teamModel.delete(teamId);
  }

  static addMember(input: AddMemberInput, requesterId: string): TeamMember {
    const team = teamModel.findById(input.teamId);
    if (!team) {
      throw new NotFoundError("Team not found");
    }

    const requesterRole = teamModel.getUserRole(input.teamId, requesterId);
    if (requesterRole !== "owner" && requesterRole !== "admin") {
      throw new ForbiddenError("You do not have permission to add members");
    }

    const existingRole = teamModel.getUserRole(input.teamId, input.userId);
    if (existingRole) {
      throw new ConflictError("User is already a member of this team");
    }

    return teamModel.addMember(input.teamId, input.userId, input.role ?? "member");
  }

  static removeMember(teamId: string, memberId: string, requesterId: string): boolean {
    const team = teamModel.findById(teamId);
    if (!team) {
      throw new NotFoundError("Team not found");
    }

    const requesterRole = teamModel.getUserRole(teamId, requesterId);
    if (requesterRole !== "owner" && requesterRole !== "admin") {
      throw new ForbiddenError("You do not have permission to remove members");
    }

    const member = Array.from(teamModel.getMembers(teamId)).find((m) => m.id === memberId);
    if (!member) {
      throw new NotFoundError("Member not found");
    }

    if (member.role === "owner" && requesterRole !== "owner") {
      throw new ForbiddenError("Only the owner can remove other owners");
    }

    return teamModel.removeMember(teamId, memberId);
  }

  static getMembers(teamId: string, userId: string): TeamMember[] {
    const team = teamModel.findById(teamId);
    if (!team) {
      throw new NotFoundError("Team not found");
    }

    const userRole = teamModel.getUserRole(teamId, userId);
    if (!userRole) {
      throw new ForbiddenError("You are not a member of this team");
    }

    return teamModel.getMembers(teamId);
  }
}
