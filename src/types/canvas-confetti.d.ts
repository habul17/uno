// The few options Uno passes to canvas-confetti (it ships no types of its own).
declare module "canvas-confetti" {
  type Options = {
    particleCount?: number;
    spread?: number;
    startVelocity?: number;
    gravity?: number;
    decay?: number;
    ticks?: number;
    scalar?: number;
    origin?: { x?: number; y?: number };
    colors?: string[];
    zIndex?: number;
    disableForReducedMotion?: boolean;
  };
  const confetti: (options?: Options) => Promise<null> | null;
  export default confetti;
}
