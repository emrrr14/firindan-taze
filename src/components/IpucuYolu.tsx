import { Kurabiye } from "@/components/Kurabiye";
import { cn } from "@/lib/utils";

/** What each of the three hints gives, in the order the assistant gives them. */
const ADIMLAR = ["Neye dikkat etmelisin", "İlk adım", "Benzer örnek"] as const;

/** Where the student is on the way to their own answer. `acik`: with the steps' names. */
export function IpucuYolu({ duzey, acik }: { duzey: number; acik: boolean }) {
  if (!acik) {
    return <span className="text-[15px] font-medium text-ikincil">İpucu {duzey}/3</span>;
  }
  return (
    <div className="belir w-full rounded-control border border-yumusak-cizgi bg-beyaz px-3 py-2">
      <p className="text-[15px] font-medium text-ikincil">İpucu {duzey}/3</p>
      <ol className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        {ADIMLAR.map((ad, i) => {
          const verildi = i < duzey;
          return (
            <li
              key={ad}
              className={cn(
                "inline-flex items-center gap-1.5 text-[15px]",
                verildi ? "font-medium text-kabuk" : "text-ikincil",
              )}
            >
              <Kurabiye ince boyut={20} durum={verildi ? "pisti" : "bos"} />
              {ad}
              <span className="sr-only">{verildi ? "(verildi)" : "(henüz verilmedi)"}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
