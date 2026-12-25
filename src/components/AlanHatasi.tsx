import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";

/** A form error: always an icon plus text, announced to screen readers. */
export function AlanHatasi({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-[15px] text-tugla">
      {children ? (
        <>
          <AlertCircle className="mt-1 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span>{children}</span>
        </>
      ) : null}
    </p>
  );
}
