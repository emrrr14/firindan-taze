import { useMemo } from "react";

import { cizimAciklamasi } from "@/lib/cizim-hesap";
import type { Cizim } from "@/lib/cizim-schema";
import { TUVAL, cizimiYerlestir, darTuval, type Sekil } from "@/lib/cizim-yerlesim";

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

function Tuval({ cizim, cevapsiz, dar }: { cizim: Cizim; cevapsiz: boolean; dar: boolean }) {
  const c = useMemo(
    () => cizimiYerlestir(cizim, dar ? darTuval(cizim) : TUVAL.genis, cevapsiz),
    [cizim, cevapsiz, dar],
  );
  return (
    <svg
      viewBox={`0 0 ${c.en} ${c.boy}`}
      className={dar ? "cizim-dar" : "cizim-genis"}
      role="img"
      aria-label={cizimAciklamasi(cizim, cevapsiz)}
      fontFamily="var(--font-sans)"
    >
      {c.sekiller.map((s, i) => (
        <SekilCiz key={i} s={s} />
      ))}
    </svg>
  );
}

/**
 * A slide's drawing. Two layouts are in the page and the slide's own width shows one of them
 * (`styles.css`), so a phone gets readable labels without measuring anything.
 */
export function CizimSvg({ cizim, cevapsiz = false }: { cizim: Cizim; cevapsiz?: boolean }) {
  return (
    <>
      <Tuval cizim={cizim} cevapsiz={cevapsiz} dar={false} />
      <Tuval cizim={cizim} cevapsiz={cevapsiz} dar />
    </>
  );
}
