import type { CizimDurumu } from "./cizim-durum";
import type { Cizim } from "./cizim-schema";
import { metinEni } from "./metin-olcu";
import { RENK, yay, yazi, type Sekil } from "./sekiller";

// The water cycle as one landscape. The data stays a flow of steps ("akis"): when the steps are
// the stages of the cycle in their true order, they stand in the picture where they happen.

type Alan = { x: number; y: number; w: number; h: number };
type Akis = Extract<Cizim, { tur: "akis" }>;
type Nokta = [number, number];
const SIRA = ["isinma", "buhar", "yogun", "yagis", "birik"] as const;
type Asama = (typeof SIRA)[number];

const SOZ: [Asama, RegExp][] = [
  ["yagis", /yağ(?:ış|mur (?:yağ|düş)|ar|mur$)/u],
  ["yogun", /yoğu|bulut/u],
  ["buhar", /buhar/u],
  ["isinma", /ısın|ısıt|güneş/u],
  ["birik", /birik|toplan|akışa geç|yeryüzü|denize/u],
];

/** The stage of every step, or null when the steps are not this cycle or not in its order. */
export function suAsamalari(c: Akis): Asama[] | null {
  const l = c.adimlar.map((a) => {
    const ad = a.ad.toLocaleLowerCase("tr");
    return SOZ.find(([, r]) => r.test(ad))?.[0] ?? null;
  });
  if (l.some((x) => x === null) || new Set(l).size !== l.length) return null;
  if (!["buhar", "yogun", "yagis"].every((x) => l.includes(x as Asama))) return null;
  const yer = l.map((x) => SIRA.indexOf(x as Asama));
  // A cycle may start anywhere, but it only goes one way round.
  const geri = yer.filter((y, i) => y > (yer[(i + 1) % yer.length] ?? 0)).length;
  const tersi = yer.slice(1).filter((y, i) => y < (yer[i] ?? 0)).length;
  return (c.dongu ? geri === 1 : tersi === 0) ? (l as Asama[]) : null;
}

const alan = (noktalar: Nokta[], dolgu: string, cizgi?: string, kalinlik = 2): Sekil => ({
  t: "yol",
  noktalar,
  kapali: true,
  dolgu,
  ...(cizgi ? { cizgi, kalinlik } : {}),
});

