import { Router, Request, Response } from "express";
import { AuthService } from "@/services/auth.service";
import { NotebookModel } from "@/models/Notebook.model";
import { QueryModel } from "@/models/Query.model";
import { UnauthorizedError } from "@/lib/errors";

export interface StatsResponse {
  totalNotebooks: number;
  totalQueries: number;
  estimatedStorageBytes: number;
}

const notebookModel = new NotebookModel();
const queryModel = new QueryModel();

export const statsRouter = Router();

statsRouter.get("/", (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing or invalid authorization token");
  }

  const token = authHeader.split(" ")[1];
  const session = AuthService.validateSession(token);
  if (!session) {
    throw new UnauthorizedError("Invalid or expired session");
  }

  const userId = session.user.id;

  const notebooks = notebookModel.findByOwner(userId);
  const totalNotebooks = notebooks.length;

  const allQueries = Array.from(queryModel["history"].values());
  const userQueries = allQueries.filter((entry) => entry.userId === userId);
  const totalQueries = userQueries.length;

  let estimatedStorageBytes = 0;
  for (const nb of notebooks) {
    estimatedStorageBytes += JSON.stringify(nb).length;
  }
  for (const entry of userQueries) {
    estimatedStorageBytes += JSON.stringify(entry).length;
  }

  const response: StatsResponse = {
    totalNotebooks,
    totalQueries,
    estimatedStorageBytes,
  };

  res.json(response);
});
