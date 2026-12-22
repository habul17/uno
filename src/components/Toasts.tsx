"use client";

import { AnimatePresence, m } from "motion/react";
import { useSyncExternalStore } from "react";
import { onSaid, said } from "@/lib/say";

// Shows what lib/say.ts says, above everything, popups too.
export function Toasts() {
  const text = useSyncExternalStore(onSaid, said, () => "");
  return (
    <div role="status" aria-live="polite" className="toastbox">
      <AnimatePresence mode="popLayout">
        {text && (
          <m.p key={text} className="toast t-body" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {text}
          </m.p>
        )}
      </AnimatePresence>
    </div>
  );
}
