import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

// Uno is a personal tool: only the email in ALLOWED_EMAIL may create an account.
// If it is not set, nobody can sign up.
function isAllowed(email: string) {
  const allowed = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  return !!allowed && email.toLowerCase() === allowed;
}

// A test account with a password, only while running on this computer (npm run dev), never on the live site.
// Nobody can sign up with a password: the test account is made by `npm run seed:test`.
export const testLoginEmail = process.env.NODE_ENV !== "production" ? process.env.TEST_LOGIN_EMAIL?.trim().toLowerCase() : undefined;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  // Every page and every tap checks who is signed in. A signed cookie answers that for 5 minutes,
  // so most requests skip a database round trip.
  session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
  emailAndPassword: { enabled: !!testLoginEmail, disableSignUp: true },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => (isAllowed(user.email) ? { data: user } : false),
      },
    },
  },
  plugins: [nextCookies()],
});
