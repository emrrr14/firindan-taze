import { Kabuk } from "@/components/Kabuk";

/** Page frame for a tool that is not built yet. */
export function BosArac({ baslik, kimIcin }: { baslik: string; kimIcin: string }) {
  return (
    <div className="max-w-[760px]">
      <p className="text-[15px] text-karamel">{kimIcin}</p>
      <h1 className="text-[28px] md:text-[32px]">{baslik}</h1>
      <div className="mt-6 flex items-center gap-3 rounded-card border border-cizgi bg-beyaz p-5">
        <Kabuk className="size-6 text-karamel" />
        <p>Bu araç birazdan hazır.</p>
      </div>
    </div>
  );
}
