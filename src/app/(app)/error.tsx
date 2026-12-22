"use client";

import { useEffect } from "react";
import { TopBar } from "@/components/TopBar";

// Shown when a page fails to load. What was saved before stays saved.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <>
      <TopBar title="Something went wrong" />
      <div className="words">
        <p className="muted t-body">Your saved days are safe.</p>
        <button type="button" className="btn main t-heading" onClick={() => retry()}>
          Try again
        </button>
      </div>
    </>
  );
}
