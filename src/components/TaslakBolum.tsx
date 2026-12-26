import { Check, Pencil } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DurumRozeti({ onayli }: { onayli: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[14px] font-medium",
        onayli ? "border-bal bg-tereyagi text-kabuk" : "border-karamel bg-hamur text-karamel",
      )}
    >
      {onayli ? (
        <Check className="size-4" strokeWidth={1.75} aria-hidden />
      ) : (
        <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
      )}
      {onayli ? "Onaylandı" : "Taslak"}
    </span>
  );
}

/** A part of AI output: dough-coloured draft until the teacher approves it. */
export function TaslakBolum({
  id,
  baslik,
  onayli,
  onOnayla,
  eylemler,
  children,
}: {
  /** Anchor for in-page links; the sticky lesson strip is cleared when jumping to it. */
  id?: string;
  baslik: string;
  onayli: boolean;
  onOnayla: () => void;
  /** Extra buttons shown next to "Onayla". */
  eylemler?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-label={baslik}
      className={cn(
        "scroll-mt-28 rounded-card border bg-beyaz p-4 transition-colors duration-300 sm:p-5",
        onayli ? "border-solid border-bal" : "border-dashed border-karamel",
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h2 className="text-[22px]">{baslik}</h2>
        <DurumRozeti onayli={onayli} />
      </div>
      <div className="mt-3">{children}</div>
      {!onayli || eylemler ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {onayli ? null : (
            <Button variant="secondary" onClick={onOnayla}>
              <Check strokeWidth={1.75} aria-hidden />
              Onayla
            </Button>
          )}
          {eylemler}
        </div>
      ) : null}
    </section>
  );
}
