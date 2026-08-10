import { AuthService } from "@/services/auth.service";
import { UnauthorizedError } from "@/lib/errors";
import type { Request, Response, NextFunction } from "express";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export function getAuthUser(req: AuthenticatedRequest): { id: string; email: string } {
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
  return { id: session.user.id, email: session.user.email };
}
