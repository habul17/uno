"use client";

import { authClient } from "@/lib/auth-client";

export function LoginButton() {
  return (
    <button className="btn pri" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}>
      Continue with Google
    </button>
  );
}
