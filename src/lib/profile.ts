import { getDatabase } from "@/config/database";
import { logger } from "@/lib/logger";
import { InternalServerError, NotFoundError } from "@/lib/errors";

export interface ProfileData {
  displayName: string;
  avatar: string;
  bio: string;
}

export interface UpdateProfileInput {
  displayName?: string;
  avatar?: string;
  bio?: string;
}

export async function getProfile(userId: string): Promise<ProfileData> {
  const db = getDatabase();

  return new Promise<ProfileData>((resolve, reject) => {
    db.all(
      "SELECT displayName, avatar, bio FROM users WHERE id = ?",
      [userId],
      (err: Error | null, rows: ProfileData[]) => {
        if (err) {
          logger.error("Failed to fetch user profile", { userId, error: err });
          reject(new InternalServerError("Failed to fetch user profile"));
          return;
        }

        if (rows.length === 0) {
          logger.warn("User not found when fetching profile", { userId });
          reject(new NotFoundError("User not found"));
          return;
        }

        const profile = rows[0];
        resolve({
          displayName: profile.displayName ?? "",
          avatar: profile.avatar ?? "",
          bio: profile.bio ?? "",
        });
      }
    );
  });
}

export async function updateProfile(userId: string, data: UpdateProfileInput): Promise<void> {
  const db = getDatabase();

  const fields: string[] = [];
  const values: (string | undefined)[] = [];

  if (data.displayName !== undefined) {
    fields.push("displayName = ?");
    values.push(data.displayName);
  }
  if (data.avatar !== undefined) {
    fields.push("avatar = ?");
    values.push(data.avatar);
  }
  if (data.bio !== undefined) {
    fields.push("bio = ?");
    values.push(data.bio);
  }

  if (fields.length === 0) {
    return;
  }

  fields.push("updated_at = CURRENT_TIMESTAMP");
  values.push(userId);

  const sql = `UPDATE users SET ${fields.join(", ")} WHERE id = ?`;

  return new Promise<void>((resolve, reject) => {
    db.all(sql, values, (err: Error | null) => {
      if (err) {
        logger.error("Failed to update user profile", { userId, error: err });
        reject(new InternalServerError("Failed to update user profile"));
        return;
      }
      resolve();
    });
  });
}
