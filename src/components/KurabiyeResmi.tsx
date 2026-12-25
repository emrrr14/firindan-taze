import { useId } from "react";

import type { KurabiyeDurumu } from "@/components/Kurabiye";

export type KurabiyeAraci = "plan" | "sohbet" | "yazi";

const DIS =
  "M6.75 31 A8.2 8.2 0 0 1 9.86 19.38 A8.2 8.2 0 0 1 18.37 10.86 A8.2 8.2 0 0 1 30 7.75 A8.2 8.2 0 0 1 41.62 10.86 A8.2 8.2 0 0 1 50.14 19.37 A8.2 8.2 0 0 1 53.25 31 C54.75 53 48 68 40 72 Q30 78.5 20 72 C12 68 5.25 53 6.75 31Z";
const SIRTLAR = [
  "M22.6 58Q13.6 42 10.8 21.6",
  "M26.2 56Q20.6 39 18.8 13.4",
  "M30 55Q30 38 30 10.4",
  "M33.8 56Q39.4 39 41.2 13.4",
  "M37.4 58Q46.4 42 49.2 21.6",
];

const HAMUR = ["#FFF3D6", "#F3DDB0", "#D3AC68", "#B08542", "#FFFBEF", "#8A4B12"] as const;
const PISMIS = ["#FBD283", "#E8A020", "#B4690A", "#9A5604", "#FFE3A6", "#6B3A06"] as const;

