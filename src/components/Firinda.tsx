import { Kurabiye } from "@/components/Kurabiye";
import { cn } from "@/lib/utils";

const KATMAN = "col-start-1 row-start-1";

/** Loading state: three moulds that fill with dough and bake, one after another. */
export function Firinda({ className }: { className?: string }) {
  return (
    <div role="status" className={cn("flex items-center gap-3 text-kabuk", className)}>
      <span className="flex items-center gap-1" aria-hidden="true">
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
      <span>Fırında…</span>
    </div>
  );
}
