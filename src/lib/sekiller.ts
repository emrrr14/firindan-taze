import type { Simge } from "./cizim-schema";
import { satirlaraBol, sigdir } from "./metin-olcu";

// The simple shapes every picture is made of, and the parts the drawings and the scenes share.
// The page turns them into SVG (`SekilSvg`), the PowerPoint export into native shapes.

/** The palette of `styles.css` as hex, for places CSS variables do not reach (PowerPoint). */
export const RENK = {
  beyaz: "#FFFFFF",
  krem: "#FAF8F5",
  kabuk: "#1F2937",
  ikincil: "#5F564F",
  cizgi: "#D8CFC4",
  hamur: "#F6E7C8",
  yumusak: "#FAEDE7",
  bal: "#E8A020",
  karamel: "#8A4B12",
  cini: "#B85634",
  ciniKoyu: "#A04A2B",
  mavi: "#EAF0F6",
  tugla: "#A32A1F",
} as const;

/**
 * `kart`: the shapes of one card travel together when the cards change places. It is the
 * card's place in the given order, so equal values stay apart.
 */
export type Sekil = { kart?: number } & TemelSekil;

type TemelSekil =
  | {
      t: "kutu";
      x: number;
      y: number;
      w: number;
      h: number;
      r?: number;
      dolgu?: string;
      cizgi?: string;
      kalinlik?: number;
      kesik?: boolean;
    }
  | {
      t: "elips";
      x: number;
      y: number;
      w: number;
      h: number;
      dolgu?: string;
      cizgi?: string;
      kalinlik?: number;
    }
  | {
      t: "cizgi";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      renk: string;
      kalinlik: number;
      ok?: boolean;
      kesik?: boolean;
    }
  | {
      t: "yol";
      noktalar: [number, number][];
      kapali: boolean;
      dolgu?: string;
      cizgi?: string;
      kalinlik?: number;
    }
  | {
      t: "yazi";
      x: number;
      y: number;
      w: number;
      h: number;
      metin: string;
      /** The text as broken for the page; PowerPoint breaks its own lines. */
      satirlar: string[];
      /** Texts of the same rank share a group, and so a size. */
      grup?: string;
      punto: number;
      renk: string;
      kalin?: boolean;
      hiza: "sol" | "orta" | "sag";
      dikey: "ust" | "orta" | "alt";
    };

export type Cizimler = { en: number; boy: number; sekiller: Sekil[] };

export type YaziAyari = {
  buyuk: number;
  kucuk: number;
  renk?: string;
  kalin?: boolean;
  hiza?: "sol" | "orta" | "sag";
  dikey?: "ust" | "orta" | "alt";
  grup?: string;
};

export function yazi(
  metin: string,
  x: number,
  y: number,
  w: number,
  h: number,
  a: YaziAyari,
): Extract<Sekil, { t: "yazi" }> {
  const { punto, satirlar } = sigdir(metin, { en: w, boy: h }, a.buyuk, a.kucuk);
  return {
    t: "yazi",
    x,
    y,
    w,
    h,
    metin,
    satirlar,
    punto,
    renk: a.renk ?? RENK.kabuk,
    ...(a.kalin ? { kalin: true } : {}),
    ...(a.grup ? { grup: a.grup } : {}),
    hiza: a.hiza ?? "orta",
    dikey: a.dikey ?? "orta",
  };
}

/** Texts of one group get the same size: the smallest any of them needs. */
export function esitle(sekiller: Sekil[]): Sekil[] {
  const enKucuk = new Map<string, number>();
  for (const s of sekiller) {
    if (s.t === "yazi" && s.grup) {
      enKucuk.set(s.grup, Math.min(s.punto, enKucuk.get(s.grup) ?? Infinity));
    }
  }
  return sekiller.map((s) => {
    if (s.t !== "yazi" || !s.grup) return s;
    const punto = enKucuk.get(s.grup) ?? s.punto;
    return { ...s, punto, satirlar: satirlaraBol(s.metin, punto, s.w) };
  });
}

// ---- Symbols, on a 24 x 24 grid ----

export const yay = (
  mx: number,
  my: number,
  r: number,
  bas: number,
  son: number,
  adet = 12,
): [number, number][] =>
  Array.from({ length: adet + 1 }, (_, i) => {
    const a = ((bas + ((son - bas) * i) / adet) * Math.PI) / 180;
    return [mx + r * Math.cos(a), my + r * Math.sin(a)];
  });

type SimgeParcasi = { n: [number, number][]; kapali?: boolean; dolu?: boolean };

