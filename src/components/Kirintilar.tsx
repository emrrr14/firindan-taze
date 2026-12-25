import { Kabuk } from "@/components/Kabuk";

/** A row of small shells, filled up to `dolu`. Always shown next to a text label. */
export function Kirintilar({ dolu, toplam }: { dolu: number; toplam: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: toplam }, (_, i) => (
        <Kabuk key={i} dolu={i < dolu} className="size-[18px] text-karamel" />
      ))}
    </span>
  );
}
