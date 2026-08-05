import { useProfileContext } from "@/context/ProfileContext";
import type { ProfileData } from "@/lib/profile";

export interface UseProfileResult {
  profile: ProfileData | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useProfile(): UseProfileResult {
  const context = useProfileContext();

  return {
    profile: context.profile,
    isLoading: context.isLoading,
    error: context.error,
    refresh: context.refresh,
  };
}
