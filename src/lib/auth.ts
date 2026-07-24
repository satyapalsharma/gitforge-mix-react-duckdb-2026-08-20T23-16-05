import "better-auth/adapters/better-sql";
import { betterAuth } from "better-auth";
import { createDuckDBAdapter, initializeAuthSchema } from "@/lib/duckdb-adapter";
import { getDatabase } from "@/config/database";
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
    const sessionToken = request.headers.get("cookie")?.match(/better-auth-session-token=([^;]+)/)?.[1];
    if (!sessionToken) return null;

    const session = await auth.api.getSession({
      headers: {
        cookie: `better-auth-session-token=${sessionToken}`,
      },
    });

    return session ?? null;
  } catch (error) {
    console.error("Failed to get session:", error);
    return null;
  }
}