export function suSahnesi(c: Akis, asama: Asama[], a: Alan, d: CizimDurumu): Sekil[] {
  const sorulan = d.uygulama && d.siralat && !d.sonuc;
  // While the order is the question the words wait under the picture, in alphabetical order.
  const bankaH = sorulan ? (a.w < 450 ? 74 : 40) : 0;
  const w = a.w;
  const h = a.h - bankaH;
  const k = Math.min(w / 600, h / 380);
  const X = (u: number) => a.x + u * w;
  const Y = (v: number) => a.y + v * h;
  const yol = (l: Nokta[]) => l.map(([u, v]): Nokta => [X(u), Y(v)]);
  const ok = (u1: number, v1: number, u2: number, v2: number, renk: string, kal = 5): Sekil => ({
    t: "cizgi",
    x1: X(u1),
    y1: Y(v1),
    x2: X(u2),
    y2: Y(v2),
    renk,
    kalinlik: Math.max(3, kal * k),
    ok: true,
  });
  const elips = (u: number, v: number, rx: number, ry: number, dolgu: string): Sekil => ({
    t: "elips",
    x: X(u) - rx * k,
    y: Y(v) - ry * k,
    w: 2 * rx * k,
    h: 2 * ry * k,
    dolgu,
  });
  const bulut = (u: number, v: number, renk: string): Sekil[] => [
    elips(u - 0.055, v + 0.02, 40, 24, renk),
    elips(u + 0.06, v + 0.022, 42, 24, renk),
    elips(u, v - 0.02, 44, 32, renk),
    elips(u + 0.005, v + 0.035, 66, 18, renk),
  ];
  const dalga = (v: number, renk: string): Sekil => ({
    t: "yol",
    kapali: false,
    cizgi: renk,
    kalinlik: Math.max(2, 3 * k),
    noktalar: Array.from({ length: 33 }, (_, i): Nokta => [
      X(0.03 + (i / 32) * 0.34),
      Y(v) + Math.sin(i * 0.95) * 4 * k,
    ]),
  });
  const acik = (x: Asama) => {
    const i = asama.indexOf(x);
    return i !== -1 && i < d.gorunen;
  };
  const son = d.gorunen < asama.length ? asama[d.gorunen - 1] : null;
  const donuyor = c.dongu && d.gorunen >= asama.length;
  const yaziBoyu = Math.min(25, Math.max(16, 27 * k));
  const eh = yaziBoyu * 1.55;
  /** The stage's name where it happens, on a light strip so that no line runs through it. */
  const etiket = (x: Asama, u: number, v: number, enCok: number): Sekil[] => {
    if (!acik(x)) return [];
    const ad = sorulan ? "?" : (c.adimlar[asama.indexOf(x)]?.ad ?? "");
    const tam = metinEni(ad) * yaziBoyu + 22;
    const satir = tam > enCok * w && /\s/.test(ad) ? 2 : 1;
    const ew = Math.max(sorulan ? 58 : 0, satir === 2 ? Math.min(tam, enCok * w) : tam);
    const ehh = satir === 2 ? eh * 1.55 : eh;
    const ex = Math.max(a.x + 4, Math.min(a.x + w - ew - 4, X(u) - ew / 2));
    return [
      {
        t: "kutu",
        x: ex,
        y: Y(v) - ehh / 2,
        w: ew,
        h: ehh,
        r: 8,
        dolgu: son === x ? RENK.hamur : RENK.beyaz,
        ...(sorulan ? { cizgi: RENK.ikincil, kalinlik: 1.5, kesik: true } : {}),
      },
      yazi(ad, ex + 6, Y(v) - ehh / 2, ew - 12, ehh, {
        buyuk: yaziBoyu,
        kucuk: 12,
        kalin: true,
        grup: "asama",
      }),
    ];
  };
  const s: Sekil[] = [
    { t: "kutu", x: a.x, y: a.y, w, h, r: 20, dolgu: "#E6F1F8" },
    // Sun
    ...Array.from({ length: 12 }, (_, i): Sekil => {
      const q = (i * Math.PI) / 6;
      const [mx, my] = [X(0.115), Y(0.16)];
      return {
        t: "cizgi",
        x1: mx + 42 * k * Math.cos(q),
        y1: my + 42 * k * Math.sin(q),
        x2: mx + 54 * k * Math.cos(q),
        y2: my + 54 * k * Math.sin(q),
        renk: RENK.bal,
        kalinlik: Math.max(2.5, 4 * k),
      };
    }),
    elips(0.115, 0.16, 33, 33, "#F2B53A"),
    // Mountains, the slope and the sea it runs into
    alan(
      yol([
        [0.55, 0.76],
        [0.7, 0.44],
        [0.86, 0.76],
      ]),
      "#9DB8A0",
    ),
    alan(
      yol([
        [0.7, 0.44],
        [0.665, 0.515],
        [0.695, 0.5],
        [0.715, 0.53],
        [0.738, 0.522],
      ]),
      "#FFFFFF",
    ),
    alan(
      yol([
        [0.7, 0.78],
        [0.88, 0.4],
        [1, 0.62],
        [1, 0.78],
      ]),
      "#7FA486",
    ),
    alan(
      yol([
        [0.88, 0.4],
        [0.84, 0.485],
        [0.873, 0.47],
        [0.897, 0.505],
        [0.932, 0.495],
      ]),
      "#FFFFFF",
    ),
    alan(
      yol([
        [0, 0.72],
        [0.46, 0.72],
        [0.62, 0.84],
        [0.66, 0.97],
        [0.63, 1],
        [0.03, 1],
        [0.008, 0.99],
        [0, 0.95],
      ]),
      "#8FC1DE",
    ),
    alan(
      yol([
        [0.4, 0.72],
        [0.6, 0.69],
        [0.8, 0.67],
        [1, 0.66],
        [1, 0.95],
        [0.992, 0.99],
        [0.97, 1],
        [0.6, 1],
        [0.6, 0.87],
        [0.5, 0.79],
      ]),
      "#B9D3A4",
    ),
    // The river back to the sea
    alan(
      yol([
        [0.79, 0.68],
        [0.81, 0.68],
        [0.74, 0.79],
        [0.66, 0.86],
        [0.59, 0.93],
        [0.57, 0.85],
        [0.66, 0.8],
        [0.73, 0.75],
      ]),
      "#8FC1DE",
    ),
    dalga(0.8, "#C9E2F1"),
    dalga(0.89, "#C9E2F1"),
  ];
  if (acik("isinma")) {
    s.push(ok(0.16, 0.36, 0.13, 0.52, RENK.bal), ok(0.105, 0.36, 0.075, 0.52, RENK.bal));
  }
  if (acik("buhar")) {
    // Rising from the surface: the wave of the vapour ends in an arrow pointing up.
    [0.31, 0.375, 0.44].forEach((u, i) => {
      const [ustV, altV] = [0.42 + (i % 2) * 0.03, 0.7];
      s.push(
        {
          t: "yol",
          kapali: false,
          cizgi: "#3F7FA8",
          kalinlik: Math.max(3, 5 * k),
          noktalar: Array.from({ length: 17 }, (_, n): Nokta => [
            X(u) + Math.sin(n * 0.8) * 6 * k,
            Y(altV + ((ustV + 0.06 - altV) * n) / 16),
          ]),
        },
        ok(u, ustV + 0.07, u, ustV, "#3F7FA8"),
      );
    });
  }
  if (acik("yogun")) s.push(...bulut(0.42, 0.16, "#FFFFFF"));
  if (acik("yogun") && acik("yagis")) s.push(ok(0.555, 0.14, 0.635, 0.14, RENK.ikincil, 4));
  if (acik("yagis")) {
    s.push(...bulut(0.76, 0.14, "#B7C3CF"));
    [0.68, 0.73, 0.78, 0.83].forEach((u, i) => {
      [0.27, 0.36].forEach((v, n) => {
        const [mx, my] = [X(u + n * 0.014), Y(v + (i % 2) * 0.03)];
        const r = 5.5 * k;
        s.push(alan([[mx, my - 2.4 * r], ...yay(mx, my, r, -20, 200, 14)], "#3F7FA8"));
      });
    });
    s.push(ok(0.655, 0.24, 0.655, 0.42, RENK.cini), ok(0.875, 0.24, 0.875, 0.37, RENK.cini));
  }
  if (acik("birik") || donuyor) s.push(ok(0.835, 0.75, 0.7, 0.89, RENK.cini));
  s.push(
    ...etiket("isinma", 0.115, 0.6, 0.23),
    ...etiket(
      "buhar",
      asama.includes("isinma") ? 0.375 : 0.14,
      asama.includes("isinma") ? 0.785 : 0.56,
      0.3,
    ),
    ...etiket("yogun", 0.42, 0.31, 0.26),
    ...etiket("yagis", 0.77, 0.56, 0.24),
    ...etiket("birik", 0.45, 0.92, 0.3),
  );
  if (sorulan) {
    const adlar = c.adimlar.map((x) => x.ad).sort((p, q) => p.localeCompare(q, "tr"));
    const sutun = a.w < 450 ? 3 : adlar.length;
    const satirH = bankaH / Math.ceil(adlar.length / sutun);
    const bw = w / sutun;
    adlar.forEach((ad, i) =>
      s.push(
        yazi(
          ad,
          a.x + (i % sutun) * bw + 2,
          a.y + h + 4 + Math.floor(i / sutun) * satirH,
          bw - 4,
          satirH - 4,
          {
            buyuk: 23,
            kucuk: 12,
            kalin: true,
            renk: RENK.ciniKoyu,
            grup: "banka",
          },
        ),
      ),
    );
  }
  return s;
}
