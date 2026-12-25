import { Clock, Sprout } from "lucide-react";
import type { ReactNode } from "react";

/**
 * What the next lesson should pick up again: the misconception, where it shows in the essay,
 * why it matters and a short activity. AI output: a draft until the teacher adds it to a plan.
 */
export function SonrakiDersOnerisi({
  yanilgi,
  kanit,
  neden,
  etkinlik,
  sureDk,
  hedefPlan,
  children,
}: {
  yanilgi: string;
  /** The student's own words, shown only here, beside the essay they come from. */
  kanit?: string | undefined;
  neden?: string | undefined;
  etkinlik: string;
  sureDk: number;
  /** The plan the activity would go into, when there is one for this lesson. */
  hedefPlan?: string | undefined;
  /** The actions, or what happened. */
  children: ReactNode;
}) {
  return (
    <section
      id="pekistirme"
      aria-labelledby="pekistirme-baslik"
      className="scroll-mt-28 overflow-hidden rounded-card border border-mercan bg-beyaz"
    >
      <div className="flex items-center gap-3 bg-yumusak px-4 py-3 sm:px-6">
        <Sprout className="size-6 shrink-0 text-baglanti" strokeWidth={1.75} aria-hidden />
        <h2 id="pekistirme-baslik" className="text-[24px]">
          Bir sonraki ders için öneri
        </h2>
      </div>
      <div className="grid gap-x-10 gap-y-5 p-4 sm:p-6 min-[860px]:grid-cols-2">
        <div>
          <h3 className="text-[18px]">Öğrenci neyi yanlış anlamış?</h3>
          <p className="mt-1 break-words text-[17px]">{yanilgi}</p>
          {kanit ? (
            <blockquote className="mt-3 border-l-4 border-mercan pl-3 text-[16px]">
              <p className="break-words">“{kanit}”</p>
              <footer className="text-[14px] text-ikincil">Öğrencinin yazısından</footer>
            </blockquote>
          ) : null}
          {neden ? (
            <>
              <h3 className="mt-4 text-[18px]">Neden önemli?</h3>
              <p className="mt-1 break-words text-[16px]">{neden}</p>
            </>
          ) : null}
        </div>
        <div>
          <h3 className="text-[18px]">Sınıfta ne yapılabilir?</h3>
          <p className="mt-1 break-words text-[17px]">{etkinlik}</p>
          <p className="mt-3 flex items-start gap-2 text-[15px] text-ikincil">
            <Clock className="mt-0.5 size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
            <span className="min-w-0 break-words">
              {sureDk} dakika{hedefPlan ? ` · Eklenecek plan: ${hedefPlan}` : ""}
            </span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">{children}</div>
        </div>
      </div>
    </section>
  );
}
