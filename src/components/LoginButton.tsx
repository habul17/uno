"use client";

import { authClient } from "@/lib/auth-client";

export function LoginButton() {
  return (
    <button type="button" className="btn main t-heading" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}>
      Continue with Google
    </button>
  );
}
