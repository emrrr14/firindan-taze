import type { CSSProperties } from "react";

const BUYUK = {
  dis: "M6.75 31 A8.2 8.2 0 0 1 9.86 19.38 A8.2 8.2 0 0 1 18.37 10.86 A8.2 8.2 0 0 1 30 7.75 A8.2 8.2 0 0 1 41.62 10.86 A8.2 8.2 0 0 1 50.14 19.37 A8.2 8.2 0 0 1 53.25 31 C54.75 53 48 68 40 72 Q30 78.5 20 72 C12 68 5.25 53 6.75 31Z",
  sirtlar: [
    "M23.76 67.5Q14.19 47.21 10.47 20.92",
    "M26.88 67.5Q21.01 43.08 18.72 12.67",
    "M30 67.5Q30 41.57 30 9.65",
    "M33.12 67.5Q38.99 43.08 41.28 12.67",
    "M36.24 67.5Q45.81 47.21 49.53 20.92",
  ],
  disKalinlik: 2,
  sirtKalinlik: 2.2,
};

const INCE = {
  dis: "M6.75 31 A12.5 12.5 0 0 1 13.56 14.56 A12.5 12.5 0 0 1 30 7.75 A12.5 12.5 0 0 1 46.44 14.56 A12.5 12.5 0 0 1 53.25 31 C54.75 53 48 68 40 72 Q30 78.5 20 72 C12 68 5.25 53 6.75 31Z",
  sirtlar: [
    "M24.8 67.5Q17.06 44.88 14.05 16.25",
    "M30 67.5Q30 41.57 30 9.65",
    "M35.2 67.5Q42.94 44.88 45.95 16.25",
  ],
  disKalinlik: 2.6,
  sirtKalinlik: 3.6,
};

export type KurabiyeDurumu = "bos" | "hamur" | "pisti";

function renkler(durum: KurabiyeDurumu, zemin: "acik" | "tepsi") {
  if (durum === "pisti") return { dolgu: "#E8A020", cizgi: "#B56F08", sirt: "#B56F08" };
  if (durum === "hamur") return { dolgu: "#F6E7C8", cizgi: "#8A4B12", sirt: "#DCC592" };
  if (zemin === "tepsi") return { dolgu: "#161E2A", cizgi: "#111827", sirt: "#263244" };
  return { dolgu: "#FAF8F5", cizgi: "#D8CFC4", sirt: "#D8CFC4" };
}

/** The app's own mark: a madeleine. Empty mould, raw dough (draft) or baked (approved). */
export function Kurabiye({
  durum,
  zemin = "acik",
  boyut,
  ince = false,
  className,
  style,
}: {
  durum: KurabiyeDurumu;
  /** Light page or the dark tray; only changes the empty mould. */
  zemin?: "acik" | "tepsi";
  /** Height in px; width is 0.75 of it. Leave out to size it from CSS. */
  boyut?: number;
  /** The 3-rib version, for sizes under 40px. */
  ince?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const sekil = ince ? INCE : BUYUK;
  const renk = renkler(durum, zemin);
  const olcu = boyut === undefined ? {} : { height: boyut, width: boyut * 0.75 };
  return (
    <svg
      viewBox="0 0 60 80"
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : "shrink-0"}
      style={{ ...olcu, ...style }}
    >
      <path
        d={sekil.dis}
        fill={renk.dolgu}
        stroke={renk.cizgi}
        strokeWidth={sekil.disKalinlik}
        strokeLinejoin="round"
        {...(durum === "hamur" ? { strokeDasharray: "4 3.2" } : {})}
      />
      {sekil.sirtlar.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke={renk.sirt}
          strokeWidth={sekil.sirtKalinlik}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
