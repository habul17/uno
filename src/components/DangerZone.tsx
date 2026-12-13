"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteApp, setArchived } from "@/app/actions";

export function DangerZone({ appId }: { appId: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const leave = (fn: () => Promise<void>) => start(async () => { await fn(); router.push("/apps"); });
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 24 }}>
      <button className="lnk" disabled={pending} onClick={() => leave(() => setArchived(appId, true))}>Archive</button>
      {confirm ? (
        <>
          <span className="mu">Delete for good?</span>
          <button className="lnk" style={{ color: "var(--tx)" }} disabled={pending} onClick={() => leave(() => deleteApp(appId))}>Yes, delete</button>
          <button className="lnk" onClick={() => setConfirm(false)}>Cancel</button>
        </>
      ) : (
        <button className="lnk" onClick={() => setConfirm(true)}>Delete</button>
      )}
    </div>
  );
}
