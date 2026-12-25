import { istatistik, ortalamaIslemi, ortancaIslemi, sayiYaz, ucDegerCumlesi } from "./cizim-hesap";
import type { Cizim, Simge } from "./cizim-schema";
import { metinEni, satirlaraBol, sigdir } from "./metin-olcu";

// Lays a drawing out as a flat list of simple shapes. The page turns the list into SVG
// (`CizimSvg`) and the PowerPoint export into native shapes (`pptx.ts`), so both show the same.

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

export type Sekil =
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

type YaziAyari = {
  buyuk: number;
  kucuk: number;
  renk?: string;
  kalin?: boolean;
  hiza?: "sol" | "orta" | "sag";
  dikey?: "ust" | "orta" | "alt";
  grup?: string;
};

function yazi(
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
function esitle(sekiller: Sekil[]): Sekil[] {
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

const yay = (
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

function simgeCiz(simge: Simge, x: number, y: number, boy: number, renk: string): Sekil[] {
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

// ---- Shared parts ----

const BASLIK_BOYU = 40;

/** Title on top, the one-line note at the bottom; what is between them is the drawing's. */
function cerceve(c: Cizim, en: number, boy: number, ekNot?: string | null) {
  // Without a title (the slide already says it) the drawing gets the room.
  const baslikBoyu = c.baslik ? BASLIK_BOYU : 0;
  const not = [ekNot, c.not].filter(Boolean).join(" ");
  const notBoyu = not ? (en < 450 ? 68 : 50) : 0;
  return {
    ust: baslikBoyu,
    alt: boy - notBoyu,
    sekiller: [
      ...(c.baslik
        ? [yazi(c.baslik, 0, 0, en, BASLIK_BOYU - 6, { buyuk: 25, kucuk: 15, kalin: true })]
        : []),
      ...(not ? [yazi(not, 0, boy - notBoyu + 4, en, notBoyu - 4, { buyuk: 20, kucuk: 13 })] : []),
    ] as Sekil[],
  };
}

/** A round step for an axis: 1, 2 or 5 times a power of ten. */
function adimSec(aralik: number, hedef: number): number {
  const ham = aralik / hedef;
  const kuvvet = 10 ** Math.floor(Math.log10(ham));
  const oran = ham / kuvvet;
  return (oran <= 1 ? 1 : oran <= 2 ? 2 : oran <= 5 ? 5 : 10) * kuvvet;
}

/** Round ends and ticks around the values; zero is included when it is near. */
export function eksen(
  degerler: number[],
  hedef = 5,
): { bas: number; son: number; isaretler: number[] } {
  let enAz = Math.min(...degerler);
  let enCok = Math.max(...degerler);
  if (enAz === enCok) {
    enAz -= 1;
    enCok += 1;
  }
  if (enAz > 0 && enAz < (enCok - enAz) * 0.6) enAz = 0;
  const adim = adimSec(enCok - enAz, hedef);
  const bas = Math.floor(enAz / adim + 1e-9) * adim;
  const son = Math.ceil(enCok / adim - 1e-9) * adim;
  const adet = Math.round((son - bas) / adim);
  return {
    bas,
    son,
    isaretler: Array.from({ length: adet + 1 }, (_, i) => Number((bas + i * adim).toPrecision(12))),
  };
}

// ---- One function per drawing ----

function sayiDagilimi(
  c: Extract<Cizim, { tur: "sayi_dagilimi" }>,
  en: number,
  boy: number,
  cevapsiz: boolean,
): Sekil[] {
  const s = istatistik(c.degerler);
  const birim = c.birim ? ` ${c.birim}` : "";
  const n = c.degerler.length;
  // A practice slide shows the raw data and the empty places the students fill in.
  const gosterilen = cevapsiz ? c.degerler : s.sirali;
  const sutun = en < 450 ? Math.min(n, 6) : n;
  const satir = Math.ceil(n / sutun);
  const ara = 8;
  const kutuEni = Math.min(76, (en - ara * (sutun - 1)) / sutun);
  const kutuBoyu = satir > 1 ? 40 : 50;
  const fiilNot = !cevapsiz && c.ortalama && c.ortanca ? ucDegerCumlesi(s) : null;
  const { ust, alt, sekiller } = cerceve(c, en, boy, fiilNot);

  const kutular = (y: number, metinler: string[], bos = false) =>
    metinler.forEach((m, i) => {
      const buSatir = Math.floor(i / sutun);
      const adet = Math.min(sutun, metinler.length - buSatir * sutun);
      const x0 = (en - adet * kutuEni - (adet - 1) * ara) / 2;
      const x = x0 + (i % sutun) * (kutuEni + ara);
      const yy = y + buSatir * (kutuBoyu + ara);
      const orta = !bos && !cevapsiz && c.ortanca && s.ortadakiler.includes(i);
      const uc = !bos && !cevapsiz && s.ucDegerler.includes(i);
      sekiller.push(
        {
          t: "kutu",
          x,
          y: yy,
          w: kutuEni,
          h: kutuBoyu,
          r: 10,
          dolgu: orta ? RENK.bal : uc ? RENK.yumusak : RENK.beyaz,
          cizgi: uc ? RENK.tugla : orta ? RENK.karamel : bos ? RENK.ikincil : RENK.cizgi,
          kalinlik: orta || uc ? 2.5 : 1.5,
          ...(bos || uc ? { kesik: true } : {}),
        },
        ...(m
          ? [yazi(m, x + 2, yy, kutuEni - 4, kutuBoyu, { buyuk: 25, kucuk: 7, kalin: orta })]
          : []),
      );
    });
  const etiket = (m: string, y: number) =>
    yazi(m, 0, y, en, 24, { buyuk: 18, kucuk: 13, renk: RENK.ikincil });
  const blokBoyu = satir * kutuBoyu + (satir - 1) * ara;

  if (cevapsiz) {
    const bosluk = Math.max(6, (alt - ust - 2 * (24 + blokBoyu) - 58) / 3);
    let y = ust;
    sekiller.push(etiket(c.birim ? `Veriler (${c.birim})` : "Veriler", y));
    kutular(
      y + 26,
      gosterilen.map((d) => sayiYaz(d)),
    );
    y += 26 + blokBoyu + bosluk;
    sekiller.push(etiket("Küçükten büyüğe sırala", y));
    kutular(
      y + 26,
      gosterilen.map(() => ""),
      true,
    );
    y += 26 + blokBoyu + bosluk;
    const sorular = [
      ...(c.ortalama ? ["Ortalama = ?"] : []),
      ...(c.ortanca ? ["Ortanca = ?"] : []),
    ];
    const w = (en - 12 * (sorular.length - 1)) / Math.max(1, sorular.length);
    sorular.forEach((m, i) =>
      sekiller.push(
        { t: "kutu", x: i * (w + 12), y, w, h: 50, r: 10, dolgu: RENK.hamur },
        yazi(m, i * (w + 12) + 6, y, w - 12, 50, { buyuk: 23, kucuk: 14, kalin: true }),
      ),
    );
    return sekiller;
  }

  // 1. The sorted values.
  sekiller.push(etiket(`Küçükten büyüğe${c.birim ? ` (${c.birim})` : ""}`, ust));
  kutular(
    ust + 26,
    gosterilen.map((d) => sayiYaz(d)),
  );
  const kutuAlti = ust + 26 + blokBoyu;

  // 2. The same values on a line, with the mean above it and the median below it.
  const islemler = [
    ...(c.ortalama ? [`Ortalama: ${ortalamaIslemi(s)}`] : []),
    ...(c.ortanca ? [`Ortanca: ${ortancaIslemi(s)}`] : []),
  ];
  const islemBoyu = en < 450 ? 46 : 32;
  const islemUstu = alt - islemler.length * islemBoyu;
  const dogruY = kutuAlti + (islemUstu - kutuAlti) * 0.52;
  const e = eksen(c.degerler);
  const kenar = 24;
  const yer = (d: number) => kenar + ((d - e.bas) / (e.son - e.bas)) * (en - 2 * kenar);
  sekiller.push({
    t: "cizgi",
    x1: 6,
    y1: dogruY,
    x2: en - 6,
    y2: dogruY,
    renk: RENK.kabuk,
    kalinlik: 2,
  });
  for (const d of e.isaretler) {
    sekiller.push(
      {
        t: "cizgi",
        x1: yer(d),
        y1: dogruY - 5,
        x2: yer(d),
        y2: dogruY + 5,
        renk: RENK.kabuk,
        kalinlik: 1.5,
      },
      yazi(sayiYaz(d), Math.min(en - 56, Math.max(0, yer(d) - 28)), dogruY + 6, 56, 18, {
        buyuk: 14,
        kucuk: 10,
        renk: RENK.ikincil,
      }),
    );
  }
  const yigin = new Map<number, number>();
  s.sirali.forEach((d, i) => {
    const kat = yigin.get(d) ?? 0;
    yigin.set(d, kat + 1);
    sekiller.push({
      t: "elips",
      x: yer(d) - 7,
      y: dogruY - 7 - kat * 13,
      w: 14,
      h: 14,
      dolgu: s.ucDegerler.includes(i) ? RENK.tugla : RENK.kabuk,
      cizgi: RENK.beyaz,
      kalinlik: 1.5,
    });
  });
  const isaret = (d: number, ad: string, ustte: boolean, renk: string, yaziRengi: string) => {
    const x = yer(d);
    const w = Math.min(en, metinEni(ad) * 18 + 10);
    const tx = Math.min(en - w, Math.max(0, x - w / 2));
    const y = ustte ? dogruY - 12 : dogruY + 26;
    const yon = ustte ? -1 : 1;
    sekiller.push(
      {
        t: "yol",
        kapali: true,
        dolgu: renk,
        cizgi: yaziRengi,
        kalinlik: 1,
        noktalar: [
          [x, y],
          [x - 8, y + 13 * yon],
          [x + 8, y + 13 * yon],
        ],
      },
      yazi(ad, tx, ustte ? y - 37 : y + 14, w, 22, {
        buyuk: 18,
        kucuk: 12,
        kalin: true,
        renk: yaziRengi,
      }),
    );
  };
  if (c.ortalama)
    isaret(s.ortalama, `Ortalama ${sayiYaz(s.ortalama)}${birim}`, true, RENK.cini, RENK.ciniKoyu);
  if (c.ortanca)
    isaret(s.ortanca, `Ortanca ${sayiYaz(s.ortanca)}${birim}`, false, RENK.bal, RENK.karamel);

  // 3. How the two were calculated.
  islemler.forEach((m, i) =>
    sekiller.push(
      yazi(m, 0, islemUstu + i * islemBoyu, en, islemBoyu - 2, { buyuk: 20, kucuk: 12 }),
    ),
  );
  return sekiller;
}

function sayiDogrusu(c: Extract<Cizim, { tur: "sayi_dogrusu" }>, en: number, boy: number): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const y = (ust + alt) / 2;
  const e = eksen(c.degerler, en < 450 ? 4 : 6);
  const yer = (d: number) => 30 + ((d - e.bas) / (e.son - e.bas)) * (en - 60);
  sekiller.push({
    t: "cizgi",
    x1: 6,
    y1: y,
    x2: en - 6,
    y2: y,
    renk: RENK.kabuk,
    kalinlik: 2.5,
    ok: true,
  });
  for (const d of e.isaretler) {
    sekiller.push(
      { t: "cizgi", x1: yer(d), y1: y - 6, x2: yer(d), y2: y + 6, renk: RENK.kabuk, kalinlik: 1.5 },
      yazi(sayiYaz(d), Math.min(en - 60, Math.max(0, yer(d) - 30)), y + 9, 60, 20, {
        buyuk: 15,
        kucuk: 10,
        renk: RENK.ikincil,
      }),
    );
  }
  // Labels climb when they would touch the one before them.
  const doluluk: number[] = [];
  for (const d of [...new Set(c.degerler)].sort((a, b) => a - b)) {
    const ad = `${sayiYaz(d)}${c.birim ? ` ${c.birim}` : ""}`;
    const w = metinEni(ad) * 20 + 12;
    const x = Math.min(en - w, Math.max(0, yer(d) - w / 2));
    let kat = doluluk.findIndex((sag) => sag + 4 <= x);
    if (kat === -1) kat = doluluk.length;
    doluluk[kat] = x + w;
    const ky = y - 46 - kat * 30;
    sekiller.push(
      {
        t: "cizgi",
        x1: yer(d),
        y1: ky + 26,
        x2: yer(d),
        y2: y - 6,
        renk: RENK.cini,
        kalinlik: 1.5,
        kesik: true,
      },
      {
        t: "elips",
        x: yer(d) - 7,
        y: y - 7,
        w: 14,
        h: 14,
        dolgu: RENK.cini,
        cizgi: RENK.beyaz,
        kalinlik: 1.5,
      },
      yazi(ad, x, ky, w, 26, { buyuk: 20, kucuk: 11, kalin: true, renk: RENK.ciniKoyu }),
    );
  }
  return sekiller;
}

function sutun(c: Extract<Cizim, { tur: "sutun" }>, en: number, boy: number): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const n = c.ogeler.length;
  const taban = alt - 44;
  const tavan = ust + 34;
  const enCok = Math.max(...c.ogeler.map((o) => o.deger), 0) || 1;
  const dilim = en / n;
  const w = Math.min(84, dilim * 0.62);
  c.ogeler.forEach((o, i) => {
    const h = (o.deger / enCok) * (taban - tavan);
    const x = i * dilim + (dilim - w) / 2;
    sekiller.push(
      {
        t: "kutu",
        x,
        y: taban - Math.max(h, 1),
        w,
        h: Math.max(h, 1),
        dolgu: RENK.bal,
      },
      yazi(
        `${sayiYaz(o.deger)}${c.birim ? ` ${c.birim}` : ""}`,
        i * dilim + 2,
        taban - h - 30,
        dilim - 4,
        28,
        {
          buyuk: 21,
          kucuk: 9,
          kalin: true,
          dikey: "alt",
          grup: "deger",
        },
      ),
      yazi(o.ad, i * dilim + 3, taban + 4, dilim - 6, 40, {
        buyuk: 18,
        kucuk: 9,
        dikey: "ust",
        grup: "ad",
      }),
    );
  });
  sekiller.push({ t: "cizgi", x1: 0, y1: taban, x2: en, y2: taban, renk: RENK.kabuk, kalinlik: 2 });
  return sekiller;
}

function kesir(c: Extract<Cizim, { tur: "kesir" }>, en: number, boy: number): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const n = c.kesirler.length;
  const dilim = (alt - ust) / n;
  const h = Math.min(62, dilim * 0.66);
  const x0 = 74;
  c.kesirler.forEach((k, i) => {
    const y = ust + i * dilim + (dilim - h) / 2;
    const w = (en - x0 - 2) / k.payda;
    // The fraction itself: numerator, bar, denominator.
    sekiller.push(
      yazi(String(k.pay), 4, y - 2, 52, h / 2, { buyuk: 26, kucuk: 13, kalin: true, dikey: "alt" }),
      { t: "cizgi", x1: 14, y1: y + h / 2, x2: 46, y2: y + h / 2, renk: RENK.kabuk, kalinlik: 2.5 },
      yazi(String(k.payda), 4, y + h / 2 + 2, 52, h / 2, {
        buyuk: 26,
        kucuk: 13,
        kalin: true,
        dikey: "ust",
      }),
    );
    for (let p = 0; p < k.payda; p++) {
      sekiller.push({
        t: "kutu",
        x: x0 + p * w,
        y,
        w,
        h,
        dolgu: p < k.pay ? RENK.bal : RENK.beyaz,
        cizgi: RENK.kabuk,
        kalinlik: 1.5,
      });
    }
  });
  return sekiller;
}

function akis(c: Extract<Cizim, { tur: "akis" }>, en: number, boy: number): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const n = c.adimlar.length;
  const simgeli = c.adimlar.some((a) => a.simge !== "yok");
  const yatay = en >= 480 && n <= 3;

  if (yatay) {
    const ok = 40;
    const w = (en - ok * (n - 1)) / n;
    const donus = c.dongu ? 34 : 0;
    const h = Math.min(250, alt - ust - 12 - donus);
    const y = ust + (alt - ust - donus - h) / 2;
    c.adimlar.forEach((a, i) => {
      const x = i * (w + ok);
      const s = simgeli ? 66 : 40;
      sekiller.push(
        { t: "kutu", x, y, w, h, r: 16, dolgu: RENK.beyaz, cizgi: RENK.cizgi, kalinlik: 1.5 },
        { t: "elips", x: x + (w - s) / 2, y: y + 16, w: s, h: s, dolgu: RENK.hamur },
        ...(a.simge === "yok"
          ? [
              yazi(String(i + 1), x + (w - s) / 2, y + 16, s, s, {
                buyuk: 24,
                kucuk: 16,
                kalin: true,
                renk: RENK.karamel,
              }),
            ]
          : simgeCiz(a.simge, x + (w - 38) / 2, y + 16 + (s - 38) / 2, 38, RENK.karamel)),
        yazi(a.ad, x + 8, y + s + 24, w - 16, a.aciklama ? (h - s - 32) * 0.56 : h - s - 32, {
          buyuk: 24,
          kucuk: 13,
          kalin: true,
        }),
        ...(a.aciklama
          ? [
              yazi(
                a.aciklama,
                x + 8,
                y + s + 24 + (h - s - 32) * 0.58,
                w - 16,
                (h - s - 32) * 0.42,
                {
                  buyuk: 19,
                  kucuk: 12,
                  renk: RENK.ikincil,
                  dikey: "ust",
                },
              ),
            ]
          : []),
      );
      if (i < n - 1) {
        sekiller.push({
          t: "cizgi",
          x1: x + w + 5,
          y1: y + h / 2,
          x2: x + w + ok - 5,
          y2: y + h / 2,
          renk: RENK.cini,
          kalinlik: 4,
          ok: true,
        });
      }
    });
    if (c.dongu) {
      const alty = y + h + 24;
      const bas = w / 2;
      const son = en - w / 2;
      sekiller.push(
        {
          t: "yol",
          kapali: false,
          cizgi: RENK.cini,
          kalinlik: 3.5,
          noktalar: [
            [son, y + h + 4],
            [son, alty],
            [bas, alty],
            [bas, y + h + 18],
          ],
        },
        {
          t: "cizgi",
          x1: bas,
          y1: y + h + 20,
          x2: bas,
          y2: y + h + 3,
          renk: RENK.cini,
          kalinlik: 3.5,
          ok: true,
        },
      );
    }
    return sekiller;
  }

  const donus = c.dongu ? 34 : 0;
  const ok = 22;
  const h = Math.min(84, (alt - ust - ok * (n - 1)) / n);
  const y0 = ust + (alt - ust - n * h - (n - 1) * ok) / 2;
  const w = en - donus;
  const s = Math.min(50, h - 10);
  c.adimlar.forEach((a, i) => {
    const y = y0 + i * (h + ok);
    const tx = s + 26;
    sekiller.push(
      { t: "kutu", x: 0, y, w, h, r: 14, dolgu: RENK.beyaz, cizgi: RENK.cizgi, kalinlik: 1.5 },
      { t: "elips", x: 12, y: y + (h - s) / 2, w: s, h: s, dolgu: RENK.hamur },
      ...(a.simge === "yok"
        ? [
            yazi(String(i + 1), 12, y + (h - s) / 2, s, s, {
              buyuk: 22,
              kucuk: 14,
              kalin: true,
              renk: RENK.karamel,
            }),
          ]
        : simgeCiz(a.simge, 12 + s * 0.2, y + (h - s) / 2 + s * 0.2, s * 0.6, RENK.karamel)),
      yazi(a.ad, tx, y + 3, w - tx - 10, a.aciklama ? h * 0.52 : h - 6, {
        buyuk: 23,
        kucuk: 12,
        kalin: true,
        hiza: "sol",
        dikey: a.aciklama ? "alt" : "orta",
      }),
      ...(a.aciklama
        ? [
            yazi(a.aciklama, tx, y + 3 + h * 0.54, w - tx - 10, h * 0.4, {
              buyuk: 17,
              kucuk: 11,
              hiza: "sol",
              dikey: "ust",
              renk: RENK.ikincil,
            }),
          ]
        : []),
    );
    if (i < n - 1) {
      sekiller.push({
        t: "cizgi",
        x1: 12 + s / 2,
        y1: y + h + 2,
        x2: 12 + s / 2,
        y2: y + h + ok - 2,
        renk: RENK.cini,
        kalinlik: 3.5,
        ok: true,
      });
    }
  });
  if (c.dongu) {
    const sonY = y0 + (n - 1) * (h + ok) + h / 2;
    sekiller.push(
      {
        t: "yol",
        kapali: false,
        cizgi: RENK.cini,
        kalinlik: 3.5,
        noktalar: [
          [w + 2, sonY],
          [en - 8, sonY],
          [en - 8, y0 + h / 2],
          [w + 18, y0 + h / 2],
        ],
      },
      {
        t: "cizgi",
        x1: w + 20,
        y1: y0 + h / 2,
        x2: w + 3,
        y2: y0 + h / 2,
        renk: RENK.cini,
        kalinlik: 3.5,
        ok: true,
      },
    );
  }
  return sekiller;
}

