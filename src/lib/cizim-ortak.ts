import type { Simge } from "./cizim-schema";
import { RENK, yazi, type Sekil } from "./sekiller";

// Parts that several drawings share.

const BASLIK_BOYU = 40;

/** Title on top, the one-line note at the bottom; what is between them is the drawing's. */
export function cerceve(
  c: { baslik: string; not?: string | null | undefined },
  en: number,
  boy: number,
  ekNot?: string | null,
) {
  // Without a title (the slide already says it) the drawing gets the room.
  const baslikBoyu = c.baslik ? BASLIK_BOYU : 0;
  const not = [ekNot, c.not].filter(Boolean).join(" ");
  const notBoyu = not ? (en < 450 ? 68 : 50) : 0;
  return {
    ust: baslikBoyu,
    alt: boy - notBoyu,
    sekiller: [
      ...(c.baslik
        ? [yazi(c.baslik, 0, 0, en, BASLIK_BOYU - 6, { buyuk: 30, kucuk: 15, kalin: true })]
        : []),
      ...(not
        ? [
            yazi(not, 0, boy - notBoyu + 4, en, notBoyu - 4, {
              buyuk: en >= 700 ? 27 : 20,
              kucuk: 13,
            }),
          ]
        : []),
    ] as Sekil[],
  };
}

/** A fraction written the way it is on the board: numerator, bar, denominator. */
export function kesirYazisi(
  pay: number,
  payda: number,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const orta = y + h / 2;
  const yari = Math.min(w * 0.36, h * 0.32);
  return [
    yazi(String(pay), x, y, w, h / 2 - 2, {
      buyuk: h * 0.42,
      kucuk: 12,
      kalin: true,
      dikey: "alt",
    }),
    {
      t: "cizgi",
      x1: x + w / 2 - yari,
      y1: orta,
      x2: x + w / 2 + yari,
      y2: orta,
      renk: RENK.kabuk,
      kalinlik: 3,
    },
    yazi(String(payda), x, orta + 2, w, h / 2 - 2, {
      buyuk: h * 0.42,
      kucuk: 12,
      kalin: true,
      dikey: "ust",
    }),
  ] satisfies Sekil[];
}

const kucult = (m: string) => m.toLocaleLowerCase("tr");

const SIMGE_SOZCUKLERI: [RegExp, Simge][] = [
  [/güneş/u, "gunes"],
  [/yoğuş|yoğun|bulut/u, "bulut"],
  [/yağ(?:ış|mur|ar)/u, "yagmur"],
  [/buhar/u, "buhar"],
  [/birik|deniz|okyanus|(?<!\p{L})göl(?!ge)/u, "deniz"],
  [/(?<!\p{L})su(?:yu)?(?!\p{L})|damla|eri/u, "su"],
  [/ısı|ısın|sıcak|yan(?:ma|ar)/u, "isi"],
  [/kinetik|hareket|hız|düş/u, "hareket"],
  [/potansiyel|yüksek/u, "yukseklik"],
  [/ses/u, "ses"],
  [/ışık/u, "isik"],
  [/elektrik|akım|pil/u, "elektrik"],
  [/bitki|tohum|fotosentez|filiz|yaprak|çiçek/u, "bitki"],
];
/** The symbol a step's own name asks for. */
export const simgesi = (ad: string): Simge =>
  SIMGE_SOZCUKLERI.find(([r]) => r.test(kucult(ad)))?.[1] ?? "yok";

/** Plans made before these symbols existed gave rain, sea and vapour the same drop or flame. */
const DAHA_ACIK: readonly Simge[] = ["buhar", "yagmur", "deniz"];
export const simgeSec = (ad: string, simge: Simge): Simge => {
  if (simge !== "su" && simge !== "isi") return simge;
  const s = simgesi(ad);
  return DAHA_ACIK.includes(s) ? s : simge;
};
