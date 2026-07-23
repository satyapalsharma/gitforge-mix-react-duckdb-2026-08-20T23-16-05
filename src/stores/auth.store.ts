import { create } from "zustand";
import type { User, AuthSession, UserProfile } from "@/types/user";
import { AuthService } from "@/services/auth.service";
import { logger } from "@/lib/logger";
import { STORAGE_KEYS } from "@/lib/constants";

interface AuthState {
  user: User | null;
  session: AuthSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthSession>;
  register: (email: string, password: string, name: string) => Promise<User>;
  logout: () => void;
  setSession: (session: AuthSession | null) => void;
  updateProfile: (data: Partial<User>) => Promise<UserProfile | undefined>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      const session = AuthService.login({ email, password });
      set({ user: session.user, session, isAuthenticated: true });
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, session.token);
      logger.info("Login successful", { userId: session.user.id });
      return session;
    } finally {
      set({ isLoading: false });
    }
  },

  register: async (email: string, password: string, name: string) => {
    set({ isLoading: true });
    try {
      const user = AuthService.register({ email, password, name });
      logger.info("Registration successful", { userId: user.id });
      return user;
    } finally {
      set({ isLoading: false });
    }
  },

  logout: () => {
    const session = get().session;
    if (session) {
      AuthService.logout(session.token);
    }
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    set({ user: null, session: null, isAuthenticated: false });
    logger.info("Logout successful");
  },

  setSession: (session: AuthSession | null) => {
    if (session) {
      set({ user: session.user, session, isAuthenticated: true });
    } else {
      set({ user: null, session: null, isAuthenticated: false });
    }
  },

  updateProfile: async (data: Partial<User>) => {
    const user = get().user;
    if (!user) return undefined;

    const updated = AuthService.updateProfile(user.id, data);
    if (updated) {
      set({ user: updated });
    }
    return updated;
  },
}));
