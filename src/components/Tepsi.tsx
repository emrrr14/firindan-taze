import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, CornerLeftUp, Pencil, Sprout } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";

import { KurabiyeResmi } from "@/components/KurabiyeResmi";
import { dersAnahtari, type Ders } from "@/lib/lesson-context";
import { bolumSayisi, onayliSayisi } from "@/lib/plan-blocks";
import { gorunenPlan } from "@/lib/plan-kayit";
import { dersinYeniSinyalleri, sinyalleriOku } from "@/lib/sinyaller";
import { usePlanlar } from "@/lib/use-planlar";

const GOZLER = [
  {
    yol: "/hazirla",
    arac: "plan",
    ad: "Hazırla",
    kim: "Öğretmen için",
    aciklama: "Hedefler, 5 slayt ve tartışma sorularıyla ders planı",
  },
  {
    yol: "/sor",
    arac: "sohbet",
    ad: "Sor",
    kim: "Öğrenci için",
    aciklama: "Cevabı söylemeyen, ipucu veren düşünme ortağı",
  },
  {
    yol: "/degerlendir",
    arac: "yazi",
    ad: "Değerlendir",
    kim: "Öğretmen için",
    aciklama: "Öğrenci yazısına ölçüt ölçüt geri bildirim taslağı",
  },
] as const;

const DegerlendirmeOzetiSema = z.object({
  sinif: z.number(),
  onay: z.object({ olcutler: z.boolean(), yorumlar: z.boolean(), not: z.boolean() }),
});

type OturumDurumu = {
  kompozisyon: "yok" | "taslak" | "onayli";
  /** Student signals for this lesson the teacher has not acted on. */
  sinyal: number;
};
type Durum = OturumDurumu & {
  /** Approved sections of this lesson's plan (the one the plan page shows), or null. */
  plan: { onayli: number; toplam: number } | null;
};

const BOS_DURUM: OturumDurumu = { kompozisyon: "yok", sinyal: 0 };

function oku(depo: Storage, anahtar: string): unknown {
  try {
    const ham = depo.getItem(anahtar);
    return ham ? (JSON.parse(ham) as unknown) : null;
  } catch {
    return null;
  }
}

/** What the saved work says about each well: only read, never changed, here. */
function useTepsiDurumu(ders: Ders | null): Durum {
  const [durum, setDurum] = useState<OturumDurumu>(BOS_DURUM);
  const { depo } = usePlanlar();
  const sinif = ders?.sinif;
  const anahtar = ders ? dersAnahtari(ders) : null;

  useEffect(() => {
    if (sinif === undefined || anahtar === null) {
      setDurum(BOS_DURUM);
      return;
    }
    const sonuc = DegerlendirmeOzetiSema.safeParse(
      oku(window.sessionStorage, "firindan-taze:degerlendirme"),
    );
    // The essay badge shows only for an evaluation made at this lesson's grade.
    const onay = sonuc.success && sonuc.data.sinif === sinif ? sonuc.data.onay : null;
    setDurum({
      sinyal: dersinYeniSinyalleri(sinyalleriOku(), anahtar).length,
      kompozisyon: !onay ? "yok" : onay.olcutler && onay.yorumlar && onay.not ? "onayli" : "taslak",
    });
  }, [sinif, anahtar]);

  // The plan badge follows the saved plans: the same plan the plan page opens for this lesson.
  // Sections the teacher added from signals count like the nine blocks.
  const kayit = anahtar === null ? null : gorunenPlan(depo, anahtar);
  return {
    ...durum,
    plan: kayit
      ? { onayli: onayliSayisi(kayit.onay, kayit.ekler), toplam: bolumSayisi(kayit.ekler) }
      : null,
  };
}

export type TepsiYolu = (typeof GOZLER)[number]["yol"];