function karsilastirma(
  c: Extract<Cizim, { tur: "karsilastirma" }>,
  en: number,
  boy: number,
): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const ara = 10;
  const w = (en - ara) / 2;
  const basH = 48;
  const n = c.satirlar.length;
  const satirH = Math.min(104, (alt - ust - basH - 6) / n);
  const ozH = 24;
  [c.sol, c.sag].forEach((ad, i) => {
    const x = i * (w + ara);
    sekiller.push(
      { t: "kutu", x, y: ust, w, h: basH, r: 12, dolgu: i ? RENK.hamur : RENK.kabuk },
      yazi(ad, x + 8, ust, w - 16, basH, {
        buyuk: 24,
        kucuk: 13,
        kalin: true,
        renk: i ? RENK.kabuk : RENK.krem,
      }),
    );
  });
  c.satirlar.forEach((s, i) => {
    const y = ust + basH + 6 + i * satirH;
    // The compared property sits above its pair, so both columns keep the full width.
    sekiller.push(yazi(s.ozellik, 0, y, en, ozH, { buyuk: 17, kucuk: 12, renk: RENK.ikincil }));
    [s.sol, s.sag].forEach((m, k) => {
      const x = k * (w + ara);
      const h = satirH - ozH - 6;
      sekiller.push(
        {
          t: "kutu",
          x,
          y: y + ozH,
          w,
          h,
          r: 10,
          dolgu: RENK.beyaz,
          cizgi: RENK.cizgi,
          kalinlik: 1.5,
        },
        yazi(m, x + 8, y + ozH, w - 16, h, { buyuk: 22, kucuk: 10, grup: "hucre" }),
      );
    });
  });
  return sekiller;
}

