import { useAuthStore } from "@/stores/auth.store";
import type { AuthSession } from "@/types/user";

export interface UseSessionResult {
  session: AuthSession | null;
  user: AuthSession["user"] | null;
  userId: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export function useSession(): UseSessionResult {
  const session = useAuthStore((state) => state.session);
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);

  return {
    session,
    user: user ?? session?.user ?? null,
    userId: user?.id ?? session?.user?.id ?? null,
    isAuthenticated: !!user || !!session,
    isLoading,
  };
}
