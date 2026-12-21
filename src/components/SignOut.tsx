"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOut({ className = "lnk" }: { className?: string }) {
  const router = useRouter();
  return (
    <button type="button" className={className} onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => router.push("/login") } })}>
      Sign out
    </button>
  );
}