export function Tepsi({
  ders,
  hazir,
  onUzerinde,
}: {
  ders: Ders | null;
  hazir: boolean;
  /** The tool under the pointer or the keyboard focus; null when neither is on the tray. */
  onUzerinde?: (yol: TepsiYolu | null) => void;
}) {
  const durum = useTepsiDurumu(ders);

  const gozDurumu = (
    yol: (typeof GOZLER)[number]["yol"],
  ): { pisti: boolean; rozet: string | null; sinyal: number } => {
    if (yol === "/hazirla") {
      if (durum.plan === null) return { pisti: false, rozet: null, sinyal: durum.sinyal };
      const { onayli, toplam } = durum.plan;
      return {
        pisti: onayli === toplam,
        rozet: `${onayli}/${toplam} onaylandı`,
        sinyal: durum.sinyal,
      };
    }
    if (yol === "/degerlendir") {
      if (durum.kompozisyon === "yok") return { pisti: false, rozet: null, sinyal: 0 };
      const onayli = durum.kompozisyon === "onayli";
      return { pisti: onayli, rozet: onayli ? "Onaylandı" : "Taslak hazır", sinyal: 0 };
    }
    return { pisti: false, rozet: null, sinyal: 0 };
  };

  return (
    <div>
      <div role="group" aria-label="Araçlar" className="tepsi">
        <ul
          className="tepsi-gozler"
          onMouseLeave={() => onUzerinde?.(null)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) onUzerinde?.(null);
          }}
        >
          {GOZLER.map((g, i) => {
            const { pisti, rozet, sinyal } = gozDurumu(g.yol);
            const icerik: ReactNode = (
              <>
                <KurabiyeResmi
                  arac={g.arac}
                  durum={!ders ? "bos" : pisti ? "pisti" : "hamur"}
                  className="tepsi-resim"
                />
                <span className="tepsi-yazi">
                  <span className="tepsi-ad">
                    {g.ad}
                    {ders ? <ArrowRight className="size-5" strokeWidth={2} aria-hidden /> : null}
                  </span>
                  <span className="tepsi-kim">{g.kim}</span>
                  <span className="tepsi-aciklama">{g.aciklama}</span>
                  {rozet || sinyal > 0 ? (
                    <span className="tepsi-rozetler">
                      {rozet ? (
                        <span className={pisti ? "tepsi-rozet tepsi-rozet-pisti" : "tepsi-rozet"}>
                          {pisti ? (
                            <Check className="size-4" strokeWidth={2} aria-hidden />
                          ) : (
                            <Pencil className="size-3.5" strokeWidth={2} aria-hidden />
                          )}
                          {rozet}
                        </span>
                      ) : null}
                      {sinyal > 0 ? (
                        <span className="tepsi-rozet tepsi-rozet-sinyal">
                          <Sprout className="size-4" strokeWidth={2} aria-hidden />
                          {sinyal} öğrenci sinyali
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </span>
              </>
            );
            return (
              <li key={g.yol} className="tepsi-hucre">
                {ders ? (
                  <Link
                    to={g.yol}
                    className="tepsi-goz"
                    onMouseEnter={() => onUzerinde?.(g.yol)}
                    onFocus={() => onUzerinde?.(g.yol)}
                  >
                    {icerik}
                  </Link>
                ) : (
                  <div className="tepsi-goz">{icerik}</div>
                )}
                {i < GOZLER.length - 1 ? (
                  <svg viewBox="0 0 32 20" className="tepsi-gecis" aria-hidden="true">
                    <path
                      d="M2 10h24M19 3l8 7-8 7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="tepsi-donus">
          <CornerLeftUp className="mt-0.5 size-5 shrink-0 text-bal" strokeWidth={2} aria-hidden />
          <span>Öğrencinin takıldığı yer derse döner</span>
        </p>
      </div>
      <p className="mt-7 min-h-[24px] text-[15px] text-ikincil">
        {!hazir
          ? null
          : ders
            ? "Açık renk kurabiye taslak, altın renk onayladığınız iş demek. Son söz sizde."
            : "Tepsi boş. Dersi seçince üç kalıp da dolar."}
      </p>
    </div>
  );
}
