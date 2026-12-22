// The short message at the top of the screen (Toasts.tsx). Anything can say something: a save that
// failed, what has to come first, a celebration. One shows at a time, and it goes by itself.
let message = "";
let cheering = "";
let messageTimer: ReturnType<typeof setTimeout> | undefined;
let cheerTimer: ReturnType<typeof setTimeout> | undefined;
const heard = new Set<() => void>();

function tell() {
  for (const hear of [...heard]) hear();
}

export function say(text: string) {
  clearTimeout(messageTimer);
  message = text;
  if (text) messageTimer = setTimeout(() => say(""), 3500);
  tell();
}

// A celebration's line: 2 seconds, and a message wins over it.
export function cheer(text: string) {
  clearTimeout(cheerTimer);
  cheering = text;
  if (text) cheerTimer = setTimeout(() => cheer(""), 2000);
  tell();
}

export function onSaid(hear: () => void) {
  heard.add(hear);
  return () => void heard.delete(hear);
}

export function said(): string {
  return message || cheering;
}
