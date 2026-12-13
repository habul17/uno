"use client";

import { useState, useTransition } from "react";
import { setStatus } from "@/app/actions";
import { STATUSES, type Status } from "@/db/schema";

export function StatusButton({ appId, status }: { appId: string; status: Status }) {
  const [current, setCurrent] = useState(status);
  const [, start] = useTransition();
  return (
    <button
      className="lnk"
      style={{ color: "var(--tx)", textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: "#555", textTransform: "capitalize" }}
      aria-label={`Status ${current}. Change status`}
      onClick={() => {
        const next = STATUSES[(STATUSES.indexOf(current) + 1) % STATUSES.length];
        setCurrent(next);
        start(() => setStatus(appId, next));
      }}
    >
      {current}
    </button>
  );
}
