"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

// Only shown while running on this computer. The password is in .env.local (TEST_LOGIN_PASSWORD).
export function TestLogin({ email }: { email: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="col"
      style={{ gap: 10 }}
      onSubmit={async (e) => {
        e.preventDefault();
        const password = String(new FormData(e.currentTarget).get("password") ?? "");
        setPending(true);
        setError("");
        const { error } = await authClient.signIn.email({ email, password });
        setPending(false);
        if (error) setError("That didn't work. Check TEST_LOGIN_PASSWORD in .env.local, or run npm run seed:test.");
        else router.push("/");
      }}
    >
      <h2>Test login</h2>
      <input name="email" type="email" value={email} readOnly autoComplete="username" aria-label="Test email" />
      <input name="password" type="password" required autoComplete="current-password" placeholder="Password from .env.local" aria-label="Test password" />
      <div>
        <button className="btn" type="submit" disabled={pending}>
          Sign in to the test account
        </button>
      </div>
      {error && (
        <p className="mu" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
