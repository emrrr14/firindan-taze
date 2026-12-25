import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

const DIS =
  "M12 21.5C8 21.5 3.2 17.5 2.6 11.5A2.6 2.6 0 0 1 5.6 7.6A2.5 2.5 0 0 1 9.6 5.4A2.6 2.6 0 0 1 14.4 5.4A2.5 2.5 0 0 1 18.4 7.6A2.6 2.6 0 0 1 21.4 11.5C20.8 17.5 16 21.5 12 21.5Z";
const SIRTLAR = "M12 19.5L6.2 9.4M12 19.5L10 7.2M12 19.5L14 7.2M12 19.5L17.8 9.4";

/** The app's own mark: a scalloped madeleine shell with five ridges. */
export function Kabuk({
  dolu = false,
  sirtRengi,
  className,
  style,
}: {
  dolu?: boolean;
  /** Ridge colour on a filled shell; defaults to the page cream. */
  sirtRengi?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cn("size-5 shrink-0", className)}
      {...(style ? { style } : {})}
    >
      <path
        d={DIS}
        fill={dolu ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path
        d={SIRTLAR}
        fill="none"
        stroke={dolu ? (sirtRengi ?? "var(--krem)") : "currentColor"}
        strokeWidth={1.25}
        strokeLinecap="round"
      />
    </svg>
  );
}