function zaman(c: Extract<Cizim, { tur: "zaman" }>, en: number, boy: number): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const n = c.olaylar.length;
  const h = Math.min(86, (alt - ust) / n);
  const y0 = ust + (alt - ust - n * h) / 2;
  const x = en < 450 ? 96 : 130;
  sekiller.push({
    t: "cizgi",
    x1: x,
    y1: y0 + h / 2,
    x2: x,
    y2: y0 + (n - 0.5) * h,
    renk: RENK.cizgi,
    kalinlik: 4,
  });
  c.olaylar.forEach((o, i) => {
    const y = y0 + i * h;
    sekiller.push(
      yazi(o.zaman, 0, y, x - 20, h, {
        buyuk: 23,
        kucuk: 12,
        kalin: true,
        hiza: "sag",
        renk: RENK.ciniKoyu,
      }),
      {
        t: "elips",
        x: x - 9,
        y: y + h / 2 - 9,
        w: 18,
        h: 18,
        dolgu: RENK.bal,
        cizgi: RENK.karamel,
        kalinlik: 2,
      },
      yazi(o.olay, x + 22, y + 2, en - x - 24, h - 4, {
        buyuk: 21,
        kucuk: 12,
        hiza: "sol",
        grup: "olay",
      }),
    );
  });
  return sekiller;
}

