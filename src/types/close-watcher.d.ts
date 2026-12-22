// The browser's way to hear the phone's Back (and Esc) for a popup. Chrome has it; TypeScript's own
// types don't yet, and some browsers don't have it, so check for it first (ui.tsx Sheet).
interface CloseWatcher extends EventTarget {
  onclose: ((event: Event) => void) | null;
  requestClose(): void;
  destroy(): void;
}
declare const CloseWatcher: (new () => CloseWatcher) | undefined;
