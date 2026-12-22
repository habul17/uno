"use client";

import { AnimatePresence } from "motion/react";
import { useState, useTransition } from "react";
import { deleteHabit } from "@/app/actions";
import { saving } from "@/lib/saving";
import { RemoveSheet } from "./ui";

// Deleting a habit asks first, in a panel: its days go with it.
export function DeleteRow({ id, name }: { id: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div>
      <button type="button" className="lnk" disabled={pending} onClick={() => setAsking(true)}>
        Delete habit
      </button>
      <AnimatePresence>
        {asking && (
          <RemoveSheet key="delete" name={name} action="Delete it and all its days" onDo={() => start(() => saving(deleteHabit(id)))} onClose={() => setAsking(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
