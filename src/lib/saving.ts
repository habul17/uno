// Saves still on their way to the server. A tab tap waits for them before switching
// pages: Next lets a page switch jump ahead of pending saves, so the new page could
// first show ticks from before the saves, then change. Waiting shows the saved state.
let pending = 0;
const waiting = new Set<() => void>();

export function saving<T>(save: Promise<T>): Promise<T> {
  pending++;
  return save.finally(() => {
    pending--;
    if (pending === 0) for (const done of [...waiting]) done();
  });
}

export function busy(): boolean {
  return pending > 0;
}

// Resolves once every save has answered, or after `cap` ms, whichever comes first.
export function whenSaved(cap = 4000): Promise<void> {
  if (pending === 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      waiting.delete(done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, cap);
    waiting.add(done);
  });
}

// Asks for fresh data, but only when the site answers. Without a connection, Next's refresh gives up
// and loads the page again from scratch, which swaps the whole app for the browser's "No internet"
// page. So this first asks for something tiny, and does nothing if that fails.
export async function refreshIfReachable(refresh: () => void) {
  try {
    await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store" });
  } catch {
    return;
  }
  refresh();
}
