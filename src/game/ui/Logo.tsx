import { cn } from "@/lib/utils";

/** The BATTLEZONE shield-and-chevrons mark. Matches public/favicon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-10", className)} aria-hidden="true">
      <path
        d="M32 6 54 16v18c0 12-9 20-22 24C19 54 10 46 10 34V16Z"
        fill="none"
        className="stroke-primary"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="m20 34 12-11 12 11M20 45l12-11 12 11"
        fill="none"
        className="stroke-foreground"
        strokeWidth="5"
      />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display font-bold leading-none tracking-wide", className)}>
      BATTLE<span className="text-primary">ZONE</span>
    </span>
  );
}
