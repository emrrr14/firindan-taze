import { Check } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

export type Bolum = { id: string; ad: string; onayli?: boolean; alt?: boolean };

/** The section whose top edge was passed last while scrolling. */
function useGorunenBolum(idler: string): string | null {
  const [gorunen, setGorunen] = useState<string | null>(null);
  useEffect(() => {
    const liste = idler.split("|").filter(Boolean);
    let bekleyen = 0;
    const olc = () => {
      bekleyen = 0;
      let son = liste[0] ?? null;
      for (const id of liste) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 220) son = id;
      }
      // At the end of the page the last section may be too short to reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        son = liste[liste.length - 1] ?? son;
      }
      setGorunen(son);
    };
    const kaydi = () => {
      bekleyen ||= requestAnimationFrame(olc);
    };
    olc();
    window.addEventListener("scroll", kaydi, { passive: true });
    window.addEventListener("resize", kaydi);
    return () => {
      cancelAnimationFrame(bekleyen);
      window.removeEventListener("scroll", kaydi);
      window.removeEventListener("resize", kaydi);
    };
  }, [idler]);
  return gorunen;
}

function bolumeGit(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const sade = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: sade ? "auto" : "smooth" });
}

/** Where the teacher is in the plan: a list beside it on wide screens, a menu on narrow ones. */
export function BolumGezinme({ bolumler }: { bolumler: Bolum[] }) {
  const gorunen = useGorunenBolum(bolumler.map((b) => b.id).join("|"));
  return (
    <>
      <nav aria-label="Planın bölümleri" className="yazdirma-gizle hidden min-[1040px]:block">
        <ul className="sticky top-24 flex flex-col gap-0.5 text-[15px]">
          {bolumler.map((b) => (
            <li key={b.id}>
              <a
                href={`#${b.id}`}
                aria-current={gorunen === b.id ? "location" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  bolumeGit(b.id);
                }}
                className={cn(
                  "flex min-h-10 items-center justify-between gap-2 rounded-control py-1.5 pr-2 transition-colors duration-150 hover:bg-yumusak",
                  b.alt ? "pl-6" : "pl-3",
                  gorunen === b.id ? "bg-yumusak font-medium text-baglanti" : "text-kabuk",
                )}
              >
                {b.ad}
                {b.onayli ? (
                  <>
                    <Check className="size-4 shrink-0 text-fistik" strokeWidth={2.25} aria-hidden />
                    <span className="sr-only">(onaylandı)</span>
                  </>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="yazdirma-gizle min-[1040px]:hidden">
        <label className="flex items-center gap-3 text-[15px] font-medium">
          Bölüm
          <select
            value={gorunen ?? ""}
            onChange={(e) => bolumeGit(e.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-control border border-cizgi bg-beyaz px-3 text-[16px] font-normal"
          >
            {bolumler.map((b) => (
              <option key={b.id} value={b.id}>
                {b.alt ? "– " : ""}
                {b.ad}
                {b.onayli ? " ✓" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
