import type { Team, TeamCreateInput, TeamMember } from "@/types/team";
import { BaseModel } from "@/models/BaseModel";
import { generateId, formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";

export class TeamModel extends BaseModel<Team> {
  protected tableName = "teams";

  private teams: Map<string, Team> = new Map();
  private members: Map<string, TeamMember> = new Map();

  constructor() {
    super();
  }

  create(input: TeamCreateInput, ownerId: string): Team {
    const now = new Date();
    const team: Team = {
      id: generateId(),
      name: input.name,
      description: input.description,
      ownerId,
      createdAt: now,
      updatedAt: now,
    };

    this.teams.set(team.id, team);

    const ownerMember: TeamMember = {
      id: generateId(),
      teamId: team.id,
      userId: ownerId,
      role: "owner",
      joinedAt: now,
    };
    this.members.set(ownerMember.id, ownerMember);

    logger.info("Team created", { teamId: team.id, name: team.name });
    return team;
  }

  findById(id: string): Team | undefined {
    return this.teams.get(id);
  }

  findByOwner(ownerId: string): Team[] {
    return Array.from(this.teams.values()).filter((t) => t.ownerId === ownerId);
  }

  update(id: string, data: Partial<Omit<Team, "id" | "ownerId" | "createdAt">>): Team | undefined {
    const team = this.teams.get(id);
    if (!team) return undefined;

    const updated: Team = {
      ...team,
      ...data,
      updatedAt: new Date(),
    };

    this.teams.set(id, updated);
    logger.info("Team updated", { teamId: id });
    return updated;
  }

  delete(id: string): boolean {
    const deleted = this.teams.delete(id);
    if (deleted) {
      const membersToDelete = Array.from(this.members.keys()).filter(
        (memberId) => this.members.get(memberId)?.teamId === id
      );
      membersToDelete.forEach((memberId) => this.members.delete(memberId));
      logger.info("Team deleted", { teamId: id });
    }
    return deleted;
  }

  addMember(teamId: string, userId: string, role: TeamMember["role"] = "member"): TeamMember {
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error("Team not found");
    }

    const member: TeamMember = {
      id: generateId(),
      teamId,
      userId,
      role,
      joinedAt: new Date(),
    };

    this.members.set(member.id, member);
    logger.info("Member added to team", { teamId, userId, role });
    return member;
  }

  removeMember(teamId: string, memberId: string): boolean {
    const member = this.members.get(memberId);
    if (!member || member.teamId !== teamId) return false;

    const deleted = this.members.delete(memberId);
    if (deleted) {
      logger.info("Member removed from team", { teamId, memberId });
    }
    return deleted;
  }

  getMembers(teamId: string): TeamMember[] {
    return Array.from(this.members.values()).filter((m) => m.teamId === teamId);
  }

  getUserRole(teamId: string, userId: string): TeamMember["role"] | undefined {
    return Array.from(this.members.values()).find(
      (m) => m.teamId === teamId && m.userId === userId
    )?.role;
  }

  toJSON(): Team {
    throw new Error("Use toJSON on a specific team instance");
  }
}
