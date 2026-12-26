import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PointerEvent } from "react";

import gorsel from "@/assets/rehber-pozlar.webp";
import { Kurabiye } from "@/components/Kurabiye";
import type { Poz } from "@/lib/rehber";
import { useRehber } from "@/lib/use-rehber";
import { cn } from "@/lib/utils";

// The four poses are one file, loaded once. Until it is here the guide's place stays empty at
// its full size; if it cannot be loaded, the app's own small shell stands in.
type Yukleme = "bekliyor" | "hazir" | "yok";
let yukleme: Yukleme = "bekliyor";
let istendi = false;
const aboneler = new Set<() => void>();

function yukle() {
  if (istendi && yukleme !== "yok") return;
  istendi = true;
  const resim = new Image();
  const bitir = (sonuc: Yukleme) => {
    yukleme = sonuc;
    for (const a of aboneler) a();
  };
  resim.onload = () => bitir("hazir");
  resim.onerror = () => bitir("yok");
  resim.src = gorsel;
}

function abone(a: () => void) {
  aboneler.add(a);
  yukle();
  return () => {
    aboneler.delete(a);
  };
}

const EN_COK_ACI = 2;
const EN_COK_KAYMA = 2;

/**
 * The guide in one pose. Decorative: what it means is always said in words next to it.
 * A new pose fades in on a second layer of the same size; the sprite itself never slides.
 */
export function RehberGorseli({
  poz,
  className,
  golge = true,
  durgun = false,
}: {
  poz: Poz;
  /** The size, as a width: "w-14 sm:w-20". */
  className?: string;
  /** The soft shadow it sits on. */
  golge?: boolean;
  /** Still whatever the preference says: in front of a class nothing moves by itself. */
  durgun?: boolean;
}) {
  const { okundu, gorunur, hareketli: tercihen } = useRehber();
  const hareketli = tercihen && !durgun;
  const durum = useSyncExternalStore(
    abone,
    () => yukleme,
    () => "bekliyor" as const,
  );
  const [katman, setKatman] = useState<{ pozlar: [Poz, Poz]; aktif: 0 | 1 }>({
    pozlar: [poz, poz],
    aktif: 0,
  });
  if (katman.pozlar[katman.aktif] !== poz) {
    // The hidden layer takes the new pose, then the two trade places.
    setKatman(
      katman.aktif === 0
        ? { pozlar: [katman.pozlar[0], poz], aktif: 1 }
        : { pozlar: [poz, katman.pozlar[1]], aktif: 0 },
    );
  }

  const govde = useRef<HTMLSpanElement>(null);
  const kare = useRef(0);
  useEffect(() => () => cancelAnimationFrame(kare.current), []);

  const yonel = (donusum: string) => {
    cancelAnimationFrame(kare.current);
    // Written to the element itself: moving the mouse renders nothing again.
    kare.current = requestAnimationFrame(() => {
      if (govde.current) govde.current.style.transform = donusum;
    });
  };
  const isaretciGeldi = (e: PointerEvent<HTMLSpanElement>) => {
    if (!hareketli || e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const sinirla = (n: number) => Math.max(-1, Math.min(1, n));
    const x = sinirla(((e.clientX - r.left) / r.width) * 2 - 1);
    const y = sinirla(((e.clientY - r.top) / r.height) * 2 - 1);
    yonel(
      `translate(${(x * EN_COK_KAYMA).toFixed(2)}px, ${(y * EN_COK_KAYMA * 0.5).toFixed(2)}px) rotate(${(x * EN_COK_ACI).toFixed(2)}deg)`,
    );
  };

  if (!gorunur) return null;

  return (
    <span
      aria-hidden="true"
      data-rehber={okundu ? poz : undefined}
      data-hareket={hareketli ? undefined : "yok"}
      className={cn(
        "rehber yazdirma-gizle",
        golge && okundu && durum === "hazir" && "rehber-golgeli",
        className,
      )}
      onPointerMove={isaretciGeldi}
      onPointerLeave={() => yonel("")}
    >
      {!okundu || durum === "bekliyor" ? null : durum === "yok" ? (
        <span className="grid size-full place-items-center">
          <Kurabiye ince boyut={34} durum="pisti" />
        </span>
      ) : (
        <span ref={govde} className="rehber-govde">
          <span className={cn("rehber-durus", poz === "onay" && "rehber-sevinc")}>
            {katman.pozlar.map((p, i) => (
              <span
                key={i}
                data-poz={p}
                data-aktif={i === katman.aktif ? "" : undefined}
                className="rehber-katman"
                style={{ backgroundImage: `url("${gorsel}")` }}
              />
            ))}
          </span>
        </span>
      )}
    </span>
  );
}
