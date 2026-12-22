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
      <h2 className="t-heading muted">Test login</h2>
      <input className="box t-field" name="email" type="email" value={email} readOnly autoComplete="username" aria-label="Test email" />
      <input className="box t-field" name="password" type="password" required autoComplete="current-password" placeholder="Password from .env.local" aria-label="Test password" />
      <button className="btn t-heading" type="submit" disabled={pending} style={{ marginLeft: -12 }}>
        Sign in to the test account
      </button>
      {error && (
        <p className="muted t-body" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
