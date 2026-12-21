// Rules for today that the browser and the server both check, so a tap feels instant
// and the server still has the last word.

export type Priority = { id: string; name: string; priority: number; open: boolean };

// The priority that has to be handled before something else can be ticked today, or null.
// A priority is handled once today has any mark on it: done, skipped or ✗.
// For priority k that means 1..k-1 (they unlock in order). For everything else: all of them.
export function blocker(priorities: Priority[], priority: number | null): Priority | null {
  const inOrder = [...priorities].sort((a, b) => a.priority - b.priority);
  for (const p of inOrder) {
    if (priority !== null && p.priority >= priority) break;
    if (p.open) return p;
  }
  return null;
}

// A routine is done once every one of its steps is ticked.
export function allChecked(stepIds: string[], checked: (id: string) => boolean): boolean {
  return stepIds.length > 0 && stepIds.every(checked);
}
