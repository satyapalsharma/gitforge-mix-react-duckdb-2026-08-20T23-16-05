import { create } from "zustand";
import type { Team, TeamMember, TeamCreateInput } from "@/types/team";
import { TeamService } from "@/services/team.service";
import { logger } from "@/lib/logger";

interface TeamState {
  teams: Team[];
  currentTeam: Team | null;
  members: TeamMember[];
  isLoading: boolean;
  error: string | null;
  fetchTeams: (userId: string) => Promise<void>;
  fetchTeam: (teamId: string, userId: string) => Promise<void>;
  createTeam: (input: TeamCreateInput, ownerId: string) => Promise<Team>;
  updateTeam: (teamId: string, data: Partial<Team>, userId: string) => Promise<Team | undefined>;
  deleteTeam: (teamId: string, userId: string) => Promise<boolean>;
  addMember: (teamId: string, userId: string, role?: TeamMember["role"], requesterId: string) => Promise<TeamMember>;
  removeMember: (teamId: string, memberId: string, requesterId: string) => Promise<boolean>;
  fetchMembers: (teamId: string, userId: string) => Promise<void>;
  setCurrentTeam: (team: Team | null) => void;
  clearError: () => void;
}

export const useTeamStore = create<TeamState>((set, get) => ({
  teams: [],
  currentTeam: null,
  members: [],
  isLoading: false,
  error: null,

  fetchTeams: async (userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const teams = TeamService.findByUser(userId);
      set({ teams, isLoading: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to fetch teams";
      logger.error("Failed to fetch teams", error);
      set({ error: message, isLoading: false });
    }
  },

  fetchTeam: async (teamId: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const team = TeamService.findById(teamId);
      if (team) {
        set({ currentTeam: team, isLoading: false });
      } else {
        set({ error: "Team not found", isLoading: false });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to fetch team";
      logger.error("Failed to fetch team", error);
      set({ error: message, isLoading: false });
    }
  },

  createTeam: async (input: TeamCreateInput, ownerId: string) => {
    set({ isLoading: true, error: null });
    try {
      const team = TeamService.create({ input, ownerId });
      set((state) => ({ teams: [...state.teams, team], isLoading: false }));
      return team;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create team";
      logger.error("Failed to create team", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  updateTeam: async (teamId: string, data: Partial<Team>, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const updated = TeamService.update(teamId, data, userId);
      if (updated) {
        set((state) => ({
          teams: state.teams.map((t) => (t.id === teamId ? updated : t)),
          currentTeam: state.currentTeam?.id === teamId ? updated : state.currentTeam,
          isLoading: false,
        }));
      }
      return updated;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update team";
      logger.error("Failed to update team", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  deleteTeam: async (teamId: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const deleted = TeamService.delete(teamId, userId);
      if (deleted) {
        set((state) => ({
          teams: state.teams.filter((t) => t.id !== teamId),
          currentTeam: state.currentTeam?.id === teamId ? null : state.currentTeam,
          isLoading: false,
        }));
      }
      return deleted;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete team";
      logger.error("Failed to delete team", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  addMember: async (teamId: string, userId: string, role?: TeamMember["role"], requesterId: string) => {
    set({ isLoading: true, error: null });
    try {
      const member = TeamService.addMember({ teamId, userId, role }, requesterId);
      set((state) => ({
        members: [...state.members, member],
        isLoading: false,
      }));
      return member;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to add member";
      logger.error("Failed to add member", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  removeMember: async (teamId: string, memberId: string, requesterId: string) => {
    set({ isLoading: true, error: null });
    try {
      const deleted = TeamService.removeMember(teamId, memberId, requesterId);
      if (deleted) {
        set((state) => ({
          members: state.members.filter((m) => m.id !== memberId),
          isLoading: false,
        }));
      }
      return deleted;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to remove member";
      logger.error("Failed to remove member", error);
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  fetchMembers: async (teamId: string, userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const members = TeamService.getMembers(teamId, userId);
      set({ members, isLoading: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to fetch members";
      logger.error("Failed to fetch members", error);
      set({ error: message, isLoading: false });
    }
  },

  setCurrentTeam: (team: Team | null) => {
    set({ currentTeam: team });
  },

  clearError: () => {
    set({ error: null });
  },
}));
