"use client";

import { useOptimistic, useState, useTransition } from "react";
import { removeDate } from "@/app/actions";
import { saving } from "@/lib/saving";
import { RemoveSheet, Row } from "./ui";

type Item = { id: string; name: string; when: string };

// Tapping or holding a date asks before deleting it: a birthday shouldn't go on a slip of the finger.
export function DateList({ dates }: { dates: Item[] }) {
  const [, start] = useTransition();
  const [removing, setRemoving] = useState<Item | null>(null);
  const [gone, hide] = useOptimistic<Record<string, boolean>, string>({}, (s, id) => ({ ...s, [id]: true }));
  return (
    <>
      <ul className="rows">
        {dates
          .filter((d) => !gone[d.id])
          .map((d) => (
            <Row
              key={d.id}
              name={d.name}
              value={d.when}
              label={`${d.name}: ${d.when}. Tap to delete.`}
              onTap={() => setRemoving(d)}
              onHold={() => setRemoving(d)}
            />
          ))}
      </ul>
      {removing && (
        <RemoveSheet
          name={removing.name}
          action="Delete date"
          onDo={() =>
            start(async () => {
              hide(removing.id);
              await saving(removeDate(removing.id));
            })
          }
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}
