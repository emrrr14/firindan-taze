import { useEffect, useState } from "react";

import { Kurabiye } from "@/components/Kurabiye";
import { cn } from "@/lib/utils";

const KATMAN = "col-start-1 row-start-1";

/** Whole seconds since the component appeared; the only progress that can be measured. */
function useGecenSaniye(): number {
  const [saniye, setSaniye] = useState(0);
  useEffect(() => {
    const baslangic = Date.now();
    const sayac = window.setInterval(
      () => setSaniye(Math.floor((Date.now() - baslangic) / 1000)),
      1000,
    );
    return () => window.clearInterval(sayac);
  }, []);
  return saniye;
}

/**
 * Loading state: three moulds that fill with dough and bake, one after another, next to a
 * message that says what is being prepared. The answer arrives in one piece, so there is
 * no percentage: after 5 s the elapsed time shows, after 20 s a line says it is taking long.
 */
export function Firinda({ mesaj, className }: { mesaj: string; className?: string }) {
  const saniye = useGecenSaniye();
  return (
    <div role="status" className={cn("flex items-center gap-3 text-kabuk", className)}>
      <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => {
          const gecikme = { animationDelay: `${i * 0.18}s` };
          return (
            <span key={i} className="inline-grid">
              <Kurabiye ince boyut={26} durum="bos" className={KATMAN} />
              <Kurabiye
                ince
                boyut={26}
                durum="hamur"
                className={cn(KATMAN, "animate-hamurlan")}
                style={gecikme}
              />
              {/* Hidden under reduced motion: the static state is three dough shells. */}
              <Kurabiye
                ince
                boyut={26}
                durum="pisti"
                className={cn(KATMAN, "animate-pis motion-reduce:hidden")}
                style={gecikme}
              />
            </span>
          );
        })}
      </span>
      <span className="min-w-0">
        <span>{mesaj}</span>
        {/* Not read out every second: the message above is announced once. */}
        {saniye >= 5 ? (
          <span
            aria-hidden="true"
            className="ml-2 whitespace-nowrap text-[15px] text-ikincil tabular-nums"
          >
            {saniye} sn
          </span>
        ) : null}
        {saniye >= 20 ? (
          <span className="block text-[15px] text-ikincil">
            Biraz uzun sürdü; hâlâ hazırlanıyor.
          </span>
        ) : null}
      </span>
    </div>
  );
}
