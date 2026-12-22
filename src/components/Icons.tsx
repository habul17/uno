// Uno's icons: one line, round ends, in the color of the text around them.

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export function PlusIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function GearIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" {...line}>
      <path d="M10.2 4.6 10.6 2.1h2.8l.4 2.5 2.1.9L18 4l2 2-1.5 2.1.9 2.1 2.5.4v2.8l-2.5.4-.9 2.1L20 18l-2 2-2.1-1.5-2.1.9-.4 2.5h-2.8l-.4-2.5-2.1-.9L6 20l-2-2 1.5-2.1-.9-2.1-2.5-.4v-2.8l2.5-.4.9-2.1L4 6l2-2 2.1 1.5z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function BinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" {...line}>
      <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
    </svg>
  );
}

export function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" {...line}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg className="lock" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
