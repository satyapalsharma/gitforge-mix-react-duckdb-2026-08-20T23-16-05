import express from "express";
import cors from "cors";
import { statsRouter } from "@/api/stats";
import importRouter from "./routes/import";
import { logger } from "@/lib/logger";
import { AppError } from "@/lib/errors";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/stats", statsRouter);
app.use("/api", importRouter);

const PORT = 8090;

// Global error handling middleware
app.use((
  err: Error | AppError,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction
) => {
  if (err instanceof AppError) {
    logger.error("Operational error", {
      message: err.message,
      statusCode: err.statusCode,
      stack: err.stack,
    });
    return res.status(err.statusCode).json({
      status: "error",
      message: err.message,
    });
  }

  // Unexpected errors
  logger.error("Unhandled error", {
    message: err.message,
    stack: err.stack,
  });

  return res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
});

// Global uncaught exception handler
process.on("uncaughtException", (error: Error) => {
  logger.error("Uncaught Exception", {
    message: error.message,
    stack: error.stack,
  });
  // Graceful shutdown
  process.exit(1);
});

// Global unhandled rejection handler
process.on("unhandledRejection", (reason: unknown) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  const stack = reason instanceof Error ? reason.stack : undefined;

  logger.error("Unhandled Rejection", {
    message,
    stack,
  });

  // Graceful shutdown
  process.exit(1);
});

app.listen(PORT, () => {
  logger.info(`Server running on http://localhost:${PORT}`);
});
