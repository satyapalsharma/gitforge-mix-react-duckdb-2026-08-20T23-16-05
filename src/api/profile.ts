import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { getProfile, updateProfile, UpdateProfileInput } from "@/lib/profile";
import { AuthService } from "@/services/auth.service";
import { BadRequestError, UnauthorizedError, InternalServerError } from "@/lib/errors";
import { logger } from "@/lib/logger";

const router = Router();

const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  avatar: z.string().url().optional().or(z.literal("")),
  bio: z.string().max(500).optional().or(z.literal("")),
});

interface AuthenticatedRequest extends Request {
  userId?: string;
}

function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing or invalid authorization token");
  }

  const token = authHeader.substring(7);
  const session = AuthService.validateSession(token);

  if (!session) {
    throw new UnauthorizedError("Invalid or expired session");
  }

  req.userId = session.user.id;
  next();
}

router.get("/", authMiddleware, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId;
    if (!userId) {
      throw new UnauthorizedError("User not authenticated");
    }

    const profile = await getProfile(userId);
    res.json({ profile });
  } catch (error) {
    next(error);
  }
});

router.put("/", authMiddleware, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.userId;
    if (!userId) {
      throw new UnauthorizedError("User not authenticated");
    }

    const validated = updateProfileSchema.parse(req.body);
    const cleanData: UpdateProfileInput = {};

    if (validated.displayName !== undefined) {
      cleanData.displayName = validated.displayName;
    }
    if (validated.avatar !== undefined) {
      cleanData.avatar = validated.avatar === "" ? "" : validated.avatar;
    }
    if (validated.bio !== undefined) {
      cleanData.bio = validated.bio === "" ? "" : validated.bio;
    }

    await updateProfile(userId, cleanData);
    const profile = await getProfile(userId);
    res.json({ profile });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new BadRequestError(`Validation failed: ${error.errors.map((e) => e.message).join(", ")}`));
      return;
    }
    next(error);
  }
});

export default router;
