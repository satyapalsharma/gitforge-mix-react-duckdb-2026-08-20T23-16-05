import type { User, UserProfile, UserPreferences, AuthSession } from "@/types/user";
import { UserModel } from "@/models/User.model";
import { BadRequestError, UnauthorizedError, ConflictError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { emailSchema, passwordSchema } from "@/lib/validation";
import { generateId } from "@/lib/utils";

const userModel = new UserModel();
const sessions: Map<string, AuthSession> = new Map();

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export class AuthService {
  static register(input: RegisterInput): User {
    const validatedEmail = emailSchema.parse(input.email);
    const validatedPassword = passwordSchema.parse(input.password);

    const existing = userModel.findByEmail(validatedEmail);
    if (existing) {
      throw new ConflictError("Email already registered");
    }

    const user = userModel.create({
      email: validatedEmail,
      name: input.name,
    });

    logger.info("User registered", { userId: user.id });
    return user;
  }

  static login(input: LoginInput): AuthSession {
    const validatedEmail = emailSchema.parse(input.email);
    const validatedPassword = passwordSchema.parse(input.password);

    const user = userModel.findByEmail(validatedEmail);
    if (!user) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const token = generateId();
    const session: AuthSession = {
      user,
      token,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    };

    sessions.set(token, session);
    logger.info("User logged in", { userId: user.id });
    return session;
  }

  static logout(token: string): void {
    const deleted = sessions.delete(token);
    if (deleted) {
      logger.info("User logged out", { token });
    }
  }

  static validateSession(token: string): AuthSession | undefined {
    const session = sessions.get(token);
    if (!session) return undefined;

    if (session.expiresAt < new Date()) {
      sessions.delete(token);
      return undefined;
    }

    return session;
  }

  static getProfile(userId: string): UserProfile | undefined {
    const user = userModel.findById(userId);
    if (!user) return undefined;

    return {
      ...user,
      preferences: {
        theme: "system",
        editorFontSize: 14,
        autoSave: true,
      },
    };
  }

  static updateProfile(userId: string, data: Partial<User>): UserProfile | undefined {
    const updated = userModel.update(userId, data);
    if (!updated) return undefined;

    return {
      ...updated,
      preferences: {
        theme: "system",
        editorFontSize: 14,
        autoSave: true,
      },
    };
  }
}
