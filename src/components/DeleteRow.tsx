"use client";

import { useState, useTransition } from "react";
import { deleteHabit } from "@/app/actions";
import { saving } from "@/lib/saving";

// Two taps instead of a pop-up: the first tap only asks.
export function DeleteRow({ id }: { id: string }) {
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div>
      <button
        type="button"
        className="lnk"
        disabled={pending}
        onBlur={() => setSure(false)}
        onClick={() => (sure ? start(() => saving(deleteHabit(id))) : setSure(true))}
      >
        {sure ? "Tap again to delete it and all its days" : "Delete habit"}
      </button>
    </div>
  );
}
