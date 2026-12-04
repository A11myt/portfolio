import { ReactNode } from "react";

/**
 * Visibly marks text that Jason still has to replace with his own legal copy.
 * Search for `<Placeholder` to find every spot that needs real content.
 */
export default function Placeholder({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border border-dashed border-[var(--color-accent)] px-1 text-[var(--color-accent)]">
      [{children}]
    </span>
  );
}
