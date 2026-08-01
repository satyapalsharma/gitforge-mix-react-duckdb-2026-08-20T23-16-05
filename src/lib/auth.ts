import { betterAuth } from "better-auth";
import type { Session } from "better-auth";
import { createDuckDBAdapter } from "@/lib/duckdb-adapter";
import { env } from "@/config/env";

export const auth = betterAuth({
  secret: env.AUTH_SECRET,
  session: {
    expiresIn: "7d",
    updateAge: "1d",
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  database: createDuckDBAdapter(),
  // Note: DuckDB adapter is a custom implementation. Replace with an official adapter when available.
});

export async function getSession(request: Request): Promise<Session | null> {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    return session ?? null;
  } catch (error) {
    console.error("Failed to get session:", error);
    return null;
  }
}
