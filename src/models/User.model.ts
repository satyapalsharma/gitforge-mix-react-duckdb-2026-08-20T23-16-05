import type { User, UserProfile, UserPreferences } from "@/types/user";
import { BaseModel } from "@/models/BaseModel";
import { generateId, formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";

export class UserModel extends BaseModel<User> {
  protected tableName = "users";

  private users: Map<string, User> = new Map();

  constructor() {
    super();
  }

  create(data: Omit<User, "id" | "createdAt" | "updatedAt">): User {
    const now = new Date();
    const user: User = {
      ...data,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    };

    this.users.set(user.id, user);
    logger.info("User created", { userId: user.id, email: user.email });
    return user;
  }

  findById(id: string): User | undefined {
    return this.users.get(id);
  }

  findByEmail(email: string): User | undefined {
    return Array.from(this.users.values()).find((u) => u.email === email);
  }

  update(id: string, data: Partial<Omit<User, "id" | "createdAt">>): User | undefined {
    const user = this.users.get(id);
    if (!user) return undefined;

    const updated: User = {
      ...user,
      ...data,
      updatedAt: new Date(),
    };

    this.users.set(id, updated);
    logger.info("User updated", { userId: id });
    return updated;
  }

  delete(id: string): boolean {
    const deleted = this.users.delete(id);
    if (deleted) {
      logger.info("User deleted", { userId: id });
    }
    return deleted;
  }

  findAll(): User[] {
    return Array.from(this.users.values());
  }

  toProfile(user: User, preferences: UserPreferences): UserProfile {
    return {
      ...user,
      preferences,
    };
  }

  toJSON(): User {
    throw new Error("Use toJSON on a specific user instance");
  }
}
