import { useState, useEffect, useCallback } from "react";
import { useSession } from "@/hooks/useSession";
import { STORAGE_KEYS } from "@/lib/constants";
import type { ProfileData } from "@/lib/profile";
import "./styles/profile.css";

interface ProfileFormData {
  displayName: string;
  avatar: string;
  bio: string;
}

export default function ProfilePage() {
  const { userId, isAuthenticated, isLoading: sessionLoading } = useSession();

  const [profile, setProfile] = useState<ProfileFormData>({
    displayName: "",
    avatar: "",
    bio: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const getAuthToken = useCallback((): string | null => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  }, []);

  const fetchProfile = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error("No authentication token found");
      }

      const response = await fetch("/api/profile", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Failed to fetch profile (${response.status})`);
      }

      const data = await response.json();
      const profileData: ProfileData = data.profile;

      setProfile({
        displayName: profileData.displayName ?? "",
        avatar: profileData.avatar ?? "",
        bio: profileData.bio ?? "",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch profile";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [userId, getAuthToken]);

  useEffect(() => {
    if (isAuthenticated && userId) {
      fetchProfile();
    }
  }, [isAuthenticated, userId, fetchProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!userId) {
      setError("You must be logged in to update your profile");
      return;
    }

    setIsSaving(true);

    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error("No authentication token found");
      }

      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          displayName: profile.displayName,
          avatar: profile.avatar || "",
          bio: profile.bio || "",
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Failed to update profile (${response.status})`);
      }

      const data = await response.json();
      const updatedProfile: ProfileData = data.profile;

      setProfile({
        displayName: updatedProfile.displayName ?? "",
        avatar: updatedProfile.avatar ?? "",
        bio: updatedProfile.bio ?? "",
      });

      setSuccess("Profile updated");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update profile";
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (
    field: keyof ProfileFormData,
    value: string
  ) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  if (sessionLoading) {
    return (
      <div className="profile-page">
        <div className="loading-state">Loading session...</div>
      </div>
    );
  }

  if (!isAuthenticated || !userId) {
    return (
      <div className="profile-page">
        <div className="error-state">
          <p>Please log in to view your profile.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="profile-page">
        <div className="loading-state">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <h1>My Profile</h1>

      <div className="profile-card">
        {profile.avatar ? (
          <img
            src={profile.avatar}
            alt="Avatar"
            className="profile-avatar"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <div className="profile-avatar-placeholder">
            {profile.displayName ? profile.displayName.charAt(0).toUpperCase() : "?"}
          </div>
        )}

        <form className="profile-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="displayName">Display Name</label>
            <input
              id="displayName"
              type="text"
              value={profile.displayName}
              onChange={(e) => handleChange("displayName", e.target.value)}
              placeholder="Enter your display name"
              maxLength={100}
            />
          </div>

          <div className="form-group">
            <label htmlFor="avatar">Avatar URL</label>
            <input
              id="avatar"
              type="text"
              value={profile.avatar}
              onChange={(e) => handleChange("avatar", e.target.value)}
              placeholder="https://example.com/avatar.png"
            />
          </div>

          <div className="form-group">
            <label htmlFor="bio">Bio</label>
            <textarea
              id="bio"
              value={profile.bio}
              onChange={(e) => handleChange("bio", e.target.value)}
              placeholder="Tell us a little about yourself"
              maxLength={500}
            />
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="btn-primary"
              disabled={isSaving}
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>

            {success && <span className="message success">{success}</span>}
            {error && <span className="message error">{error}</span>}
          </div>
        </form>
      </div>
    </div>
  );
}
