import type { CSSProperties } from "react";

import type { Sekil } from "@/lib/sekiller";

const CAPA = { sol: "start", orta: "middle", sag: "end" } as const;

function OkUcu({ s }: { s: Extract<Sekil, { t: "cizgi" }> }) {
  const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
  const b = s.kalinlik * 3.2;
  const uc = (d: number) => `${s.x2 - b * Math.cos(a + d)},${s.y2 - b * Math.sin(a + d)}`;
  return <polygon points={`${s.x2},${s.y2} ${uc(0.5)} ${uc(-0.5)}`} fill={s.renk} />;
}

function SekilCiz({ s }: { s: Sekil }) {
  switch (s.t) {
    case "kutu":
      return (
        <rect
          x={s.x}
          y={s.y}
          width={s.w}
          height={s.h}
          rx={s.r ?? 0}
          fill={s.dolgu ?? "none"}
          stroke={s.cizgi ?? "none"}
          strokeWidth={s.kalinlik ?? 0}
          {...(s.kesik ? { strokeDasharray: "6 4" } : {})}
        />
      );
    case "elips":
      return (
        <ellipse
          cx={s.x + s.w / 2}
          cy={s.y + s.h / 2}
          rx={s.w / 2}
          ry={s.h / 2}
          fill={s.dolgu ?? "none"}
          stroke={s.cizgi ?? "none"}
          strokeWidth={s.kalinlik ?? 0}
        />
      );
    case "cizgi": {
      // The line stops inside its arrow head, so the tip stays sharp.
      const boy = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
      const kisalt = s.ok ? s.kalinlik * 2 : 0;
      return (
        <>
          <line
            x1={s.x1}
            y1={s.y1}
            x2={s.x2 - ((s.x2 - s.x1) / boy) * kisalt}
            y2={s.y2 - ((s.y2 - s.y1) / boy) * kisalt}
            stroke={s.renk}
            strokeWidth={s.kalinlik}
            {...(s.kesik ? { strokeDasharray: "5 4" } : {})}
          />
          {s.ok ? <OkUcu s={s} /> : null}
        </>
      );
    }
    case "yol": {
      const d = `M${s.noktalar.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}${s.kapali ? "Z" : ""}`;
      return (
        <path
          d={d}
          fill={s.dolgu ?? "none"}
          stroke={s.cizgi ?? "none"}
          strokeWidth={s.kalinlik ?? 0}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      );
    }
    case "yazi": {
      const satirBoyu = s.punto * 1.22;
      const toplam = satirBoyu * s.satirlar.length;
      const ust =
        s.dikey === "ust" ? s.y : s.dikey === "alt" ? s.y + s.h - toplam : s.y + (s.h - toplam) / 2;
      const x = s.hiza === "sol" ? s.x : s.hiza === "sag" ? s.x + s.w : s.x + s.w / 2;
      return (
        <text
          fontSize={s.punto}
          fill={s.renk}
          fontWeight={s.kalin ? 500 : 400}
          textAnchor={CAPA[s.hiza]}
        >
          {s.satirlar.map((m, i) => (
            <tspan key={i} x={x} y={ust + satirBoyu * (i + 0.5) + s.punto * 0.35}>
              {m}
            </tspan>
          ))}
        </text>
      );
    }
  }
}

/** The shape with its place taken out, so that a card can travel as one piece. */
function yerinde(s: Sekil, x: number, y: number): Sekil {
  return s.t === "kutu" || s.t === "elips" || s.t === "yazi" ? { ...s, x: s.x - x, y: s.y - y } : s;
}

function Kart({ parcalar }: { parcalar: Sekil[] }) {
  const ilk = parcalar[0];
  if (!ilk || ilk.t !== "kutu") return null;
  const yer: CSSProperties = { transform: `translate(${ilk.x}px, ${ilk.y}px)` };
  return (
    <g className="cizim-kart" data-kart="" style={yer}>
      {parcalar.map((s, i) => (
        <SekilCiz key={i} s={yerinde(s, ilk.x, ilk.y)} />
      ))}
    </g>
  );
}

/** A flat list of shapes as SVG. Cards keep their identity, so a new order moves them. */
export function SekilSvg({
  sekiller,
  en,
  boy,
  ad,
  className,
}: {
  sekiller: Sekil[];
  en: number;
  boy: number;
  /** What the picture says; without it the picture is decoration. */
  ad?: string;
  className?: string;
}) {
  const kartlar = new Map<number, Sekil[]>();
  for (const s of sekiller) {
    if (s.kart !== undefined) kartlar.set(s.kart, [...(kartlar.get(s.kart) ?? []), s]);
  }
  const gorulen = new Map<string, number>();
  // A shape that stays keeps its key; one that opens is new to the page and fades in.
  const anahtar = (s: Sekil) => {
    const yer = s.t === "yazi" ? `${s.x},${s.y},${s.metin}` : JSON.stringify(s);
    const kez = gorulen.get(yer) ?? 0;
    gorulen.set(yer, kez + 1);
    return `${yer}#${kez}`;
  };
  return (
    <svg
      viewBox={`0 0 ${en} ${boy}`}
      className={className}
      {...(ad ? { role: "img", "aria-label": ad } : { "aria-hidden": true })}
      fontFamily="var(--font-sans)"
    >
      {sekiller
        .filter((s) => s.kart === undefined)
        .map((s) => (
          <g key={anahtar(s)} className="cizim-parca">
            <SekilCiz s={s} />
          </g>
        ))}
      {[...kartlar.entries()]
        .sort(([a], [b]) => a - b)
        .map(([k, parcalar]) => (
          <Kart key={`kart${k}`} parcalar={parcalar} />
        ))}
    </svg>
  );
}
