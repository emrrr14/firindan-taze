import { ArrowRight } from "lucide-react";

import { ortancaOrnegi, ortancaOrnegiMetni } from "@/lib/rehber";
import { sayiYaz } from "@/lib/cizim-hesap";
import { cn } from "@/lib/utils";

/** How the median of an even number of values is found, on numbers other than the exercise's. */
export function OrtancaOrnegi({ alistirma, id }: { alistirma?: number[]; id?: string }) {
  const o = ortancaOrnegi(alistirma);
  return (
    <div
      id={id}
      className="belir rounded-control border border-yumusak-cizgi bg-beyaz p-3 text-kabuk sm:p-4"
    >
      <div aria-hidden="true" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {o.sayilar.map((n, i) => (
          <span
            key={n}
            className={cn(
              "grid h-10 min-w-10 sm:h-11 sm:min-w-11 place-items-center rounded-control border px-2 font-display text-[20px] font-semibold",
              i === 1 || i === 2 ? "border-bal bg-tereyagi" : "border-cizgi bg-beyaz text-ikincil",
            )}
          >
            {sayiYaz(n)}
          </span>
        ))}
        <ArrowRight className="size-5 text-baglanti" strokeWidth={2} />
        <span className="grid h-10 min-w-10 sm:h-11 sm:min-w-11 place-items-center rounded-control bg-bal px-2 font-display text-[22px] font-semibold">
          {sayiYaz(o.ortanca)}
        </span>
      </div>
      <p className="mt-2 max-w-[60ch]">{ortancaOrnegiMetni(o)}</p>
    </div>
  );
}