/** Two canvases: beside a slide's text (also in PowerPoint) and for a narrow phone screen. */
export const TUVAL = { genis: { en: 500, boy: 360 }, dar: { en: 340, boy: 420 } } as const;

/** The phone's canvas grows with the content: the page scrolls, the labels stay readable. */
export function darTuval(c: Cizim): { en: number; boy: number } {
  const ek =
    c.tur === "sayi_dagilimi" && c.degerler.length > 6
      ? 80
      : c.tur === "karsilastirma"
        ? Math.max(0, c.satirlar.length - 2) * 60
        : 0;
  return { en: TUVAL.dar.en, boy: TUVAL.dar.boy + ek };
}

/**
 * The drawing as shapes. `cevapsiz`: a practice slide shows the data without the answers
 * (no order, mean, median or marked value).
 */
export function cizimiYerlestir(
  c: Cizim,
  tuval: { en: number; boy: number } = TUVAL.genis,
  cevapsiz = false,
): Cizimler {
  const { en, boy } = tuval;
  const sekiller = (() => {
    switch (c.tur) {
      case "sayi_dagilimi":
        return sayiDagilimi(c, en, boy, cevapsiz);
      case "sayi_dogrusu":
        return sayiDogrusu(c, en, boy);
      case "sutun":
        return sutun(c, en, boy);
      case "kesir":
        return kesir(c, en, boy);
      case "akis":
        return akis(c, en, boy);
      case "karsilastirma":
        return karsilastirma(c, en, boy);
      case "zaman":
        return zaman(c, en, boy);
    }
  })();
  return { en, boy, sekiller: esitle(sekiller) };
}
