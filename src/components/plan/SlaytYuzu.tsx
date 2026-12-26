import { useMemo } from "react";
import type { CSSProperties } from "react";

import { CizimSvg } from "@/components/plan/CizimSvg";
import { SekilSvg } from "@/components/plan/SekilSvg";
import { Kurabiye } from "@/components/Kurabiye";
import type { CizimDurumu } from "@/lib/cizim-durum";
import { sigdir } from "@/lib/metin-olcu";
import { motifCiz, motifMetni, motifSahnesi } from "@/lib/gorsel-motif";
import type { Slayt } from "@/lib/plan-schema";
import {
  KUTULAR,
  durumla,
  fikirKutulari,
  maddeAcik,
  sahneZemini,
  slaytDuzeni,
  varsayilanDurum,
  type Bolge,
  type Kutu,
  type SlaytTuru,
} from "@/lib/slayt-duzeni";
import { matematikYaz } from "@/lib/matematik-yazi";
import { cn } from "@/lib/utils";

const yer = (k: Kutu, ek: Record<string, number> = {}) =>
  ({ "--x": k.x, "--y": k.y, "--w": k.w, "--h": k.h, ...ek }) as CSSProperties;

function CizimBolgesi({ b, durum }: { b: Extract<Bolge, { t: "cizim" }>; durum: CizimDurumu }) {
  const d = useMemo(() => durumla(durum, b.secenek), [durum, b.secenek]);
  return (
    <div
      className={cn("slayt-bolge slayt-cizim", b.koyu && "slayt-cizim-koyu")}
      style={yer(b.kutu)}
    >
      <CizimSvg cizim={b.cizim} durum={d} tuval={{ en: b.kutu.w, boy: b.kutu.h }} />
    </div>
  );
}

function BolgeCiz({ b, tur, durum }: { b: Bolge; tur: SlaytTuru; durum: CizimDurumu }) {
  switch (b.t) {
    case "metin": {
      // A line that gives a later step away is not on the page before that step.
      const acik = b.maddeler.filter((m) => maddeAcik(m, durum));
      return (
        <ul
          className={cn(
            "slayt-bolge slayt-maddeler",
            b.isaretli && "slayt-isaretli",
            b.ortali && "slayt-ortali",
            b.panelli && "slayt-panelli",
          )}
          style={yer(b.kutu, { "--mp": b.punto })}
        >
          {acik.map((m, i) => (
            <li key={i}>{matematikYaz(m.metin)}</li>
          ))}
        </ul>
      );
    }
    case "cizim":
      return <CizimBolgesi b={b} durum={durum} />;
    case "panel":
      return <div className="slayt-bolge slayt-cizim-paneli" style={yer(b.kutu)} aria-hidden />;
    case "motif":
      return (
        <div className="slayt-bolge slayt-motif" style={yer(b.kutu)}>
          <SekilSvg
            sekiller={motifSahnesi(b.adlar, b.kutu.w, b.kutu.h, sahneZemini(tur))}
            en={b.kutu.w}
            boy={b.kutu.h}
            ad={`Çizim: ${motifMetni(b.adlar)}`}
          />
        </div>
      );
    case "fikir": {
      const ic = fikirKutulari(b.kutu, b.simge !== null);
      return (
        <div className="slayt-bolge slayt-fikir" style={yer(b.kutu, { "--mp": b.punto })}>
          {ic.simge && b.simge ? (
            <span className="slayt-ic slayt-fikir-simge" style={yer(ic.simge)}>
              <SekilSvg sekiller={motifCiz(b.simge, 100)} en={100} boy={100} />
            </span>
          ) : null}
          <p className="slayt-ic" style={yer(ic.metin)}>
            {matematikYaz(b.metin)}
          </p>
        </div>
      );
    }
  }
}

/**
 * What students see of a slide: the same face in the plan (as a preview), in the presentation
 * and, shape by shape, in the PowerPoint file. Teacher notes and minutes are never on it.
 */
export function SlaytYuzu({
  slayt,
  sira,
  toplam,
  ders,
  className,
  sunumda = false,
  durum,
  ipucuAcik = false,
  cevapAcik = false,
}: {
  slayt: Slayt;
  sira: number;
  toplam: number;
  /** The lesson's slides, for the last one: it repeats their pictures. */
  ders?: readonly Slayt[];
  className?: string;
  /** In the presentation the title is the page's heading. */
  sunumda?: boolean;
  /** How far the drawings are open; without it, the slide as nobody has clicked on it. */
  durum?: CizimDurumu;
  ipucuAcik?: boolean;
  cevapAcik?: boolean;
}) {
  const d = slaytDuzeni(slayt, sira, ders);
  const simdi = durum ?? varsayilanDurum(d);
  const Baslik = sunumda ? "h2" : "p";
  const cevaplar = cevapAcik ? d.cevaplar : [];
  const serit =
    cevaplar.length > 0
      ? { ad: "Cevap", metin: cevaplar.join(" ") }
      : ipucuAcik && d.ipucu
        ? { ad: "İpucu", metin: d.ipucu }
        : null;
  return (
    <div className={cn("slayt", className)}>
      <div
        className={cn(
          "slayt-yuz",
          `slayt-${d.tur}`,
          d.bolgeler.some((b) => b.t === "panel") && "slayt-iki-renk",
        )}
      >
        {d.tur === "giris" ? <Kurabiye ince durum="pisti" className="slayt-marka" /> : null}
        <Baslik
          className={cn("slayt-bolge slayt-baslik", d.baslikOrtali && "slayt-ortali")}
          style={yer(d.baslikKutusu, { "--bp": d.baslikPunto })}
        >
          {matematikYaz(d.baslik)}
        </Baslik>
        {d.bolgeler.map((b, i) => (
          <BolgeCiz key={i} b={b} tur={d.tur} durum={simdi} />
        ))}
        {serit ? (
          <p
            className="slayt-bolge slayt-serit"
            style={yer(KUTULAR.serit, {
              "--sp": sigdir(serit.metin, { en: 670, boy: 58 }, 23, 13, 1.2).punto,
            })}
          >
            <span className="slayt-serit-ad">{serit.ad}</span>
            <span>
              {matematikYaz(serit.metin.replace(/^\s*(?:cevap|yanıt|çözüm)\s*[:=]\s*/iu, ""))}
            </span>
          </p>
        ) : null}
        {d.cikisSorusu ? (
          <div
            className="slayt-bolge slayt-cikis-paneli"
            style={yer(d.cikisKutusu, { "--cp": d.cikisPunto })}
          >
            <p className="slayt-cikis-ad">Çıkış sorusu</p>
            <p className="slayt-cikis-soru">{matematikYaz(d.cikisSorusu)}</p>
          </div>
        ) : null}
        <span className="slayt-no" aria-hidden="true">
          {sira + 1} / {toplam}
        </span>
      </div>
    </div>
  );
}