/** Each cookie lies on baking paper that says what the tool makes. */
function Kagit({ arac }: { arac: KurabiyeAraci }) {
  if (arac === "sohbet") {
    // The paper is a speech bubble; a smaller one answers it.
    return (
      <g>
        <path
          d="M32 22h112a17 17 0 0 1 17 17v66a17 17 0 0 1-17 17H76l-25 25 3-25H32a17 17 0 0 1-17-17V39a17 17 0 0 1 17-17Z"
          fill="#FAF3E4"
          stroke="#E3D6BE"
          strokeWidth="1.5"
        />
        <path
          d="M158 12h26a10 10 0 0 1 10 10v18a10 10 0 0 1-10 10h-5l-9 10-1-10h-11a10 10 0 0 1-10-10V22a10 10 0 0 1 10-10Z"
          fill="#D97757"
        />
        <path
          d="M165.6 27.2c.4-3.4 2.700-5.200 5.700-5.200 3.200 0 5.600 1.900 5.600 4.800 0 4.200-5.400 4.300-5.400 8.200"
          fill="none"
          stroke="#FFF7E3"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="171.400" cy="40.300" r="1.900" fill="#FFF7E3" />
      </g>
    );
  }
  const cizgiler = [44, 58, 72, 86, 100, 114, 128];
  return (
    <g>
      <g transform={arac === "plan" ? "rotate(-5 90 84)" : "rotate(4 100 84)"}>
        <path
          d={
            arac === "plan"
              ? "M34 14h108a7 7 0 0 1 7 7v126a7 7 0 0 1-7 7H34a7 7 0 0 1-7-7V21a7 7 0 0 1 7-7Z"
              : "M40 14h88l22 22v111a7 7 0 0 1-7 7H40a7 7 0 0 1-7-7V21a7 7 0 0 1 7-7Z"
          }
          fill="#FAF3E4"
          stroke="#E3D6BE"
          strokeWidth="1.5"
        />
        {arac === "plan" ? (
          <>
            <path d="M46 14v140" stroke="#E7A58C" strokeWidth="1.500" />
            {[30, 58, 86, 114, 138].map((y) => (
              <circle key={y} cx="36.500" cy={y} r="3" fill="#1F2937" />
            ))}
            <path d="M56 30h52" stroke="#B85634" strokeWidth="4" strokeLinecap="round" />
          </>
        ) : (
          <path
            d="M128 14v15a7 7 0 0 0 7 7h15Z"
            fill="#E9DCC3"
            stroke="#E3D6BE"
            strokeWidth="1.500"
          />
        )}
        {cizgiler.map((y) => (
          <path
            key={y}
            d={`M${arac === "plan" ? 56 : 46} ${y}H${y % 3 === 0 ? 128 : 138}`}
            stroke="#D9CBB0"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
        {arac === "yazi" ? (
          <>
            <path
              d="M46 48.500q4-4 8 0t8 0 8 0 8 0"
              fill="none"
              stroke="#C2452F"
              strokeWidth="2.200"
              strokeLinecap="round"
            />
            <path
              d="M116 131.500q3.500-3.500 7 0t7 0 7 0"
              fill="none"
              stroke="#C2452F"
              strokeWidth="2.200"
              strokeLinecap="round"
            />
          </>
        ) : null}
      </g>
      {arac === "plan" ? (
        <g transform="translate(166 30) rotate(24)">
          <path d="M-6 8h12v78l-6 15-6-15Z" fill="#B85634" />
          <path d="M-6 8h4v78h-4Z" fill="#D97757" />
          <path d="M-6 86h12l-6 15Z" fill="#F6E7C8" />
          <path d="M-2.200 95.600h4.400L0 101Z" fill="#1F2937" />
          <path d="M-6 0a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v8H-6Z" fill="#E7A44A" />
        </g>
      ) : (
        <g transform="translate(164 38)">
          <circle r="17" fill="#3A6629" />
          <path
            d="M-7.500.500-2 6 8-5.500"
            fill="none"
            stroke="#FFF"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </g>
  );
}

/** The sign pressed into the smooth end of the cookie: pencil, question mark, check. */
function Muhur({ arac, renk }: { arac: KurabiyeAraci; renk: string }) {
  return (
    <g fill="none" stroke={renk} strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round">
      {arac === "plan" ? (
        <path d="M26.400 68.200l.7-3.200 6.200-6.200 2.500 2.500-6.200 6.200Z" />
      ) : arac === "sohbet" ? (
        <>
          <path d="M27.200 61.600c.2-1.900 1.400-2.900 3-2.900s2.900 1 2.900 2.600c0 2.200-2.900 2.300-2.900 4.200" />
          <path d="M30.200 68.300v.100" />
        </>
      ) : (
        <path d="M26 63.600l3 3 5.400-6.200" />
      )}
    </g>
  );
}

/**
 * A tool on the home tray: a madeleine on its own sheet of baking paper, seen from above with
 * the light at the top left. Empty mould, raw dough (draft) or baked (approved).
 */
export function KurabiyeResmi({
  arac,
  durum,
  className,
}: {
  arac: KurabiyeAraci;
  durum: KurabiyeDurumu;
  className?: string;
}) {
  const kimlik = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [isik, orta, kenar, sirt, parlak, muhur] = durum === "pisti" ? PISMIS : HAMUR;
  const kurabiye = "translate(62 26) scale(1.48)";
  return (
    <svg viewBox="0 0 206 166" className={className} aria-hidden="true" focusable="false">
      {durum === "bos" ? (
        <g transform={kurabiye}>
          <path d={DIS} fill="#141C28" stroke="#0F1621" strokeWidth="1.600" />
          <path
            d={DIS}
            fill="none"
            stroke="#39465A"
            strokeWidth=".9"
            transform="translate(.7 1.100)"
          />
          {SIRTLAR.map((d) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke="#263244"
              strokeWidth="2.200"
              strokeLinecap="round"
            />
          ))}
          <Muhur arac={arac} renk="#8E9BB0" />
        </g>
      ) : (
        <>
          <defs>
            <radialGradient id={`${kimlik}d`} cx=".34" cy=".26" r=".86">
              <stop offset="0" stopColor={isik} />
              <stop offset=".52" stopColor={orta} />
              <stop offset="1" stopColor={kenar} />
            </radialGradient>
          </defs>
          <Kagit arac={arac} />
          <g transform={kurabiye}>
            <path d={DIS} fill="#1F2937" opacity=".22" transform="translate(2.400 3.600)" />
            <path
              className="kurabiye-hamuru"
              d={DIS}
              fill={`url(#${kimlik}d)`}
              stroke={sirt}
              strokeWidth="1.500"
            />
            {/* Each groove is a dark line with a lit edge beside it. */}
            {SIRTLAR.map((d) => (
              <path
                key={d}
                d={d}
                fill="none"
                stroke={sirt}
                strokeWidth="1.900"
                strokeLinecap="round"
                opacity=".75"
              />
            ))}
            {SIRTLAR.map((d) => (
              <path
                key={d}
                d={d}
                fill="none"
                stroke={parlak}
                strokeWidth="1.200"
                strokeLinecap="round"
                opacity=".8"
                transform="translate(-1.700 .3)"
              />
            ))}
            {durum === "pisti" ? (
              <g fill="#8A4B12" opacity=".35">
                <circle cx="15.500" cy="40" r=".8" />
                <circle cx="45.200" cy="45" r=".9" />
                <circle cx="35.300" cy="32" r=".7" />
                <circle cx="24.600" cy="30" r=".7" />
                <circle cx="42" cy="58" r=".7" />
              </g>
            ) : null}
            <Muhur arac={arac} renk={muhur} />
          </g>
        </>
      )}
    </svg>
  );
}
