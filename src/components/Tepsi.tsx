import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";

import { Kurabiye } from "@/components/Kurabiye";
import { dersAnahtari, type Ders } from "@/lib/lesson-context";
import { BLOK_IDLERI } from "@/lib/plan-schema";

const GOZLER = [
  {
    yol: "/hazirla",
    ad: "Ders planı",
    kim: "Öğretmen için",
    aciklama: "Hedefler, 5 slayt, tartışma soruları",
  },
  {
    yol: "/sor",
    ad: "Soru sor",
    kim: "Öğrenci için",
    aciklama: "Cevap yerine ipucu veren düşünme ortağı",
  },
  {
    yol: "/degerlendir",
    ad: "Kompozisyon",
    kim: "Öğretmen için",
    aciklama: "Ölçütler, metin üstü notlar, öğrenciye not",
  },
] as const;

const PlanOzetiSema = z.object({
  girdi: z.object({
    sinif: z.number(),
    konu: z.string(),
    temaId: z.string().optional(),
    ciktiKodu: z.string().optional(),
  }),
  onay: z.record(z.string(), z.boolean()),
});
const DegerlendirmeOzetiSema = z.object({
  sinif: z.number(),
  onay: z.object({ olcutler: z.boolean(), yorumlar: z.boolean(), not: z.boolean() }),
});

type Durum = {
  /** Approved blocks of the saved plan for this lesson, or null when there is none. */
  plan: number | null;
  kompozisyon: "yok" | "taslak" | "onayli";
};

const BOS_DURUM: Durum = { plan: null, kompozisyon: "yok" };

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
  const [durum, setDurum] = useState<Durum>(BOS_DURUM);
  const sinif = ders?.sinif;
  const anahtar = ders ? dersAnahtari(ders) : null;

  useEffect(() => {
    if (sinif === undefined || anahtar === null) {
      setDurum(BOS_DURUM);
      return;
    }
    const plan = PlanOzetiSema.safeParse(oku(window.localStorage, "firindan-taze:plan"));
    const sonuc = DegerlendirmeOzetiSema.safeParse(
      oku(window.sessionStorage, "firindan-taze:degerlendirme"),
    );
    // The essay badge shows only for an evaluation made at this lesson's grade.
    const onay = sonuc.success && sonuc.data.sinif === sinif ? sonuc.data.onay : null;
    setDurum({
      plan:
        plan.success && dersAnahtari(plan.data.girdi) === anahtar
          ? BLOK_IDLERI.filter((id) => plan.data.onay[id] === true).length
          : null,
      kompozisyon: !onay
        ? "yok"
        : onay.olcutler && onay.yorumlar && onay.not
          ? "onayli"
          : "taslak",
    });
  }, [sinif, anahtar]);

  return durum;
}

export function Tepsi({ ders, hazir }: { ders: Ders | null; hazir: boolean }) {
  const durum = useTepsiDurumu(ders);
  const toplam = BLOK_IDLERI.length;

  const gozDurumu = (yol: (typeof GOZLER)[number]["yol"]): { pisti: boolean; rozet: string | null } => {
    if (yol === "/hazirla") {
      if (durum.plan === null) return { pisti: false, rozet: null };
      return { pisti: durum.plan === toplam, rozet: `${durum.plan}/${toplam} onaylandı` };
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
          const { pisti, rozet } = gozDurumu(g.yol);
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
                <span className="tepsi-kim">{g.kim}</span>
                <span className="tepsi-ad">{g.ad}</span>
                <span className="tepsi-aciklama">{g.aciklama}</span>
                {rozet ? (
                  <span className={pisti ? "tepsi-rozet tepsi-rozet-pisti" : "tepsi-rozet"}>
                    {rozet}
                  </span>
                ) : null}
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
