import { Link } from "@tanstack/react-router";
import { FileCheck2, MessageCircle, NotebookPen } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";

import { Kurabiye } from "@/components/Kurabiye";
import { dersAnahtari, type Ders } from "@/lib/lesson-context";
import { bolumSayisi, onayliSayisi } from "@/lib/plan-blocks";
import { gorunenPlan } from "@/lib/plan-kayit";
import { dersinYeniSinyalleri, sinyalleriOku } from "@/lib/sinyaller";
import { usePlanlar } from "@/lib/use-planlar";

const GOZLER = [
  {
    yol: "/hazirla",
    simge: NotebookPen,
    ad: "Ders planı",
    kim: "Öğretmen için",
    aciklama: "Hedefler, 5 slayt, tartışma soruları",
  },
  {
    yol: "/sor",
    simge: MessageCircle,
    ad: "Soru sor",
    kim: "Öğrenci için",
    aciklama: "Cevap yerine ipucu veren düşünme ortağı",
  },
  {
    yol: "/degerlendir",
    simge: FileCheck2,
    ad: "Kompozisyon",
    kim: "Öğretmen için",
    aciklama: "Ölçütler, metin üstü notlar, öğrenciye not",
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

export function Tepsi({ ders, hazir }: { ders: Ders | null; hazir: boolean }) {
  const durum = useTepsiDurumu(ders);

  const gozDurumu = (
    yol: (typeof GOZLER)[number]["yol"],
  ): { pisti: boolean; rozet: string | null; ekRozet?: string } => {
    if (yol === "/hazirla") {
      const ek = durum.sinyal > 0 ? { ekRozet: `${durum.sinyal} öğrenci sinyali` } : {};
      if (durum.plan === null) return { pisti: false, rozet: null, ...ek };
      const { onayli, toplam } = durum.plan;
      return { pisti: onayli === toplam, rozet: `${onayli}/${toplam} onaylandı`, ...ek };
    }
    if (yol === "/degerlendir") {
      if (durum.kompozisyon === "yok") return { pisti: false, rozet: null };
      const onayli = durum.kompozisyon === "onayli";
      return { pisti: onayli, rozet: onayli ? "Onaylandı" : "Taslak hazır" };
    }
    return { pisti: false, rozet: null };
  };

  return (
    <div>
      <div role="group" aria-label="Araçlar" className={ders ? "tepsi" : "tepsi tepsi-bos"}>
        {GOZLER.map((g, i) => {
          const { pisti, rozet, ekRozet } = gozDurumu(g.yol);
          const icerik: ReactNode = (
            <>
              <span className="tepsi-hucre">
                <Kurabiye durum="bos" zemin="tepsi" className="tepsi-alt" />
                {ders ? (
                  <Kurabiye
                    durum={pisti ? "pisti" : "hamur"}
                    className="tepsi-ust"
                    style={{ animationDelay: `${i * 70}ms` }}
                  />
                ) : null}
              </span>
              <span className="tepsi-yazi">
                <span className="tepsi-kim">
                  {/* One small sign per tool, so the three wells differ at a glance. */}
                  <g.simge
                    className="mr-1.5 inline size-4 align-[-3px]"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  {g.kim}
                </span>
                <span className="tepsi-ad">{g.ad}</span>
                <span className="tepsi-aciklama">{g.aciklama}</span>
                {rozet ? (
                  <span className={pisti ? "tepsi-rozet tepsi-rozet-pisti" : "tepsi-rozet"}>
                    {rozet}
                  </span>
                ) : null}
                {ekRozet ? <span className="tepsi-rozet">{ekRozet}</span> : null}
              </span>
            </>
          );
          return ders ? (
            <Link key={g.yol} to={g.yol} className="tepsi-goz">
              {icerik}
            </Link>
          ) : (
            <div key={g.yol} className="tepsi-goz">
              {icerik}
            </div>
          );
        })}
      </div>
      <p className="mt-8 min-h-[24px] text-[15px] text-ikincil">
        {!hazir
          ? null
          : ders
            ? "Açık renk kurabiye taslak, altın renk onayladığınız iş demek."
            : "Tepsi boş. Dersi seçince üç kalıp da dolar."}
      </p>
    </div>
  );
}
