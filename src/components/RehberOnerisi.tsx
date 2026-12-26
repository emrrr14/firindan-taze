import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

import { RehberGorseli } from "@/components/RehberGorseli";
import type { Poz } from "@/lib/rehber";
import { useRehber } from "@/lib/use-rehber";
import { cn } from "@/lib/utils";

/** A suggestion of the guide: who says it, at most two sentences, and what can be done. */
export function RehberOnerisi({
  poz,
  baslik,
  metin,
  eylemler,
  children,
  className,
  onEkranda,
}: {
  poz: Poz;
  baslik: string;
  metin: string;
  /** One main action and, when it can be put off, one more. */
  eylemler?: ReactNode;
  /** An optional panel, opened inside the card. */
  children?: ReactNode;
  className?: string;
  /** Tells whether the card is on screen, so the guide is drawn in one place only. */
  onEkranda?: (ekranda: boolean) => void;
}) {
  const kart = useRef<HTMLElement>(null);
  const bildir = useRef(onEkranda);
  bildir.current = onEkranda;
  const izle = onEkranda !== undefined;
  useEffect(() => {
    const el = kart.current;
    if (!izle || !el || typeof IntersectionObserver === "undefined") return;
    const gozcu = new IntersectionObserver((k) => {
      bildir.current?.(k[k.length - 1]?.isIntersecting ?? false);
    });
    gozcu.observe(el);
    return () => {
      gozcu.disconnect();
      bildir.current?.(false);
    };
  }, [izle]);
  const { hareketli } = useRehber();
  return (
    <aside
      ref={kart}
      aria-label="Ders rehberi"
      className={cn(
        hareketli && "belir",
        "yazdirma-gizle grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 rounded-card border border-yumusak-cizgi bg-yumusak p-3 sm:gap-x-5 sm:p-4",
        className,
      )}
    >
      <RehberGorseli
        poz={poz}
        className={cn(
          "w-14 self-start sm:w-[88px] sm:self-center",
          eylemler ? "sm:row-span-2" : null,
        )}
      />
      <div className="min-w-0 max-w-[62ch]">
        <p className="font-display text-[20px] font-semibold leading-tight">{baslik}</p>
        <p className="mt-1">{metin}</p>
      </div>
      {eylemler ? (
        <div className="col-span-2 flex flex-col gap-2 sm:col-span-1 sm:col-start-2 sm:flex-row sm:flex-wrap sm:items-center">
          {eylemler}
        </div>
      ) : null}
      {children ? <div className="col-span-2 sm:col-span-1 sm:col-start-2">{children}</div> : null}
    </aside>
  );
}
