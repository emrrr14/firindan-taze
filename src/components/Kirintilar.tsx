import { Kurabiye } from "@/components/Kurabiye";

/** A row of small madeleines, baked up to `dolu`. Always shown next to a text label. */
export function Kirintilar({ dolu, toplam }: { dolu: number; toplam: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: toplam }, (_, i) => (
        <Kurabiye key={i} ince boyut={20} durum={i < dolu ? "pisti" : "bos"} />
      ))}
    </span>
  );
}
