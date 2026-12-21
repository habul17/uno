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
      <TopBar title="Something went wrong" back={{ href: "/", label: "Back to Today" }} />
      <div className="body">
        <p className="mu">Your saved days are safe. Try again in a moment.</p>
        <div>
          <button type="button" className="btn" onClick={() => retry()}>
            Try again
          </button>
        </div>
      </div>
    </>
  );
}
