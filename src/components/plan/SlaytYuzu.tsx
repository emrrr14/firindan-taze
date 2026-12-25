import type { CSSProperties } from "react";

import { CizimSvg } from "@/components/plan/CizimSvg";
import { Kurabiye } from "@/components/Kurabiye";
import type { Slayt } from "@/lib/plan-schema";
import { slaytDuzeni } from "@/lib/slayt-duzeni";
import { matematikYaz } from "@/lib/matematik-yazi";
import { cn } from "@/lib/utils";

/**
 * What students see of a slide: the same face in the plan (as a preview), in the presentation
 * and, shape by shape, in the PowerPoint file. Teacher notes and minutes are never on it.
 */
export function SlaytYuzu({
  slayt,
  sira,
  toplam,
  className,
  sunumda = false,
}: {
  slayt: Slayt;
  sira: number;
  toplam: number;
  className?: string;
  /** In the presentation the title is the page's heading. */
  sunumda?: boolean;
}) {
  const d = slaytDuzeni(slayt, sira);
  const Baslik = sunumda ? "h2" : "p";
  return (
    <div className={cn("slayt", className)}>
      <div
        className={cn("slayt-yuz", `slayt-${d.tur}`, d.cizim && "slayt-cizimli")}
        style={
          {
            "--bp": d.baslikPunto,
            "--mp": d.maddePunto,
            "--cp": d.cikisPunto,
          } as CSSProperties
        }
      >
        {d.tur === "giris" ? <Kurabiye ince durum="pisti" className="slayt-marka" /> : null}
        <Baslik className="slayt-baslik">{matematikYaz(d.baslik)}</Baslik>
        <ul className="slayt-maddeler">
          {d.maddeler.map((m, i) => (
            <li key={i}>{matematikYaz(m)}</li>
          ))}
        </ul>
        {d.cizim ? (
          <div className="slayt-cizim">
            <CizimSvg cizim={d.cizim} cevapsiz={d.cevapsiz} />
          </div>
        ) : null}
        {d.cikisSorusu ? (
          <div className="slayt-cikis-paneli">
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