const SIMGE_YOLLARI: Record<Exclude<Simge, "yok">, SimgeParcasi[]> = {
  // A ball with speed lines behind it.
  hareket: [
    { n: yay(15.5, 12, 5.5, 0, 360, 24), kapali: true, dolu: true },
    {
      n: [
        [2, 8],
        [8, 8],
      ],
    },
    {
      n: [
        [1, 12],
        [7.5, 12],
      ],
    },
    {
      n: [
        [3, 16],
        [8, 16],
      ],
    },
  ],
  // A ball on a high ledge.
  yukseklik: [
    { n: yay(8, 5.5, 3.5, 0, 360, 20), kapali: true, dolu: true },
    {
      n: [
        [2, 9.5],
        [13, 9.5],
        [13, 21],
        [22, 21],
      ],
    },
    {
      n: [
        [18.5, 17],
        [18.5, 8],
      ],
    },
    {
      n: [
        [16, 10.5],
        [18.5, 8],
        [21, 10.5],
      ],
    },
  ],
  isi: [
    {
      n: [
        [12, 2],
        [13.5, 6.5],
        [17.5, 10.5],
        [18.5, 15],
        [16.5, 19.5],
        [12, 22],
        [7.5, 19.5],
        [5.5, 15],
        [6.8, 11],
        [9, 13],
        [9.8, 7.5],
      ],
      kapali: true,
      dolu: true,
    },
  ],
  ses: [
    {
      n: [
        [3, 9],
        [7, 9],
        [12, 4.5],
        [12, 19.5],
        [7, 15],
        [3, 15],
      ],
      kapali: true,
      dolu: true,
    },
    { n: yay(12, 12, 4.5, -45, 45, 8) },
    { n: yay(12, 12, 8.5, -45, 45, 10) },
  ],
  isik: [
    { n: yay(12, 9.5, 6.5, 130, 410, 24), dolu: false },
    {
      n: [
        [8, 14.6],
        [9, 18],
        [15, 18],
        [16, 14.6],
      ],
    },
    {
      n: [
        [9.8, 21.5],
        [14.2, 21.5],
      ],
    },
  ],
  elektrik: [
    {
      n: [
        [13.5, 2],
        [5, 13.5],
        [11, 13.5],
        [9.5, 22],
        [19, 9.8],
        [12.6, 9.8],
      ],
      kapali: true,
      dolu: true,
    },
  ],
  gunes: [
    { n: yay(12, 12, 5, 0, 360, 24), kapali: true, dolu: true },
    ...Array.from({ length: 8 }, (_, i): SimgeParcasi => {
      const a = (i * Math.PI) / 4;
      return {
        n: [
          [12 + 7.5 * Math.cos(a), 12 + 7.5 * Math.sin(a)],
          [12 + 10.5 * Math.cos(a), 12 + 10.5 * Math.sin(a)],
        ],
      };
    }),
  ],
  buhar: [
    ...[6, 12, 18].map((x): SimgeParcasi => ({
      n: Array.from({ length: 13 }, (_, i): [number, number] => [
        x + 1.5 * Math.sin((i * Math.PI) / 4),
        17 - i,
      ]),
    })),
    ...[6, 12, 18].map((x): SimgeParcasi => ({
      n: [
        [x - 2.2, 6.4],
        [x, 3.4],
        [x + 2.2, 6.4],
      ],
    })),
    {
      n: Array.from({ length: 19 }, (_, i): [number, number] => [
        3 + i,
        21 - Math.sin((i * Math.PI) / 3) * 0.9,
      ]),
    },
  ],
  yagmur: [
    {
      n: [
        ...yay(7.5, 10.5, 4, 90, 250, 10),
        ...yay(12, 7, 5, 200, 350, 12),
        ...yay(17, 11, 3.5, 280, 450, 10),
      ],
      kapali: true,
      dolu: true,
    },
    ...[7.5, 12, 16.5].map((x): SimgeParcasi => ({
      n: [
        [x, 17.4],
        [x - 1.4, 21.4],
      ],
    })),
  ],
  deniz: [8, 13, 18].map((y): SimgeParcasi => ({
    n: Array.from({ length: 21 }, (_, i): [number, number] => [
      2 + i,
      y - Math.sin((i * Math.PI) / 3.3) * 1.7,
    ]),
  })),
  su: [{ n: [[12, 2], [6.6, 11], ...yay(12, 14.5, 6.6, 212, -32, 20)], kapali: true, dolu: true }],
  bulut: [
    {
      n: [
        ...yay(7.5, 14, 4.5, 90, 250, 10),
        ...yay(12, 9.5, 5.5, 200, 350, 12),
        ...yay(17.5, 14.5, 4, 280, 450, 10),
      ],
      kapali: true,
      dolu: true,
    },
  ],
  bitki: [
    {
      n: [
        [12, 22],
        [12, 11],
      ],
    },
    {
      n: [
        [12, 13],
        [7, 13],
        [3.5, 9.5],
        [3, 5],
        [8, 5.5],
        [11.5, 8.5],
      ],
      kapali: true,
      dolu: true,
    },
    {
      n: [
        [12, 16],
        [16.5, 16],
        [20, 13],
        [20.8, 9],
        [16, 9.3],
        [12.6, 12],
      ],
      kapali: true,
      dolu: true,
    },
  ],
};

export function simgeCiz(simge: Simge, x: number, y: number, boy: number, renk: string): Sekil[] {
  if (simge === "yok") return [];
  const o = boy / 24;
  return SIMGE_YOLLARI[simge].map((p) => ({
    t: "yol" as const,
    noktalar: p.n.map(([a, b]): [number, number] => [x + a * o, y + b * o]),
    kapali: p.kapali === true,
    ...(p.dolu ? { dolgu: renk } : {}),
    cizgi: renk,
    kalinlik: 1.7 * o,
  }));
}
