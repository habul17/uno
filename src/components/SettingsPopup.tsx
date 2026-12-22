"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { refreshIfReachable } from "@/lib/saving";
import { pickTheme, themeNow, type Theme } from "@/lib/theme";
import { Field, Pick } from "./Fields";
import { ArrowIcon } from "./Icons";
import { Button, Popup } from "./Popup";

const THEMES: { value: Theme; name: string }[] = [
  { value: "system", name: "System" },
  { value: "light", name: "Light" },
  { value: "dark", name: "Dark" },
];

// The gear on Today: what isn't needed every day.
export function SettingsPopup({ dates, onDates, onClose }: { dates: number; onDates: () => void; onClose: () => void }) {
  const router = useRouter();
  const [theme, setTheme] = useState(themeNow); // it only ever opens from a tap, so this reads the page
  return (
    <Popup
      title="Settings"
      onClose={onClose}
      side={
        <Button look="quiet" onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => router.push("/login") } })}>
          Sign out
        </Button>
      }
      actions={<Button onClick={onClose}>Done</Button>}
    >
      <div className="form">
        <Field label="Theme">
          <Pick
            label="Theme"
            options={THEMES}
            value={theme}
            onPick={(next) => {
              setTheme(next);
              pickTheme(next);
              void refreshIfReachable(() => router.refresh()); // so the server draws the next page in it too
            }}
          />
        </Field>
        <button type="button" className="field go" onClick={onDates}>
          <span className="label t-body">Dates</span>
          <span className="there t-body">
            {dates > 0 ? dates : ""}
            <span className="end">
              <ArrowIcon />
            </span>
          </span>
        </button>
      </div>
    </Popup>
  );
}
