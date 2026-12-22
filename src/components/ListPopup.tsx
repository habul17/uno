"use client";

import { AnimatePresence } from "motion/react";
import type { ReactNode } from "react";
import { AddBox } from "./Fields";
import { Button, Count, Popup } from "./Popup";

const MAX = 3; // musts, don'ts and this week's goals

// This week, Musts or Don'ts, to change: add one name after another, or take one off. It never
// closes by itself, not even when the list is full: only Done and the phone's Back do.
// text lives on the page, so a half-typed name is still here the next time.
export function ListPopup({
  title,
  count,
  placeholder,
  names,
  text,
  onText,
  onAdd,
  onClose,
  typing,
  children,
}: {
  title: string;
  count: number;
  placeholder: string;
  names?: string[]; // offered while typing (the habits)
  text: string;
  onText: (text: string) => void;
  onAdd: (name: string) => void;
  onClose: () => void;
  typing: boolean;
  children: ReactNode; // its rows
}) {
  return (
    <Popup title={title} aside={<Count n={count} max={MAX} />} onClose={onClose} typing={typing} stays actions={<Button onClick={onClose}>Done</Button>}>
      {/* Always there (empty, it takes no room), so the first name slides in too. */}
      <ul className="rows">
        <AnimatePresence initial={false}>{children}</AnimatePresence>
      </ul>
      {count < MAX && (
        <div className="addrow">
          <AddBox label={`Add to ${title}`} placeholder={placeholder} value={text} onChange={onText} onAdd={onAdd} listId={names && "names"} />
          {names && (
            <datalist id="names">
              {names.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          )}
        </div>
      )}
    </Popup>
  );
}
