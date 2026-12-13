"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOut() {
  const router = useRouter();
  return (
    <button className="lnk" onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => router.push("/login") } })}>
      Sign out
    </button>
  );
}
