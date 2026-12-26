import type { CizimDurumu } from "./cizim-durum";
import { cerceve, kesirYazisi } from "./cizim-ortak";
import type { Cizim } from "./cizim-schema";
import { motifKoy, type MotifAdi } from "./gorsel-motif";
import { metinEni } from "./metin-olcu";
import {
  ILISKILER,
  RENKLER,
  type Iliski,
  type Molekul,
  type Nesne,
  type RenkAdi,
  type Yapi,
  type Yon,
} from "./sahne-schema";
import { esitlik, kesirKarsilastir, sayiYaz, temizle } from "./sayi";
import { RENK, yay, yazi, type Sekil } from "./sekiller";

// One entry for each kind of scene: how it is drawn, said in words, hinted at, answered and
// edited as text. A new kind is added here and in `sahne-schema.ts`, nowhere else.

type Tur<K> = Extract<Cizim, { tur: K }>;
type Alan = { x: number; y: number; w: number; h: number; dar: boolean };
type Nokta = [number, number];

type Tanim<C> = {
  ciz: (c: C, a: Alan, d: CizimDurumu) => Sekil[];
  /** What the drawing shows, without the title; a closed answer is not in it. */
  aciklama: (c: C, d: CizimDurumu) => string;
  /** How to go about the task, never what comes out of it. */
  ipucu: (c: C) => string;
  /** The answer key for the teacher; null when the drawing asks nothing. */
  cevap: (c: C, siralat: boolean) => string | null;
  /** The button that opens the result on a worked example; null: nothing is held back. */
  sonucAdi: (c: C) => string | null;
  /** Label, text and reader of the edit field. */
  etiket: string;
  metin: (c: C) => string;
  oku: (satirlar: string[], eski: C) => unknown;
  /** The least height that still reads from the back, at full width; and the phone's height. */
  enAz: (c: C) => number;
  dar: (c: C) => number;
};

// ---- Small helpers ----

const kucult = (m: string) => m.toLocaleLowerCase("tr");
const ilkBuyuk = (m: string) => m.charAt(0).toLocaleUpperCase("tr") + m.slice(1);
const kapali = (d: CizimDurumu) => !d.sonuc;
/** Names of what is seen: only a task hides them, not the opening slide. */
const adsiz = (d: CizimDurumu) => !d.sonuc && !d.giris;
const cizgi = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  renk: string = RENK.kabuk,
  kalinlik = 2.5,
  ek: { ok?: boolean; kesik?: boolean } = {},
): Sekil => ({ t: "cizgi", x1, y1, x2, y2, renk, kalinlik, ...ek });
const daire = (x: number, y: number, r: number, dolgu: string, kenar?: string, k = 2): Sekil => ({
  t: "elips",
  x: x - r,
  y: y - r,
  w: 2 * r,
  h: 2 * r,
  dolgu,
  ...(kenar ? { cizgi: kenar, kalinlik: k } : {}),
});
const alan = (noktalar: Nokta[], dolgu: string, kenar?: string, k = 2): Sekil => ({
  t: "yol",
  kapali: true,
  noktalar,
  dolgu,
  ...(kenar ? { cizgi: kenar, kalinlik: k } : {}),
});
const egri = (noktalar: Nokta[], renk: string, k = 2.5): Sekil => ({
  t: "yol",
  kapali: false,
  noktalar,
  cizgi: renk,
  kalinlik: k,
});
const kutu = (
  x: number,
  y: number,
  w: number,
  h: number,
  dolgu: string,
  kenar?: string,
  r = 12,
): Sekil => ({
  t: "kutu",
  x,
  y,
  w,
  h,
  r,
  dolgu,
  ...(kenar ? { cizgi: kenar, kalinlik: 1.8 } : {}),
});
const soruKutusu = (x: number, y: number, w: number, h: number): Sekil[] => [
  { t: "kutu", x, y, w, h, r: 10, cizgi: RENK.ikincil, kalinlik: 1.5, kesik: true },
  yazi("?", x, y, w, h, { buyuk: 28, kucuk: 14, kalin: true, renk: RENK.ikincil }),
];
const elipsYolu = (mx: number, my: number, rx: number, ry: number): Nokta[] =>
  Array.from({ length: 49 }, (_, i): Nokta => {
    const a = (i / 48) * 2 * Math.PI;
    return [mx + rx * Math.cos(a), my + ry * Math.sin(a)];
  });

/** A mixed order of n things that is never the sorted one (n > 1). */
export const karisik = (n: number): number[] => {
  const m = n % 2 === 1 ? n : n + 1;
  return Array.from({ length: n }, (_, i) => (2 * i + 1) % m);
};

// ---- Names ----

export const NESNE_ADI: Record<Nesne, string> = {
  kalem: "kalem",
  kitap: "kitap",
  elma: "elma",
  top: "top",
  kutu: "kutu",
  masa: "masa",
  sandalye: "sandalye",
  kedi: "kedi",
  kopek: "köpek",

  kus: "kuş",
  balik: "balık",
  canta: "çanta",
  araba: "araba",
  cicek: "çiçek",
  agac: "ağaç",
  ev: "ev",
  bardak: "bardak",
  saat: "saat",
  cocuk: "çocuk",
  yildiz: "yıldız",
  dogru: "doğru parçası",
  anahtar: "anahtar",
  defter: "defter",
  raf: "raf",
  oyuncak: "oyuncak",
};
const nesneMotifi = (n: Nesne): MotifAdi | null => (n === "dogru" ? null : n);

export const RENK_ADI: Record<RenkAdi, string> = {
  kirmizi: "kırmızı",
  yesil: "yeşil",
  mavi: "mavi",
  sari: "sarı",
  turuncu: "turuncu",
  mor: "mor",
  kahverengi: "kahverengi",
  pembe: "pembe",
};
const RENK_KODU: Record<RenkAdi, string> = {
  kirmizi: "#B8402E",
  yesil: "#5E9150",
  mavi: "#4F7FB0",
  sari: "#E8B53A",
  turuncu: "#D9772B",
  mor: "#7D5BA6",
  kahverengi: "#8A5A32",
  pembe: "#D98AA5",
};

export const ILISKI_ADI: Record<Iliski, string> = {
  ustunde: "üstünde",
  altinda: "altında",
  icinde: "içinde",
  yaninda: "yanında",
  arasinda: "arasında",
  onunde: "önünde",
  arkasinda: "arkasında",
};

export const YAPI_ADI: Record<Yapi, string> = {
  hucre_duvari: "Hücre duvarı",
  hucre_zari: "Hücre zarı",
  sitoplazma: "Sitoplazma",
  cekirdek: "Çekirdek",
  koful: "Koful",
  kloroplast: "Kloroplast",
  mitokondri: "Mitokondri",
};
const YALNIZ_BITKI: readonly Yapi[] = ["hucre_duvari", "kloroplast"];

/** The key whose Turkish name this is; case and Turkish letters may differ. */
function anahtari<K extends string>(adlar: Record<K, string>, ad: string): K | null {
  const sade = (m: string) => kucult(m).trim();
  const bulunan = (Object.keys(adlar) as K[]).find(
    (k) => sade(adlar[k]) === sade(ad) || k === sade(ad),
  );
  return bulunan ?? null;
}

// ---- Fractions on the number line ----

const obeb = (a: number, b: number): number => (b === 0 ? a : obeb(b, a % b));
const okek = (l: number[]) => l.reduce((a, b) => (a * b) / obeb(a, b), 1);

/** Left edges for labels over their points: pushed apart evenly until none touch. */
function yanaAc(noktalar: number[], enler: number[], sol: number, sag: number): number[] {
  const x = noktalar.map((n, i) => n - (enler[i] ?? 0) / 2);
  for (let tur = 0; tur < 40; tur++) {
    for (let i = 1; i < x.length; i++) {
      const bindi = (x[i - 1] ?? 0) + (enler[i - 1] ?? 0) + 10 - (x[i] ?? 0);
      if (bindi <= 0) continue;
      x[i - 1] = (x[i - 1] ?? 0) - bindi / 2;
      x[i] = (x[i] ?? 0) + bindi / 2;
    }
    x.forEach((v, i) => (x[i] = Math.min(sag - (enler[i] ?? 0), Math.max(sol, v))));
  }
  return x;
}

function kesirDogrusu(c: Tur<"kesir_dogrusu">, a: Alan, d: CizimDurumu): Sekil[] {
  const s: Sekil[] = [];
  const x0 = a.x + 34;
  const x1 = a.x + a.w - 40;
  const yer = (o: number) => x0 + o * (x1 - x0);
  // Equal fractions share one point: 1/2 and 2/4 are the same place.
  const gruplar: { oran: number; kesirler: typeof c.kesirler }[] = [];
  for (const k of [...c.kesirler].sort((p, q) => p.pay * q.payda - q.pay * p.payda)) {
    const son = gruplar[gruplar.length - 1];
    const ilk = son?.kesirler[0];
    if (son && ilk && ilk.pay * k.payda === k.pay * ilk.payda) son.kesirler.push(k);
    else gruplar.push({ oran: k.pay / k.payda, kesirler: [k] });
  }
  const acik = !kapali(d);
  const altPay = acik && a.h >= 190 ? 62 : 36;
  const kw = 46;
  // Labels of near points move apart sideways and lead back to their points.
  const enler = gruplar.map((g) => g.kesirler.length * kw + (g.kesirler.length - 1) * 22);
  const yerler = yanaAc(
    gruplar.map((g) => yer(g.oran)),
    enler,
    a.x,
    a.x + a.w,
  );
  const secenekH = acik ? 0 : Math.min(84, a.h * 0.38);
  const kh = Math.min(84, a.h - altPay - 40 - secenekH);
  const y = acik
    ? a.y + a.h - altPay - Math.max(0, (a.h - altPay - 40 - kh) / 2)
    : a.y + a.h - altPay - 14;

  // The fractions to place are given apart from the line; which point is which is the question.
  if (!acik) {
    const w = 74;
    const ara = 26;
    const top = c.kesirler.length * w + (c.kesirler.length - 1) * ara;
    c.kesirler.forEach((k, i) => {
      const x = a.x + (a.w - top) / 2 + i * (w + ara);
      s.push(
        kutu(x, a.y + 2, w, secenekH - 6, RENK.beyaz, RENK.cizgi),
        ...kesirYazisi(k.pay, k.payda, x, a.y + 4, w, secenekH - 10),
      );
    });
  }
  s.push(cizgi(a.x + 4, y, a.x + a.w - 4, y, RENK.kabuk, 3, { ok: true }));
  // Equal steps the students can count, when there are not too many of them.
  const adim = okek(c.kesirler.map((k) => k.payda));
  const bolme = adim <= 12 ? adim : 1;
  for (let i = 0; i <= bolme; i++) {
    const uc = i === 0 || i === bolme;
    const boy = uc ? 13 : 8;
    s.push(cizgi(yer(i / bolme), y - boy, yer(i / bolme), y + boy, RENK.kabuk, uc ? 3 : 2));
  }
  for (const u of [0, 1]) {
    s.push(yazi(String(u), yer(u) - 22, y + 14, 44, 28, { buyuk: 26, kucuk: 16, kalin: true }));
  }
  gruplar.forEach((g, i) => {
    const kx = yerler[i] ?? 0;
    const x = yer(g.oran);
    if (acik) {
      const ky = y - 32 - kh;
      s.push(cizgi(kx + (enler[i] ?? kw) / 2, ky + kh, x, y - 10, RENK.cini, 2, { kesik: true }));
      g.kesirler.forEach((f, n) => {
        const fx = kx + n * (kw + 22);
        s.push(...kesirYazisi(f.pay, f.payda, fx, ky, kw, kh));
        if (n > 0) {
          s.push(yazi("=", fx - 22, ky, 22, kh, { buyuk: 28, kucuk: 14, kalin: true }));
        }
      });
      if (altPay > 40 && g.oran > 0 && g.oran < 1 && !a.dar) {
        const f = g.kesirler[0];
        const ad = `${f?.pay}/${f?.payda} ${esitlik(g.oran)} ${sayiYaz(g.oran)}`;
        const w = 120;
        // Two near points get their decimals on two lines.
        const kat = i % 2;
        s.push(
          yazi(ad, Math.max(a.x + 40, x - w / 2), y + 14 + kat * 24, w, 24, {
            buyuk: 20,
            kucuk: 16,
            renk: RENK.ikincil,
          }),
        );
      }
    }
    s.push(daire(x, y, 10, RENK.cini, RENK.beyaz, 2));
    if (!acik) {
      s.push(
        yazi("?", x - 16, y - 44, 32, 30, {
          buyuk: 26,
          kucuk: 16,
          kalin: true,
          renk: RENK.ciniKoyu,
        }),
      );
    }
  });
  return s;
}

// ---- Things: how many, how long, what colour, on which side ----

type Tekil = { nesne: Nesne; renk: string | null; boy: number; ad: string; sira: number };

/** The single things with a length, in the order they stand. */
function boyluNesneler(c: Tur<"nesneler">, d: Pick<CizimDurumu, "siralat" | "sonuc">): Tekil[] {
  const l = c.gruplar.flatMap((g): Tekil[] => {
    const renk = g.renk ? RENK_KODU[g.renk] : null;
    if (g.boylar?.length) {
      return g.boylar.map((b) => ({
        nesne: g.nesne,
        renk,
        boy: b,
        sira: 0,
        // Example lengths are not measurements: they get letters.
        ad: g.farkliBoy ? "" : `${sayiYaz(b)}${c.birim ? ` ${c.birim}` : ""}`,
      }));
    }
    if (!g.farkliBoy) return [];
    const n = g.adet;
    return karisik(n).map((k) => ({
      nesne: g.nesne,
      renk,
      boy: n === 1 ? 1 : 0.42 + (0.58 * k) / (n - 1),
      ad: "",
      sira: 0,
    }));
  });
  if (c.sirali) l.sort((p, q) => p.boy - q.boy);
  const artan = l.every((x, i) => i === 0 || (l[i - 1]?.boy ?? 0) <= x.boy);
  const sirala = c.sirali || (d.siralat && d.sonuc);
  // Letters belong to the things, so they stay with them when the row is put in order.
  // So do the colours.
  let adli = l.map((x, i) => ({ ...x, sira: i, ad: x.ad || String.fromCharCode(65 + i) }));
  if (d.siralat && !d.sonuc && artan && l.length > 1) {
    adli = karisik(l.length).flatMap((k) => adli[k] ?? []);
  }
  return sirala ? [...adli].sort((p, q) => p.boy - q.boy) : adli;
}

/** A pencil of the given length: only the body grows, the tip stays a tip. */
function kalemCiz(x: number, y: number, boy: number, h: number, renk: string): Sekil[] {
  const uc = h * 1.05;
  const silgi = h * 0.5;
  return [
    kutu(x, y, silgi, h, RENK.cini, undefined, 3),
    { t: "kutu", x: x + silgi, y, w: boy - silgi - uc, h, dolgu: renk },
    cizgi(x + silgi, y + h / 2, x + boy - uc, y + h / 2, "#FFFFFF", 1.6),
    alan(
      [
        [x + boy - uc, y],
        [x + boy, y + h / 2],
        [x + boy - uc, y + h],
      ],
      "#F3D9B1",
    ),
    alan(
      [
        [x + boy - uc * 0.36, y + h * 0.32],
        [x + boy, y + h / 2],
        [x + boy - uc * 0.36, y + h * 0.68],
      ],
      RENK.kabuk,
    ),
  ];
}

const KALEM_RENKLERI = [RENK.bal, "#4F7FB0", "#5E9150", "#7D5BA6", "#D9772B"];

function boyluCiz(l: Tekil[], a: Alan): Sekil[] {
  const s: Sekil[] = [];
  const enCok = Math.max(...l.map((x) => x.boy));
  const yatay = l.every((x) => x.nesne === "kalem" || x.nesne === "dogru");
  if (yatay) {
    const adW = Math.max(...l.map((x) => metinEni(x.ad))) * 24 + 20;
    const satir = Math.min(62, a.h / l.length);
    const y0 = a.y + (a.h - satir * l.length) / 2;
    const tam = Math.min(a.w - adW - 8, 640);
    // All start from the same line: that is what makes the lengths comparable.
    const x0 = a.x + adW + Math.max(0, (a.w - adW - tam) / 2);
    s.push(
      cizgi(x0 - 6, y0 + 2, x0 - 6, y0 + satir * l.length - 2, RENK.cizgi, 2, { kesik: true }),
    );
    l.forEach((x, i) => {
      const h = Math.min(30, satir * 0.56);
      const y = y0 + i * satir + (satir - h) / 2;
      const boy = (x.boy / enCok) * tam;
      s.push(
        yazi(x.ad, x0 - adW - 4, y - 8, adW - 12, h + 16, {
          buyuk: 24,
          kucuk: 15,
          kalin: true,
          hiza: "sag",
          grup: "boy",
        }),
      );
      if (x.nesne === "kalem") {
        s.push(...kalemCiz(x0, y, boy, h, x.renk ?? KALEM_RENKLERI[x.sira % 5] ?? RENK.bal));
      } else {
        const m = y + h / 2;
        s.push(
          cizgi(x0, m, x0 + boy, m, x.renk ?? RENK.cini, 4),
          daire(x0, m, 6, RENK.kabuk),
          daire(x0 + boy, m, 6, RENK.kabuk),
        );
      }
    });
    return s;
  }
  // Standing things share the ground; their heights are in proportion.
  const w = a.w / l.length;
  const adH = 34;
  const tam = Math.min(a.h - adH, (w * 0.92) / 0.9);
  const taban = a.y + (a.h - adH + tam) / 2;
  s.push(cizgi(a.x + 6, taban, a.x + a.w - 6, taban, RENK.cizgi, 3));
  l.forEach((x, i) => {
    const boy = (x.boy / enCok) * tam;
    const m = nesneMotifi(x.nesne) ?? "kutu";
    s.push(
      ...motifKoy(m, a.x + i * w + (w - boy) / 2, taban - boy * 0.94, boy, x.renk),
      yazi(x.ad, a.x + i * w, taban + 5, w, adH - 5, {
        buyuk: 25,
        kucuk: 15,
        kalin: true,
        grup: "boy",
      }),
    );
  });
  return s;
}

type Grup = Tur<"nesneler">["gruplar"][number];
const grupAdi = (g: Grup) =>
  g.etiket || `${g.adet} ${g.renk ? `${RENK_ADI[g.renk]} ` : ""}${NESNE_ADI[g.nesne]}`;
/** The label while the number is still the question: only what does not give it away. */
const grupIpucu = (g: Grup) =>
  g.etiket ? g.etiket.replace(/^\s*(?:\d+|\p{L}+)\s+/u, "") : g.renk ? RENK_ADI[g.renk] : "";

/** Every book with its own clock under it: the times stand where they belong. */
export const kitapSaat = (c: Tur<"nesneler">) => {
  const [k, z] = c.gruplar;
  return c.gruplar.length === 2 &&
    k?.nesne === "kitap" &&
    z?.nesne === "saat" &&
    k.adet === z.adet &&
    k.adet <= 3
    ? { adet: k.adet, sureler: z.boylar ?? null }
    : null;
};
const KITAP_RENGI = ["#4F81B0", RENK.cini, "#5C9150"];

function kitapSaatCiz(
  { adet, sureler }: { adet: number; sureler: number[] | null },
  a: Alan,
): Sekil[] {
  const w = a.w / adet;
  const yaziH = 40;
  const kh = Math.min(w * 0.78, (a.h - yaziH) * 0.44);
  const r = Math.min(w * 0.36, (a.h - yaziH - kh - 16) / 2);
  const top = kh + 16 + 2 * r + yaziH;
  const y0 = a.y + (a.h - top) / 2;
  // Without a time in the lesson the hands only differ; no number is written.
  const ornek = [20, 40, 30];
  return Array.from({ length: adet }, (_, i) => i).flatMap((i): Sekil[] => {
    const mx = a.x + (i + 0.5) * w;
    const cy = y0 + kh + 16 + r;
    const dk = sureler?.[i] ?? ornek[i] ?? 30;
    const aci = (Math.min(dk, 60) / 60) * 360 - 90;
    const uc = (q: number, o: number): Nokta => [
      mx + r * o * Math.cos((q * Math.PI) / 180),
      cy + r * o * Math.sin((q * Math.PI) / 180),
    ];
    const el = (q: number, o: number, k: number, renk: string) => {
      const [x2, y2] = uc(q, o);
      return cizgi(mx, cy, x2, y2, renk, k);
    };
    return [
      ...motifKoy("kitap", mx - kh / 2, y0, kh, KITAP_RENGI[i] ?? null),
      daire(mx, cy, r, RENK.beyaz, RENK.kabuk, Math.max(3, r * 0.07)),
      alan([[mx, cy], ...yay(mx, cy, r * 0.8, -90, aci, 40)], "#F8DFA6"),
      ...Array.from({ length: 12 }, (_, n) => {
        const [x1, y1] = uc(n * 30, 0.8);
        const [x2, y2] = uc(n * 30, 0.91);
        return cizgi(x1, y1, x2, y2, RENK.kabuk, n % 3 === 0 ? 3.5 : 2);
      }),
      el(-90, 0.5, r * 0.07, RENK.ikincil),
      el(aci, 0.74, r * 0.07, RENK.cini),
      daire(mx, cy, r * 0.07, RENK.kabuk),
      yazi(
        sureler ? `${sureler[i] ?? ""} dakika` : `${i + 1}. okuma: ? dk`,
        mx - w / 2,
        cy + r + 6,
        w,
        yaziH - 6,
        { buyuk: 28, kucuk: 15, kalin: true, grup: "sure" },
      ),
    ];
  });
}

function nesneler(c: Tur<"nesneler">, a: Alan, d: CizimDurumu): Sekil[] {
  const cift = kitapSaat(c);
  if (cift) return kitapSaatCiz(cift, a);
  const boylu = boyluNesneler(c, d);
  if (boylu.length > 0) return boyluCiz(boylu, a);
  const s: Sekil[] = [];
  const sol = c.gruplar.filter((g) => g.yer === "sol");
  const sag = c.gruplar.filter((g) => g.yer === "sag");
  const ayrik = sol.length > 0 && sag.length > 0;
  const l = ayrik ? [...sol, ...sag] : c.gruplar;
  const yukseklik = a.dar && !ayrik && l.length > 2 ? a.h / l.length : a.h;
  const alt = a.dar && !ayrik && l.length > 2;
  const bosluk = ayrik ? Math.min(110, a.w * 0.14) : 18;
  const pay = (g: Grup) => (alt ? 1 : 0.7 + g.adet * 0.3);
  const toplam = l.reduce((t, g) => t + pay(g), 0);
  const en = alt ? a.w : a.w - bosluk * (l.length - 1);
  const adH = 38;
  const kutular = l.map((g) => ({ g, w: alt ? a.w : (en * pay(g)) / toplam }));
  const olcu = (g: Grup, w: number) => {
    let eniyi = { boy: 0, sutun: 1 };
    for (let sutun = 1; sutun <= g.adet; sutun++) {
      const satir = Math.ceil(g.adet / sutun);
      const boy = Math.min((w - 20) / sutun, (yukseklik - adH - 14) / satir);
      if (boy > eniyi.boy) eniyi = { boy, sutun };
    }
    return eniyi;
  };
  // Everything has the same size, so that only the number differs.
  const boy = Math.min(150, ...kutular.map(({ g, w }) => olcu(g, w).boy));
  let x = a.x;
  kutular.forEach(({ g, w }, i) => {
    const y = alt ? a.y + i * yukseklik : a.y;
    const sutun = Math.min(g.adet, Math.max(1, Math.floor((w - 20 + 0.5) / boy)));
    const satir = Math.ceil(g.adet / sutun);
    const ust = y + (yukseklik - adH - satir * boy) / 2;
    s.push(kutu(x, y + 2, w, yukseklik - 6, RENK.beyaz, RENK.cizgi, 16));
    for (let n = 0; n < g.adet; n++) {
      const r = Math.floor(n / sutun);
      const buSatir = r === satir - 1 ? g.adet - r * sutun : sutun;
      const nx = x + (w - buSatir * boy) / 2 + (n % sutun) * boy;
      const m = nesneMotifi(g.nesne) ?? "kalem";
      s.push(
        ...motifKoy(
          m,
          nx + boy * 0.06,
          ust + r * boy + boy * 0.03,
          boy * 0.88,
          g.renk ? RENK_KODU[g.renk] : null,
        ),
      );
    }
    const ad = kapali(d) ? grupIpucu(g) : grupAdi(g);
    if (ad) {
      s.push(
        yazi(ad, x + 8, y + yukseklik - adH - 4, w - 16, adH - 4, {
          buyuk: 25,
          kucuk: 15,
          kalin: true,
          grup: "ad",
        }),
      );
    }
    x += alt ? 0 : w + bosluk;
  });
  return s;
}

/** "5 kalem: 6; 8 cm", "2 kırmızı elma, solda" and back. */
const grupMetni = (g: Grup, birim: string): string =>
  [
    `${g.adet} ${g.renk ? `${RENK_ADI[g.renk]} ` : ""}${NESNE_ADI[g.nesne]}`,
    g.boylar?.length
      ? `: ${g.boylar.map((b) => String(b).replace(".", ",")).join("; ")}${birim ? ` ${birim}` : ""}`
      : g.farkliBoy
        ? ", farklı boylarda"
        : "",
    g.yer ? (g.yer === "sol" ? ", solda" : ", sağda") : "",
  ].join("");

function grupOku(satir: string, eski: Grup | undefined): (Grup & { birim: string | null }) | null {
  const m = /^\s*(\d{1,2})\s+(.+)$/u.exec(satir);
  if (!m) return null;
  let kalan = kucult(m[2] ?? "");
  const yer = /,\s*solda\s*$/u.test(kalan) ? "sol" : /,\s*sağda\s*$/u.test(kalan) ? "sag" : null;
  kalan = kalan.replace(/,\s*(?:solda|sağda)\s*$/u, "");
  const farkliBoy = /,\s*farklı boylarda\s*$/u.test(kalan);
  kalan = kalan.replace(/,\s*farklı boylarda\s*$/u, "");
  const [bas = "", olcu] = kalan.split(":");
  const renk = RENKLER.find((r) => bas.startsWith(`${RENK_ADI[r]} `)) ?? null;
  const nesne = anahtari(NESNE_ADI, renk ? bas.slice(RENK_ADI[renk].length + 1) : bas);
  if (!nesne) return null;
  const birim = /(\p{L}{1,10})\s*$/u.exec(olcu ?? "")?.[1] ?? null;
  const boylar = olcu
    ? olcu
        .replace(/\p{L}+\s*$/u, "")
        .split(";")
        .map((b) => Number(b.trim().replace(",", ".")))
    : null;
  const adet = Number(m[1]);
  const ayni = eski && eski.nesne === nesne && eski.adet === adet && (eski.renk ?? null) === renk;
  return {
    nesne,
    adet,
    renk,
    boylar,
    farkliBoy: farkliBoy || (ayni === true && eski.farkliBoy === true),
    yer,
    etiket: ayni ? eski.etiket : null,
    birim,
  };
}

// ---- Where a thing stands ----

/** How far down its square a thing's upper surface is. */
const UST: Partial<Record<Nesne, number>> = {
  masa: 0.42,
  sandalye: 0.5,
  kutu: 0.32,
  canta: 0.24,
  raf: 0.36,
};
/** How many of its shapes are behind something put inside. */
const ARKA: Partial<Record<Nesne, number>> = { kutu: 1, canta: 1 };
const ACIK_ALTLI: readonly Nesne[] = ["masa", "sandalye"];

export function konumCiz(
  nesne: Nesne,
  iliski: Iliski,
  referans: Nesne,
  x: number,
  y: number,
  s: number,
): Sekil[] {
  const n = nesneMotifi(nesne) ?? "kalem";
  const r = nesneMotifi(referans) ?? "kutu";
  const taban = 0.95;
  /** A thing by its middle and the line it stands on. */
  const koy = (m: MotifAdi, orta: number, alt: number, boy: number) =>
    motifKoy(m, x + (orta - boy / 2) * s, y + (alt - 0.92 * boy) * s, boy * s);
  switch (iliski) {
    case "ustunde": {
      const rb = 0.6;
      const ust = taban - 0.92 * rb + (UST[referans] ?? 0.06) * rb;
      return [...koy(r, 0.5, taban, rb), ...koy(n, 0.48, ust + 0.01, 0.4)];
    }
    case "altinda":
      return ACIK_ALTLI.includes(referans)
        ? [...koy(r, 0.5, taban, 0.94), ...koy(n, 0.5, taban, 0.36)]
        : [
            // A closed thing stands on a shelf, so that there is an "under" to stand in.
            ...koy(r, 0.5, 0.48, 0.5),
            cizgi(x + 0.14 * s, y + 0.5 * s, x + 0.86 * s, y + 0.5 * s, RENK.ikincil, 4),
            cizgi(x + 0.16 * s, y + 0.5 * s, x + 0.16 * s, y + taban * s, RENK.ikincil, 3),
            cizgi(x + 0.84 * s, y + 0.5 * s, x + 0.84 * s, y + taban * s, RENK.ikincil, 3),
            ...koy(n, 0.5, taban, 0.38),
          ];
    case "icinde": {
      if (referans === "kutu") {
        // An open box, so that "in" cannot be taken for "on".
        const p = (l: [number, number][]) => l.map(([u, v]): Nokta => [x + u * s, y + v * s]);
        return [
          alan(
            p([
              [0.2, 0.54],
              [0.28, 0.42],
              [0.72, 0.42],
              [0.8, 0.54],
            ]),
            "#6B4A2B",
          ),
          ...koy(n, 0.5, 0.7, 0.5),
          alan(
            p([
              [0.2, 0.54],
              [0.8, 0.54],
              [0.8, 0.95],
              [0.2, 0.95],
            ]),
            "#C99A66",
          ),
          alan(
            p([
              [0.2, 0.54],
              [0.28, 0.42],
              [0.11, 0.38],
              [0.03, 0.5],
            ]),
            "#A87B4B",
          ),
          alan(
            p([
              [0.8, 0.54],
              [0.72, 0.42],
              [0.89, 0.38],
              [0.97, 0.5],
            ]),
            "#A87B4B",
          ),
        ];
      }
      const rb = 0.7;
      const sekiller = koy(r, 0.5, taban, rb);
      const arka = ARKA[referans];
      if (arka === undefined) return [...sekiller, ...koy(n, 0.5, taban - 0.08, 0.36)];
      return [
        ...sekiller.slice(0, arka),
        ...koy(n, 0.46, taban - 0.92 * rb + 0.4 * rb, 0.46),
        ...sekiller.slice(arka),
      ];
    }
    case "yaninda":
      return [...koy(r, 0.28, taban, 0.52), ...koy(n, 0.77, taban, 0.4)];
    case "arasinda":
      return [
        ...koy(r, 0.17, taban, 0.34),
        ...koy(r, 0.83, taban, 0.34),
        ...koy(n, 0.5, taban, 0.28),
      ];
    case "onunde":
      return [...koy(r, 0.55, 0.78, 0.66), ...koy(n, 0.36, taban, 0.42)];
    case "arkasinda":
      return [...koy(n, 0.64, 0.66, 0.5), ...koy(r, 0.42, taban, 0.6)];
  }
}

function konum(c: Tur<"konum">, a: Alan, d: CizimDurumu): Sekil[] {
  const n = c.sahneler.length;
  const ara = 14;
  const adH = a.dar ? 40 : 36;
  // As many side by side as gives the largest pictures: six stand 3 x 2 beside a text.
  const boyut = (sutun: number) => {
    const satir = Math.ceil(n / sutun);
    return Math.min(
      (a.w - ara * (sutun - 1)) / sutun - 6,
      (a.h - ara * (satir - 1)) / satir - adH - 4,
    );
  };
  const sutun = Array.from({ length: a.dar ? Math.min(2, n) : n }, (_, i) => i + 1).reduce(
    (p, q) => (boyut(q) > boyut(p) + 0.5 ? q : p),
    1,
  );
  const satir = Math.ceil(n / sutun);
  const b = Math.min(230, boyut(sutun));
  const h = b + adH + 4;
  const bosluk = satir > 1 ? Math.min(26, (a.h - satir * h) / (satir - 1)) : 0;
  const ust = a.y + (a.h - satir * h - bosluk * (satir - 1)) / 2;
  const pw = Math.min((a.w - ara * (sutun - 1)) / sutun, b + 96);
  return c.sahneler.flatMap((k, i) => {
    const sira = Math.floor(i / sutun);
    const buSatir = sira === satir - 1 ? n - sira * sutun : sutun;
    const bas = a.x + (a.w - buSatir * pw - (buSatir - 1) * ara) / 2;
    const x = bas + (i % sutun) * (pw + ara);
    const y = ust + sira * (h + bosluk);
    const yer = y + b * 0.95;
    return [
      // The ground is all the frame a picture needs.
      cizgi(x + 6, yer, x + pw - 6, yer, RENK.cizgi, 3),
      ...konumCiz(k.nesne, k.iliski, k.referans, x + (pw - b) / 2, y, b),
      ...(kapali(d)
        ? soruKutusu(x + pw / 2 - 46, y + b + 4, 92, adH - 6)
        : [
            yazi(k.etiket, x, y + b + 2, pw, adH - 2, {
              buyuk: 25,
              kucuk: 14,
              kalin: true,
              grup: "konum",
            }),
          ]),
    ];
  });
}

// ---- A sentence taken apart ----

const OGE_RENGI: [RegExp, string, string][] = [
  [/özne/u, "#DCE7F2", "#3E6A97"],
  [/yüklem/u, RENK.yumusak, RENK.ciniKoyu],
  [/nesne/u, RENK.hamur, RENK.karamel],
  [/tümle|tamlay/u, "#E2EEDF", "#3F6B43"],
];

function cumle(c: Tur<"cumle">, a: Alan, d: CizimDurumu): Sekil[] {
  const acik = !kapali(d);
  const etiketP = Math.min(26, a.w < 450 ? 18 : 26);
  type Parca = (typeof c.parcalar)[number];
  // A name may be wider than its word: the word then gets the room its name needs.
  const eni = (p: Parca, punto: number) =>
    Math.max(metinEni(p.metin) * punto, p.oge ? (acik ? metinEni(p.oge) * etiketP + 10 : 58) : 0);
  const bosluk = (punto: number) => punto * 0.32;
  const boyu = (l: Parca[], punto: number) =>
    l.reduce((x, p) => x + eni(p, punto) + bosluk(punto), -bosluk(punto));
  /** The sentence in this many lines, broken where the longest line is shortest. */
  const bol = (satir: number, punto: number): Parca[][] => {
    const n = c.parcalar.length;
    const eniyi = (bas: number, k: number): { en: number; l: Parca[][] } => {
      if (k === 1) {
        const l = c.parcalar.slice(bas);
        return { en: boyu(l, punto), l: [l] };
      }
      let secim: { en: number; l: Parca[][] } | null = null;
      for (let son = bas + 1; son <= n - k + 1; son++) {
        const ilk = c.parcalar.slice(bas, son);
        const kalan = eniyi(son, k - 1);
        const en = Math.max(boyu(ilk, punto), kalan.en);
        if (!secim || en < secim.en) secim = { en, l: [ilk, ...kalan.l] };
      }
      return secim ?? { en: Infinity, l: [c.parcalar.slice(bas)] };
    };
    return eniyi(0, Math.min(satir, n)).l;
  };
  const satirBoyu = (punto: number) => punto * 1.25 + 58;
  const dene = (satir: number, enAz: number) => {
    for (let punto = 92; punto >= enAz; punto -= 2) {
      const l = bol(satir, punto);
      if (l.length * satirBoyu(punto) <= a.h + 1 && l.every((x) => boyu(x, punto) <= a.w))
        return { l, punto };
    }
    return null;
  };
  // One line reads as a sentence; it is broken only when it would become too small.
  const { l, punto } = dene(1, 32) ??
    dene(2, 24) ??
    dene(3, 18) ??
    dene(4, 14) ?? { l: bol(4, 14), punto: 14 };
  const satirH = satirBoyu(punto);
  const y0 = a.y + (a.h - l.length * satirH) / 2;
  return l.flatMap((satir, i) => {
    let x = a.x + (a.w - boyu(satir, punto)) / 2;
    const y = y0 + i * satirH;
    return satir.flatMap((p): Sekil[] => {
      const w = eni(p, punto);
      const bx = x;
      x += w + bosluk(punto);
      const soz = Math.min(w, metinEni(p.metin) * punto);
      const oge = p.oge ?? "";
      const renk = acik
        ? (OGE_RENGI.find(([re]) => re.test(kucult(oge)))?.[2] ?? RENK.ikincil)
        : RENK.ikincil;
      const altY = y + punto * 1.25;
      const orta = bx + w / 2;
      return [
        yazi(p.metin, bx - 4, y, w + 8, punto * 1.2, {
          buyuk: punto,
          kucuk: 14,
          kalin: true,
          grup: "soz",
          renk: oge && acik ? renk : RENK.kabuk,
        }),
        ...(oge
          ? [
              cizgi(orta - soz / 2, altY, orta + soz / 2, altY, acik ? renk : RENK.cizgi, 6),
              cizgi(orta, altY + 3, orta, altY + 17, acik ? renk : RENK.cizgi, 3),
              ...(acik
                ? [
                    yazi(oge, orta - w / 2 - 10, altY + 18, w + 20, 34, {
                      buyuk: etiketP,
                      kucuk: 14,
                      kalin: true,
                      renk,
                      grup: "oge",
                    }),
                  ]
                : soruKutusu(orta - 29, altY + 18, 58, 32)),
            ]
          : []),
      ];
    });
  });
}

// ---- Sun, Earth, Moon ----

const DUNYA = "#4F7FB0";
const AY = "#B8BEC8";
/** An orbit is a path, not ink: blue on paper, light on the dark slide. */
const YORUNGE = "#5E8DB8";
const dunyaCiz = (x: number, y: number, r: number): Sekil[] => [
  daire(x, y, r, DUNYA),
  ...(r > 12
    ? [
        alan(
          yay(x - r * 0.3, y - r * 0.25, r * 0.42, 0, 360, 14).map(([px, py], i): Nokta => [
            px + (i % 3) * r * 0.05,
            py,
          ]),
          "#6E9B6B",
        ),
        alan(yay(x + r * 0.35, y + r * 0.35, r * 0.28, 0, 360, 12), "#6E9B6B"),
      ]
    : []),
];

const GOK_ADI = {
  yorunge: "yörünge",
  iki_dolanma: "iki dolanma",
  donme_dolanma: "dönme ve dolanma",
  gunes_tutulmasi: "güneş tutulması",
  ay_tutulmasi: "ay tutulması",
  ay_evreleri: "ay evreleri",
  gece_gunduz: "gece ve gündüz",
} as const;

const EVRELER: readonly string[] = [
  "Yeni Ay",
  "Hilal",
  "İlk Dördün",
  "Şişkin Ay",
  "Dolunay",
  "Şişkin Ay",
  "Son Dördün",
  "Hilal",
];

/**
 * The lit part of the Moon as seen from the northern half of the Earth: it grows from the right
 * and shrinks towards the left. `k` is the eighth of the cycle, 0 at the new moon.
 */
export function ayIsigi(x: number, y: number, r: number, k: number): [number, number][] {
  const buyuyen = k <= 4;
  const f = (buyuyen ? k : 8 - k) / 8;
  const yon = buyuyen ? 1 : -1;
  const aci = Array.from({ length: 25 }, (_, i) => -Math.PI / 2 + (i * Math.PI) / 24);
  const sinir = Math.cos(2 * Math.PI * f);
  return [
    ...aci.map((q): [number, number] => [x + yon * r * Math.cos(q), y + r * Math.sin(q)]),
    ...[...aci]
      .reverse()
      .map((q): [number, number] => [x + yon * r * sinir * Math.cos(q), y + r * Math.sin(q)]),
  ];
}

function ayEvreleri(a: Alan, d: CizimDurumu): Sekil[] {
  const sutun = a.w > 760 ? 8 : 4;
  const satir = 8 / sutun;
  const notH = 24;
  const w = a.w / sutun;
  const h = Math.min((a.h - notH) / satir, w * 1.5);
  const y0 = a.y + (a.h - notH - h * satir) / 2;
  const adH = Math.min(34, h * 0.32);
  const r = Math.min(w * 0.36, (h - adH - 10) / 2);
  return [
    ...EVRELER.flatMap((ad, k): Sekil[] => {
      const x = a.x + (k % sutun) * w + w / 2;
      const y = y0 + Math.floor(k / sutun) * h + 4 + r;
      return [
        daire(x, y, r, "#4B5563", RENK.kabuk, 1.5),
        ...(k === 0 ? [] : [alan(ayIsigi(x, y, r, k), "#F3E9C9")]),
        ...(adsiz(d)
          ? soruKutusu(x - 24, y + r + 5, 48, adH - 4)
          : [
              yazi(ad, x - w / 2 + 2, y + r + 4, w - 4, adH - 2, {
                buyuk: 22,
                kucuk: 13,
                kalin: true,
                grup: "evre",
              }),
            ]),
      ];
    }),
    yazi("Kuzey Yarım Küre'den görünüş", a.x, a.y + a.h - notH + 2, a.w, notH - 2, {
      buyuk: 18,
      kucuk: 13,
      renk: RENK.ikincil,
    }),
  ];
}

/** The Sun lights one half of the Earth; the Earth turns on its own axis. */
function geceGunduz(a: Alan, d: CizimDurumu): Sekil[] {
  const notH = 24;
  const h = a.h - notH;
  const r = Math.min(h * 0.31, a.w * 0.17);
  const my = a.y + h * 0.46;
  const ex = a.x + a.w * 0.64;
  const gr = Math.min(r * 0.85, a.w * 0.11);
  const gx = a.x + gr * 1.3 + 4;
  const egik = 0.24;
  const bx = Math.sin(egik) * (r + 26);
  const by = Math.cos(egik) * (r + 26);
  const ux = ex + bx * 0.92;
  const uy = my - by * 0.92;
  const ad = (m: string, x: number, y: number, w: number) =>
    adsiz(d)
      ? soruKutusu(x - 26, y, 52, 30)
      : [yazi(m, x - w / 2, y, w, 32, { buyuk: 25, kucuk: 15, kalin: true, grup: "ad" })];
  const isin = [-0.62, 0, 0.62].map((k) =>
    cizgi(gx + gr * 1.5, my + k * r, ex - r - 14, my + k * r, RENK.bal, 4, { ok: true }),
  );
  return [
    daire(gx, my, gr * 1.24, "#FBE3A8"),
    daire(gx, my, gr, RENK.bal),
    ...isin,
    ...dunyaCiz(ex, my, r),
    // The half turned away from the Sun.
    alan(yay(ex, my, r, -90, 90, 32), "#24344D"),
    cizgi(ex - bx * 0.94, my + by * 0.94, ex - bx * 0.8, my + by * 0.8, RENK.kabuk, 4),
    cizgi(ex + bx * 0.8, my - by * 0.8, ex + bx, my - by, RENK.kabuk, 4),
    // Seen with north up the Earth turns from west to east: to the right on the side we see.
    egri(
      Array.from({ length: 21 }, (_, i): Nokta => {
        const q = Math.PI - (i * Math.PI) / 20;
        return [ux + 24 * Math.cos(q), uy + 8 * Math.sin(q)];
      }),
      RENK.cini,
      3.5,
    ),
    cizgi(ux + 21, uy + 4, ux + 25, uy - 7, RENK.cini, 3.5, { ok: true }),
    ...ad("Güneş", gx, my + gr * 1.24 + 6, 110),
    ...ad("Gündüz", ex - Math.max(66, r * 0.8), my + r + 6, 110),
    ...ad("Gece", ex + Math.max(44, r * 0.6), my + r + 6, 90),
    ...(adsiz(d) || a.dar
      ? []
      : [
          yazi("Dünya kendi ekseninde döner", ex + r + 14, my - 40, a.x + a.w - ex - r - 18, 80, {
            buyuk: 22,
            kucuk: 13,
            renk: RENK.ikincil,
          }),
        ]),
    yazi("Boyutlar ve uzaklıklar ölçekli değildir.", a.x, a.y + a.h - notH + 2, a.w, notH - 2, {
      buyuk: 18,
      kucuk: 13,
      renk: RENK.ikincil,
    }),
  ];
}

/** On the opening slide the sky is the slide's own dark, with nothing between them. */
const GECE: Record<string, string> = {
  [RENK.kabuk]: "#F4EFE4",
  [RENK.ikincil]: "#C3CCD8",
  [YORUNGE]: "#8FB4D6",
  [RENK.krem]: RENK.kabuk,
  [RENK.cini]: "#F0986F",
};
function geceye(l: Sekil[], a: Alan): Sekil[] {
  const cevir = (r?: string) => (r === undefined ? undefined : (GECE[r] ?? r));
  const yildiz = [0.05, 0.93, 0.2, 0.42, 0.97, 0.02, 0.61, 0.8, 0.3].map((u, i): Sekil => {
    const v = [0.1, 0.55, 0.86, 0.03, 0.06, 0.6, 0.9, 0.86, 0.12][i] ?? 0;
    return daire(a.x + u * a.w, a.y + v * a.h, i % 3 === 0 ? 3 : 2, "#E8DFC8");
  });
  return [
    ...yildiz,
    ...l.map((s): Sekil => {
      if (s.t === "yazi" || s.t === "cizgi") return { ...s, renk: cevir(s.renk) ?? s.renk };
      const dolgu = cevir(s.dolgu);
      const kenar = cevir(s.cizgi);
      return { ...s, ...(dolgu ? { dolgu } : {}), ...(kenar ? { cizgi: kenar } : {}) };
    }),
  ];
}

/** Turning on its own axis: a bent arrow round the pole, never an orbit. */
const donmeOku = (x: number, y: number, r: number): Sekil[] => [
  cizgi(x, y - r * 1.34, x, y + r * 1.34, RENK.kabuk, 3),
  egri(
    Array.from({ length: 21 }, (_, i): Nokta => {
      const q = Math.PI * (0.96 - (i / 20) * 0.92);
      return [x + r * 0.55 * Math.cos(q), y - r * 1.16 + r * 0.17 * Math.sin(q)];
    }),
    RENK.cini,
    4.5,
  ),
  cizgi(x + r * 0.5, y - r * 1.1, x + r * 0.58, y - r * 1.24, RENK.cini, 4.5, { ok: true }),
];

/** One body going round another, large, with its arrows on the path itself. */
function dolanma(
  x: number,
  y: number,
  w: number,
  h: number,
  merkez: "gunes" | "dunya",
  ad: (m: string, x: number, y: number, w?: number) => Sekil[],
): Sekil[] {
  const mx = x + w / 2;
  const my = y + h / 2;
  const rx = Math.min(w * 0.4, h * 0.9);
  const ry = Math.min(h * 0.4, rx * 0.8);
  const mr = Math.min(ry * 0.4, rx * 0.34);
  const t = -0.7;
  const ux = mx + rx * Math.cos(t);
  const uy = my + ry * Math.sin(t);
  const ur = mr * (merkez === "gunes" ? 0.52 : 0.4);
  return [
    egri(elipsYolu(mx, my, rx, ry), YORUNGE, 4),
    cizgi(mx - 18, my + ry, mx + 24, my + ry, RENK.cini, 5, { ok: true }),
    cizgi(mx + 18, my - ry, mx - 24, my - ry, RENK.cini, 5, { ok: true }),
    ...(merkez === "gunes"
      ? [daire(mx, my, mr * 1.24, "#FBE3A8"), daire(mx, my, mr, RENK.bal)]
      : dunyaCiz(mx, my, mr)),
    ...(merkez === "gunes" ? dunyaCiz(ux, uy, ur) : [daire(ux, uy, ur, AY, RENK.ikincil, 1.5)]),
    ...ad(
      merkez === "gunes" ? "Güneş" : "Dünya",
      mx,
      my + mr * (merkez === "gunes" ? 1.24 : 1) + 1,
    ),
    ...ad(
      merkez === "gunes" ? "Dünya" : "Ay",
      Math.min(x + w - 50, ux + ur + 30),
      uy - ur - 30,
      90,
    ),
  ];
}

/** Two pictures of the same size beside each other; on a phone one under the other. */
function ikiGok(c: Tur<"gok">, a: Alan, h: number, d: CizimDurumu, ad: GokAdi): Sekil[] {
  const altH = c.durum === "donme_dolanma" ? 78 : 38;
  const w = a.dar ? a.w : (a.w - 28) / 2;
  const bh = a.dar ? (h - 12) / 2 : h;
  const yer = (i: number): [number, number] =>
    a.dar ? [a.x, a.y + i * (bh + 12)] : [a.x + i * (w + 28), a.y];
  const altyazi = (m: string, i: number, y: number): Sekil[] => {
    // The caption names the bodies: it waits with them.
    if (adsiz(d) && c.durum === "iki_dolanma") return [];
    const [x] = yer(i);
    return [
      yazi(m, x, y, w, 34, {
        buyuk: 26,
        kucuk: 14,
        kalin: true,
        renk: i ? RENK.ciniKoyu : "#3E6A97",
        grup: "gok-alt",
      }),
    ];
  };
  const [x1, y1] = yer(0);
  const [x2, y2] = yer(1);
  const ch = bh - altH;
  if (c.durum === "iki_dolanma")
    return [
      ...dolanma(x1, y1, w, ch, "gunes", ad),
      ...dolanma(x2, y2, w, ch, "dunya", ad),
      ...altyazi("Dünya, Güneş'in çevresinde", 0, y1 + ch + 2),
      ...altyazi("Ay, Dünya'nın çevresinde", 1, y2 + ch + 2),
    ];
  const r = Math.min(ch * 0.34, w * 0.26);
  const gun = (x: number, y: number): Sekil[] => [
    alan(yay(x - 58, y, 15, 90, 270, 18), RENK.bal),
    alan(yay(x - 58, y, 15, -90, 90, 18), "#24344D"),
  ];
  const yil = (x: number, y: number): Sekil[] => [
    kutu(x - 74, y - 15, 32, 30, RENK.beyaz, RENK.ikincil, 4),
    kutu(x - 74, y - 15, 32, 9, RENK.cini, undefined, 3),
    ...[0, 1, 2, 3, 4, 5].map((i) =>
      kutu(x - 69 + (i % 3) * 8.5, y - 2 + Math.floor(i / 3) * 8, 5, 5, RENK.ikincil),
    ),
  ];
  const sure = (i: number, m: string, simge: (x: number, y: number) => Sekil[]) => {
    const [x, y] = yer(i);
    const ox = x + w / 2;
    const oy = y + ch + 38;
    return kapali(d)
      ? soruKutusu(ox - 40, oy + 2, 80, 34)
      : [
          ...simge(ox, oy + 19),
          yazi(m, ox - 34, oy, 120, 38, { buyuk: 27, kucuk: 15, kalin: true, hiza: "sol" }),
        ];
  };
  return [
    ...donmeOku(x1 + w / 2, y1 + ch * 0.54, r),
    ...dunyaCiz(x1 + w / 2, y1 + ch * 0.54, r),
    ...dolanma(x2, y2, w, ch, "gunes", ad),
    ...altyazi("Dönme: kendi ekseninde", 0, y1 + ch + 2),
    ...altyazi("Dolanma: Güneş'in çevresinde", 1, y2 + ch + 2),
    ...sure(0, "1 gün", gun),
    ...sure(1, "1 yıl", yil),
  ];
}

type GokAdi = (m: string, x: number, y: number, w?: number) => Sekil[];

function gok(c: Tur<"gok">, a: Alan, d: CizimDurumu): Sekil[] {
  const l = gokCiz(c, a, d);
  return d.giris ? geceye(l, a) : l;
}

function gokCiz(c: Tur<"gok">, a: Alan, d: CizimDurumu): Sekil[] {
  if (c.durum === "ay_evreleri") return ayEvreleri(a, d);
  if (c.durum === "gece_gunduz") return geceGunduz(a, d);
  const olcekNotu = "Boyutlar ve uzaklıklar ölçekli değildir.";
  const s: Sekil[] = [];
  const notH = 26;
  const h = a.h - notH;
  const ad = (m: string, x: number, y: number, w = 130) =>
    adsiz(d) ? soruKutusu(Math.min(a.x + a.w - 54, x - 26), y, 52, 32) : adli(m, x, y, w);
  const adli = (m: string, x: number, y: number, w = 130): Sekil[] => [
    // On the paper's own colour, so that an orbit does not run through the name.
    kutu(x - metinEni(m) * 13 - 4, y + 2, metinEni(m) * 26 + 8, 28, RENK.krem, undefined, 6),
    yazi(m, x - w / 2, y, w, 32, { buyuk: 25, kucuk: 16, kalin: true }),
  ];
  s.push(
    yazi(olcekNotu, a.x, a.y + a.h - notH + 2, a.w, notH - 2, {
      buyuk: 18,
      kucuk: 13,
      renk: RENK.ikincil,
    }),
  );
  if (c.durum === "iki_dolanma" || c.durum === "donme_dolanma")
    return [...s, ...ikiGok(c, a, h, d, c.durum === "iki_dolanma" ? ad : adli)];
  if (c.durum === "yorunge") {
    const mx = a.x + a.w / 2;
    const my = a.y + h / 2;
    const kare = a.w < h * 1.7;
    const rx = Math.min(a.w * (kare ? 0.4 : 0.4), h * 1.15);
    const ry = Math.min(h * 0.42, rx * (kare ? 0.86 : 0.62));
    const gr = Math.min(h * 0.16, rx * 0.28);
    const t = kare ? -0.62 : -0.42;
    const ex = mx + rx * Math.cos(t);
    const ey = my + ry * Math.sin(t);
    const er = Math.min(h * 0.095, 32);
    const ar = er * 1.95;
    s.push(
      egri(elipsYolu(mx, my, rx, ry), YORUNGE, 4),
      // Seen from above the north, Earth goes round towards the right in front of the Sun.
      cizgi(mx - 18, my + ry, mx + 24, my + ry, RENK.cini, 5, { ok: true }),
      cizgi(mx + 18, my - ry, mx - 24, my - ry, RENK.cini, 5, { ok: true }),
      daire(mx, my, gr * 1.28, "#FBE3A8"),
      daire(mx, my, gr, RENK.bal),
      ...ad("Güneş", mx, my + gr * 1.28 - 2 > my + ry - 30 ? my - 16 : my + gr * 1.28 + 2),
      egri(elipsYolu(ex, ey, ar, ar), RENK.ikincil, 2.8),
      ...dunyaCiz(ex, ey, er),
      cizgi(ex - 9, ey + ar, ex + 11, ey + ar, RENK.cini, 3, { ok: true }),
      daire(ex + ar * Math.cos(-0.8), ey + ar * Math.sin(-0.8), er * 0.4, AY, RENK.ikincil, 1.5),
      ...(ex + ar + 90 > a.x + a.w
        ? ad("Dünya", Math.min(a.x + a.w - 42, ex + 12), ey + ar + 6, 84)
        : ad("Dünya", ex + ar + 48, ey + 2, 100)),
      ...ad("Ay", Math.min(a.x + a.w - 24, ex + ar + 14), ey - ar - 24, 60),
    );
    return s;
  }
  const gunes = c.durum === "gunes_tutulmasi";
  const my = a.y + (h - 36) / 2;
  const gr = Math.min(h * 0.3, a.w * 0.14);
  const gx = a.x + gr * 1.3 + 4;
  const ortaR = gunes ? gr * 0.26 : gr * 0.58;
  const sonR = gunes ? gr * 0.62 : gr * 0.26;
  const ox = a.x + a.w * (gunes ? 0.62 : 0.6);
  const sx = a.x + a.w - gr * 1.1;
  const uc = gunes ? sx - sonR * 0.8 : a.x + a.w - 2;
  const ucR = gunes ? ortaR * 0.35 : ortaR * 0.62;
  s.push(
    alan(
      [
        [gx, my - gr],
        [ox, my - ortaR],
        [ox, my + ortaR],
        [gx, my + gr],
      ],
      "#FBEFCF",
    ),
    alan(
      [
        [ox, my - ortaR],
        [uc, my - ucR],
        [uc, my + ucR],
        [ox, my + ortaR],
      ],
      "#6B7280",
    ),
    daire(gx, my, gr * 1.18, "#FBE3A8"),
    daire(gx, my, gr, RENK.bal),
    ...(gunes ? [daire(ox, my, ortaR, AY, RENK.ikincil, 1.5)] : dunyaCiz(ox, my, ortaR)),
    ...(gunes ? dunyaCiz(sx, my, sonR) : [daire(sx, my, sonR, "#8E5B4A", RENK.kabuk, 1.5)]),
    ...(gunes ? [daire(sx - sonR * 0.8, my, sonR * 0.16, RENK.kabuk)] : []),
    ...ad("Güneş", gx, my + gr * 1.18 + 4, 110),
    ...ad(gunes ? "Ay" : "Dünya", ox, my + gr * 1.18 + 4, 110),
    ...ad(gunes ? "Dünya" : "Ay", sx, my + gr * 1.18 + 4, 110),
  );
  return s;
}

// ---- Plant and animal cell ----

const TUM_YAPILAR: readonly Yapi[] = [
  "hucre_duvari",
  "hucre_zari",
  "sitoplazma",
  "cekirdek",
  "koful",
  "kloroplast",
  "mitokondri",
];
export const hucreYapilari = (c: Tur<"hucre">, tur: "bitki" | "hayvan"): Yapi[] => {
  const l = c.yapilar?.length ? TUM_YAPILAR.filter((y) => c.yapilar?.includes(y)) : TUM_YAPILAR;
  return tur === "bitki" ? [...l] : l.filter((y) => !YALNIZ_BITKI.includes(y));
};

/** The cell and the point on each of its parts that a label can lead to. */
export function hucreCiz(tur: "bitki" | "hayvan", x: number, y: number, w: number, h: number) {
  const p = (px: number, py: number): Nokta => [x + (px / 100) * w, y + (py / 100) * h];
  const elips = (mx: number, my: number, rx: number, ry: number, dolgu: string, kenar?: string) => {
    const [ax, ay] = p(mx - rx, my - ry);
    return {
      t: "elips",
      x: ax,
      y: ay,
      w: (2 * rx * w) / 100,
      h: (2 * ry * h) / 100,
      dolgu,
      ...(kenar ? { cizgi: kenar, kalinlik: 2 } : {}),
    } satisfies Sekil;
  };
  const mito = (mx: number, my: number): Sekil[] => [
    elips(mx, my, 7.5, 4.6, "#D98A5E", "#A35A32"),
    egri(
      [-5, -2.5, 0, 2.5, 5].map((dx, i) => p(mx + dx, my + (i % 2 ? 2 : -2))),
      "#A35A32",
      1.6,
    ),
  ];
  const kloro = (mx: number, my: number): Sekil[] => [
    elips(mx, my, 7.5, 5, "#6FA35F", "#3F6B43"),
    cizgi(...p(mx - 4, my), ...p(mx + 4, my), "#3F6B43", 1.8),
  ];
  if (tur === "bitki") {
    const [zx, zy] = p(4, 4.5);
    const sekiller: Sekil[] = [
      kutu(x, y, w, h, "#9DBF83", "#4C7750", 14),
      kutu(zx, zy, w * 0.92, h * 0.91, "#EEF4E2", "#B8860B", 10),
      elips(60, 50, 27, 31, "#CFE3F0", "#7FA6C9"),
      elips(20, 27, 11, 13, "#C9A3C4", "#7D5BA6"),
      elips(20, 27, 4, 5, "#7D5BA6"),
      ...kloro(19, 80),
      ...kloro(50, 89),
      ...kloro(80, 12),
      ...mito(48, 11),
      ...mito(17, 58),
    ];
    return {
      sekiller,
      yer: {
        hucre_duvari: p(1.8, 14),
        hucre_zari: p(4.2, 42),
        sitoplazma: p(30, 68),
        cekirdek: p(14, 27),
        koful: p(45, 50),
        kloroplast: p(13, 80),
        mitokondri: p(11, 58),
      } satisfies Record<Yapi, Nokta>,
    };
  }
  const dis = Array.from({ length: 48 }, (_, i): Nokta => {
    const t = (i / 48) * 2 * Math.PI;
    const r = 1 + 0.035 * Math.sin(3 * t) + 0.025 * Math.cos(5 * t);
    return p(50 + 46 * r * Math.cos(t), 50 + 46 * r * Math.sin(t));
  });
  return {
    sekiller: [
      alan(dis, "#FBEBDD", "#B8860B", 3),
      elips(48, 50, 17, 19, "#C9A3C4", "#7D5BA6"),
      elips(48, 50, 6, 7, "#7D5BA6"),
      elips(74, 32, 6, 6.5, "#CFE3F0", "#7FA6C9"),
      elips(30, 24, 4.5, 5, "#CFE3F0", "#7FA6C9"),
      ...mito(77, 62),
      ...mito(30, 78),
      ...mito(52, 17),
    ] as Sekil[],
    yer: {
      hucre_duvari: p(96, 50),
      hucre_zari: dis[42] ?? p(88, 18),
      sitoplazma: p(68, 78),
      cekirdek: p(63, 50),
      koful: p(78, 32),
      kloroplast: p(50, 50),
      mitokondri: p(83, 62),
    } satisfies Record<Yapi, Nokta>,
  };
}

/** Two unnamed cells are A and B: which one is the plant's is the question. */
const hucreAdi = (tur: "bitki" | "hayvan", i: number, d: CizimDurumu) =>
  adsiz(d) ? `${"AB"[i] ?? ""} hücresi` : tur === "bitki" ? "Bitki hücresi" : "Hayvan hücresi";

function hucre(c: Tur<"hucre">, a: Alan, d: CizimDurumu): Sekil[] {
  const turler: ("bitki" | "hayvan")[] =
    c.hucreler === "ikisi" ? ["bitki", "hayvan"] : [c.hucreler];
  const n = turler.length;
  const basH = 34;
  const s: Sekil[] = [];
  // In a small place the names would be too small to read: say what tells the two apart.
  if (n === 2 && a.w < 640 && (d.giris || !a.dar)) {
    const w = a.w / 2;
    const altH = 46;
    const hh = Math.min(a.h - basH - altH - 6, w * 0.8);
    const ust = d.giris ? a.y + (a.h - basH - hh) / 2 : a.y;
    return turler.flatMap((tur, i) => {
      const hw = Math.min(w - 24, hh * 1.3);
      const x = a.x + i * w;
      const satir = (m: string, y: number, h: number, kalin: boolean) =>
        yazi(m, x + 2, y, w - 4, h, { buyuk: 23, kucuk: 14, kalin, grup: kalin ? "ad" : "fark" });
      return [
        satir(hucreAdi(tur, i, d), ust, basH - 4, true),
        ...hucreCiz(tur, x + (w - hw) / 2, ust + basH, hw, hh).sekiller,
        // On the opening slide the difference is what the class looks for.
        ...(d.giris
          ? []
          : adsiz(d)
            ? soruKutusu(x + w / 2 - 40, a.y + basH + hh + 8, 80, 34)
            : [
                satir(
                  tur === "bitki"
                    ? "Hücre duvarı ve kloroplast var"
                    : "Hücre duvarı ve kloroplast yok",
                  a.y + basH + hh + 6,
                  altH - 4,
                  false,
                ),
              ]),
      ];
    });
  }
  turler.forEach((tur, i) => {
    // Side by side on a slide; one under the other on a phone.
    const bw = a.dar ? a.w : (a.w - (n - 1) * 24) / n;
    const bh = a.dar ? a.h / n - 6 : a.h;
    const bx = a.dar ? a.x : a.x + i * (bw + 24);
    const by = a.dar ? a.y + i * (a.h / n) : a.y;
    const yapilar = hucreYapilari(c, tur);
    const adW = Math.min(190, bw * 0.42);
    const hh = Math.min(bh - basH, (bw - adW - 26) * (tur === "bitki" ? 0.95 : 0.9), 300);
    const hw = Math.min(bw - adW - 26, hh * 1.3);
    // The plant's labels stand on its left, the animal's on its right: the cells face each other.
    const solda = tur === "bitki";
    const toplam = adW + 26 + hw;
    const x0 = bx + (bw - toplam) / 2;
    const hx = solda ? x0 + adW + 26 : x0;
    const hy = by + basH + (bh - basH - hh) / 2;
    const cizilen = hucreCiz(tur, hx, hy, hw, hh);
    s.push(
      yazi(
        n === 2 ? hucreAdi(tur, i, d) : solda ? "Bitki hücresi" : "Hayvan hücresi",
        hx - 20,
        by,
        hw + 40,
        basH - 4,
        {
          buyuk: a.dar ? 22 : 26,
          kucuk: 16,
          kalin: true,
          grup: "hucre",
        },
      ),
      ...cizilen.sekiller,
    );
    const sirali = [...yapilar].sort((p, q) => cizilen.yer[p][1] - cizilen.yer[q][1]);
    // Spread over the height of the cell: the lines run level and do not meet.
    const satir = Math.min(
      a.dar ? 38 : Math.max(38, Math.min(72, (hh * 0.92) / Math.max(1, sirali.length))),
      (bh - basH) / Math.max(1, sirali.length),
    );
    const y0 = hy + (hh - satir * sirali.length) / 2;
    sirali.forEach((y, k) => {
      const ly = y0 + k * satir;
      const lx = solda ? x0 : hx + hw + 26;
      const [ux, uy] = cizilen.yer[y];
      const kenar = solda ? lx + adW + 3 : lx - 3;
      const ozel = YALNIZ_BITKI.includes(y) && c.hucreler === "ikisi";
      s.push(
        cizgi(kenar, ly + satir / 2, ux, uy, RENK.kabuk, 2),
        daire(ux, uy, 3.4, RENK.kabuk),
        yazi(adsiz(d) ? String(k + 1) : YAPI_ADI[y], lx, ly, adW, satir, {
          buyuk: 26,
          kucuk: 15,
          kalin: ozel || adsiz(d),
          hiza: solda ? "sag" : "sol",
          grup: "yapi",
          renk: ozel && !adsiz(d) ? "#3F6B43" : RENK.kabuk,
        }),
      );
    });
  });
  return s;
}

// ---- Light and shadow ----

function golge(c: Tur<"golge">, a: Alan, d: CizimDurumu): Sekil[] {
  const adH = 36;
  const h = a.h - adH;
  const my = a.y + h / 2;
  const fb = Math.min(110, h * 0.5, a.w * 0.2);
  const kx = a.x + fb;
  const cx = a.x + a.w * 0.48;
  const px = a.x + a.w - Math.min(70, a.w * 0.12);
  const r = Math.min(h * 0.17, a.w * 0.08);
  // The edge rays run past the object on to the screen: the shadow's size follows from them.
  const oran = (px - kx) / (cx - kx);
  const gr = Math.min(h * 0.44, r * oran);
  const duvar = Math.min(26, a.w * 0.05);
  const gunes = /güneş/u.test(kucult(c.kaynak));
  const sakli = d.uygulama && kapali(d);
  const ph = h * 0.48;
  // Three names on one line: in a narrow place each gets a third of it.
  const enCokAd = a.w / 3 - 4;
  const etiket = (m: string, x: number, w: number, renk: string = RENK.kabuk) =>
    yazi(
      m,
      Math.max(a.x, x - Math.min(w, enCokAd) / 2),
      a.y + h + 3,
      Math.min(w, enCokAd),
      adH - 4,
      {
        buyuk: 24,
        kucuk: 13,
        kalin: true,
        renk,
        grup: "ad",
      },
    );
  return [
    alan(
      [
        [kx, my],
        [px, my - ph],
        [px, my + ph],
      ],
      "#FBEFCF",
    ),
    ...(sakli
      ? []
      : [
          alan(
            [
              [cx, my - r],
              [px, my - gr],
              [px, my + gr],
              [cx, my + r],
            ],
            "#D9D4CB",
          ),
        ]),
    kutu(px, my - ph, duvar, 2 * ph, RENK.beyaz, RENK.ikincil, 2),
    ...(sakli
      ? soruKutusu(px - 26, my - 24, 52 + duvar, 48)
      : [
          { t: "kutu", x: px, y: my - gr, w: duvar, h: 2 * gr, dolgu: "#4B5563" } as Sekil,
          cizgi(kx, my, px, my - gr, RENK.cini, 2, { kesik: true }),
          cizgi(kx, my, px, my + gr, RENK.cini, 2, { kesik: true }),
        ]),
    ...(gunes
      ? motifKoy("gunes", a.x, my - fb / 2, fb)
      : motifKoy(
          /ampul|lamba/u.test(kucult(c.kaynak)) ? "ampul" : "elfeneri",
          a.x,
          my - fb / 2,
          fb,
        )),
    /ağaç/u.test(kucult(c.cisim))
      ? alan(yay(cx, my, r, 0, 360, 24), "#4C7750", RENK.kabuk)
      : daire(cx, my, r, RENK.cini, RENK.kabuk, 2),
    etiket(ilkBuyuk(c.kaynak), a.x + Math.max(fb / 2, Math.min(62, enCokAd / 2)), 150),
    etiket(ilkBuyuk(c.cisim), cx, 170),
    etiket(ilkBuyuk(c.perde), Math.min(px, a.x + a.w - Math.min(65, enCokAd / 2)), 130),
    ...(sakli || a.dar
      ? []
      : [
          yazi("Gölge", px - 104, my - 17, 90, 34, {
            buyuk: 25,
            kucuk: 16,
            kalin: true,
            renk: RENK.kabuk,
          }),
        ]),
  ];
}

// ---- A simple circuit ----

/** Each bounce reaches less high; the times, and so the widths, go with the root of the height. */
function sicrama(a: Alan): Sekil[] {
  const boylar = [1, 0.66, 0.43, 0.27];
  const enler = boylar.map(Math.sqrt);
  const toplam = enler.reduce((t, x) => t + x, 0);
  const ara = 14;
  const zemin = a.y + a.h - 34;
  const H = Math.min(a.h - 34 - 30, a.w * 0.5);
  const w = a.w - 2 * ara;
  const r = Math.max(9, Math.min(15, H * 0.07));
  let x = a.x + ara;
  const s: Sekil[] = [cizgi(a.x, zemin, a.x + a.w, zemin, RENK.kabuk, 4)];
  boylar.forEach((b, i) => {
    const en = ((enler[i] ?? 0) / toplam) * w;
    const bas = x;
    const nokta = (t: number): Nokta => [bas + en * t, zemin - r - 4 * H * b * t * (1 - t)];
    const [tx, ty] = nokta(0.5);
    const [x1, y1] = nokta(0.74);
    const [x2, y2] = nokta(0.86);
    s.push(
      egri(
        Array.from({ length: 33 }, (_, k) => nokta(k / 32)),
        RENK.cini,
        3.5,
      ),
      cizgi(tx, ty + r + 4, tx, zemin - 4, RENK.ikincil, 1.8, { kesik: true }),
      cizgi(x1, y1, x2, y2, RENK.cini, 3.5, { ok: true }),
      daire(tx, ty, r, RENK.cini, RENK.kabuk),
      yazi(a.dar ? `${i + 1}.` : `${i + 1}. sıçrama`, bas - 6, zemin + 5, en + 12, 28, {
        buyuk: 20,
        kucuk: 13,
        grup: "sicrama",
      }),
    );
    x += en;
  });
  return s;
}

const TOP_ENERJI = {
  yol: ["Çekim potansiyel enerjisi", "Kinetik enerji", "Çarpışma"],
  sonuc: ["Hareket", "Isı", "Ses"],
  korunum: "Toplam enerji korunur; yalnızca türü değişir.",
};

/** Potential, kinetic, the impact, and the three ways the energy goes on from there. */
function enerjiYolu(a: Alan, d: CizimDurumu): Sekil[] {
  const gizli = d.uygulama && kapali(d);
  const altH = 30;
  const kutucuk = (ad: string, x: number, y: number, w: number, h: number, son = false) =>
    gizli && ad !== TOP_ENERJI.yol[0] && ad !== TOP_ENERJI.yol[2]
      ? soruKutusu(x, y, w, h)
      : [
          kutu(x, y, w, h, son ? RENK.hamur : RENK.beyaz, RENK.cizgi),
          yazi(ad, x + 6, y, w - 12, h, {
            buyuk: 25,
            kucuk: 13,
            kalin: true,
            grup: son ? "enerji-son" : "enerji",
          }),
        ];
  const ok = (x1: number, y1: number, x2: number, y2: number) =>
    cizgi(x1, y1, x2, y2, RENK.cini, 3.5, { ok: true });
  const s: Sekil[] = [];
  const H = a.h - altH;
  if (a.w >= 760 && H < 330) {
    // Low and wide: the way runs to the right and opens out at its end.
    const ara = 40;
    const w = (a.w - 3 * ara) / 4;
    const h = Math.min(84, H * 0.4);
    const oy = a.y + H / 2;
    TOP_ENERJI.yol.forEach((ad, i) => {
      const x = a.x + i * (w + ara);
      s.push(...kutucuk(ad, x, oy - h / 2, w, h));
      if (i < 2) s.push(ok(x + w + 5, oy, x + w + ara - 5, oy));
    });
    const sh = Math.min(60, (H - 20) / 3);
    TOP_ENERJI.sonuc.forEach((ad, i) => {
      const x = a.x + 3 * (w + ara);
      const y = oy + (i - 1) * (sh + 10);
      s.push(...kutucuk(ad, x, y - sh / 2, w, sh, true), ok(x - ara + 5, oy, x - 6, y));
    });
  } else {
    const ara = Math.max(18, Math.min(34, H * 0.09));
    const h = Math.min(58, (H - 3 * ara) / 4);
    const w = Math.min(a.w, 330);
    const y0 = a.y + (H - 4 * h - 3 * ara) / 2;
    const mx = a.x + a.w / 2;
    TOP_ENERJI.yol.forEach((ad, i) => {
      const y = y0 + i * (h + ara);
      s.push(...kutucuk(ad, mx - w / 2, y, w, h));
      if (i < 2) s.push(ok(mx, y + h + 2, mx, y + h + ara - 3));
    });
    const y = y0 + 3 * (h + ara);
    const aw = Math.min(a.w, 480);
    const kw = (aw - 24) / 3;
    TOP_ENERJI.sonuc.forEach((ad, i) => {
      const x = mx - aw / 2 + i * (kw + 12);
      s.push(
        ...kutucuk(ad, x, y, kw, h, true),
        ok(mx + (i - 1) * 60, y - ara + 2, x + kw / 2, y - 3),
      );
    });
  }
  if (!gizli)
    s.push(
      yazi(TOP_ENERJI.korunum, a.x, a.y + a.h - altH + 4, a.w, altH - 4, {
        buyuk: 20,
        kucuk: 13,
        renk: RENK.ikincil,
      }),
    );
  return s;
}

function devre(c: Tur<"devre">, a: Alan, d: CizimDurumu): Sekil[] {
  // In a low place the battery's name goes beside it instead of under it.
  const alcak = a.h < 220;
  const pay = alcak ? 60 : 96;
  const w = Math.min(a.w - 24, 560, a.h * 2.1);
  const h = Math.min(a.h - pay, w * 0.56);
  const x = a.x + (a.w - w) / 2;
  const y = a.y + 36 + (a.h - pay - h) / 2;
  const tel = (...n: [number, number, number, number]) => cizgi(...n, RENK.kabuk, 4);
  const acik = c.anahtar === "acik";
  const ax = x + w * 0.26;
  const bosluk = Math.min(64, w * 0.16);
  const lx = x + w * 0.74;
  const lr = Math.min(34, h * 0.24);
  const belli = !(d.uygulama && kapali(d));
  const yanar = belli && !acik;
  const by = y + h;
  const pw = Math.min(110, w * 0.26);
  const ph = 42;
  return [
    // The wire, with a real gap when the switch is open.
    tel(x, y, ax - bosluk / 2, y),
    tel(ax + bosluk / 2, y, lx - lr, y),
    tel(lx + lr, y, x + w, y),
    tel(x + w, y, x + w, by),
    tel(x + w, by, x + w / 2 + pw / 2, by),
    tel(x + w / 2 - pw / 2, by, x, by),
    tel(x, by, x, y),
    ...(acik
      ? [cizgi(ax - bosluk / 2, y, ax + bosluk * 0.36, y - bosluk * 0.62, RENK.cini, 6)]
      : [cizgi(ax - bosluk / 2, y, ax + bosluk / 2, y, RENK.cini, 6)]),
    daire(ax - bosluk / 2, y, 7, RENK.kabuk),
    daire(ax + bosluk / 2, y, 7, RENK.kabuk),
    ...(yanar
      ? Array.from({ length: 8 }, (_, i) => {
          const t = (i * Math.PI) / 4 + 0.39;
          return cizgi(
            lx + Math.cos(t) * lr * 1.25,
            y + Math.sin(t) * lr * 1.25,
            lx + Math.cos(t) * lr * 1.6,
            y + Math.sin(t) * lr * 1.6,
            RENK.bal,
            4,
          );
        })
      : []),
    daire(lx, y, lr, yanar ? "#FFD766" : belli ? "#DDDFE3" : RENK.beyaz, RENK.kabuk, 3),
    ...(belli
      ? [
          cizgi(lx - lr * 0.7, y - lr * 0.7, lx + lr * 0.7, y + lr * 0.7, RENK.kabuk, 2.5),
          cizgi(lx - lr * 0.7, y + lr * 0.7, lx + lr * 0.7, y - lr * 0.7, RENK.kabuk, 2.5),
        ]
      : [
          yazi("?", lx - lr, y - lr, 2 * lr, 2 * lr, {
            buyuk: 34,
            kucuk: 18,
            kalin: true,
            renk: RENK.ciniKoyu,
          }),
        ]),
    kutu(x + w / 2 - pw / 2, by - ph / 2, pw * 0.34, ph, RENK.bal, undefined, 4),
    kutu(x + w / 2 - pw / 2 + pw * 0.32, by - ph / 2, pw * 0.68, ph, "#24344D", undefined, 4),
    yazi("−", x + w / 2 - pw / 2, by - ph / 2, pw * 0.32, ph, {
      buyuk: 30,
      kucuk: 16,
      kalin: true,
    }),
    yazi("+", x + w / 2 + pw * 0.05, by - ph / 2, pw * 0.4, ph, {
      buyuk: 30,
      kucuk: 16,
      kalin: true,
      renk: RENK.beyaz,
    }),
    yazi(`Anahtar ${acik ? "açık" : "kapalı"}`, x + 6, y + 12, w / 2 - 12, 30, {
      buyuk: 24,
      kucuk: 15,
      kalin: true,
      grup: "ad",
    }),
    yazi(
      belli ? (yanar ? "Ampul yanıyor" : "Ampul yanmıyor") : "Ampul",
      x + w / 2 + 6,
      // Below the rays when it shines.
      y + lr * (yanar ? 1.6 : 1) + 4,
      w / 2 - 12,
      30,
      { buyuk: 24, kucuk: 15, kalin: true, grup: "ad" },
    ),
    yazi(
      "Pil",
      x + w / 2 + (alcak ? pw / 2 + 4 : -50),
      by + (alcak ? -34 : ph / 2 + 3),
      alcak ? 50 : 100,
      28,
      {
        buyuk: 24,
        kucuk: 15,
        kalin: true,
        grup: "ad",
      },
    ),
  ];
}

// ---- Forces ----

const YON_ADI: Record<Yon, string> = {
  sag: "sağa",
  sol: "sola",
  yukari: "yukarı",
  asagi: "aşağı",
};

/** "Net kuvvet: sağa 4 N"; null when a force has no size. */
export function netKuvvet(c: Tur<"kuvvet">): string | null {
  if (c.kuvvetler.some((k) => !k.buyukluk)) return null;
  const eksen = (art: Yon, eksi: Yon) =>
    temizle(
      c.kuvvetler.reduce(
        (t, k) => t + (k.yon === art ? 1 : k.yon === eksi ? -1 : 0) * (k.buyukluk ?? 0),
        0,
      ),
    );
  const yaz = (n: number, art: Yon, eksi: Yon) =>
    n === 0
      ? "dengede (0)"
      : `${YON_ADI[n > 0 ? art : eksi]} ${sayiYaz(Math.abs(n))}${c.birim ? ` ${c.birim}` : ""}`;
  const yatay = c.kuvvetler.some((k) => k.yon === "sag" || k.yon === "sol");
  const dusey = c.kuvvetler.some((k) => k.yon === "yukari" || k.yon === "asagi");
  if (yatay && dusey) {
    return `Yatayda net kuvvet: ${yaz(eksen("sag", "sol"), "sag", "sol")}. Düşeyde: ${yaz(eksen("yukari", "asagi"), "yukari", "asagi")}`;
  }
  return `Net kuvvet: ${yatay ? yaz(eksen("sag", "sol"), "sag", "sol") : yaz(eksen("yukari", "asagi"), "yukari", "asagi")}`;
}

/** Closed before the answer, and on the last slide when the exit question asks for it. */
const netSoruluyor = (d: CizimDurumu) => kapali(d) || (d.adSor === true && !d.uygulama);

function kuvvet(c: Tur<"kuvvet">, a: Alan, d: CizimDurumu): Sekil[] {
  const net = netKuvvet(c);
  const altH = net && !netSoruluyor(d) ? 46 : 0;
  const h = a.h - altH;
  const dusey = c.kuvvetler.some((k) => k.yon === "yukari" || k.yon === "asagi");
  const bw = Math.min(150, a.w * 0.22);
  const bh = Math.min(88, h * (dusey ? 0.26 : 0.42));
  const mx = a.x + a.w / 2;
  const my = a.y + h / 2;
  const enCok = Math.max(...c.kuvvetler.map((k) => k.buyukluk ?? 1));
  const s: Sekil[] = [
    ...(dusey
      ? []
      : [cizgi(a.x + 20, my + bh / 2 + 2, a.x + a.w - 20, my + bh / 2 + 2, RENK.cizgi, 3)]),
    kutu(mx - bw / 2, my - bh / 2, bw, bh, RENK.hamur, RENK.karamel, 8),
    yazi(ilkBuyuk(c.cisim), mx - bw / 2 + 6, my - bh / 2, bw - 12, bh, {
      buyuk: 26,
      kucuk: 15,
      kalin: true,
    }),
  ];
  for (const yon of ["sag", "sol", "yukari", "asagi"] as const) {
    const l = c.kuvvetler.filter((k) => k.yon === yon);
    const yatay = yon === "sag" || yon === "sol";
    const isaret = yon === "sag" || yon === "asagi" ? 1 : -1;
    const tam = yatay ? a.w / 2 - bw / 2 - 16 : h / 2 - bh / 2 - 8;
    l.forEach((k, i) => {
      // The arrows' lengths are in the ratio of the forces.
      const boy = Math.max(26, ((k.buyukluk ?? enCok) / enCok) * tam);
      const kay = (i - (l.length - 1) / 2) * (yatay ? 44 : 130);
      const ad = `${k.ad}${k.buyukluk ? `: ${sayiYaz(k.buyukluk)}${c.birim ? ` ${c.birim}` : ""}` : ""}`;
      if (yatay) {
        const bx = mx + (isaret * bw) / 2;
        s.push(
          cizgi(bx, my + kay, bx + isaret * boy, my + kay, RENK.cini, 7, { ok: true }),
          yazi(ad, isaret > 0 ? bx + 6 : bx - tam - 6, my + kay - 42, tam, 32, {
            buyuk: 24,
            kucuk: 14,
            kalin: true,
            hiza: isaret > 0 ? "sol" : "sag",
            grup: "kuvvet",
          }),
        );
      } else {
        const by = my + (isaret * bh) / 2;
        s.push(
          cizgi(mx + kay, by, mx + kay, by + isaret * boy, RENK.cini, 7, { ok: true }),
          yazi(ad, mx + kay + 16, isaret > 0 ? by + 8 : by - 40, a.w / 2 - 30, 32, {
            buyuk: 24,
            kucuk: 14,
            kalin: true,
            hiza: "sol",
            grup: "kuvvet",
          }),
        );
      }
    });
  }
  if (altH && net) {
    s.push(
      kutu(a.x + a.w * 0.12, a.y + h + 6, a.w * 0.76, altH - 8, RENK.hamur),
      yazi(net, a.x + a.w * 0.12 + 8, a.y + h + 6, a.w * 0.76 - 16, altH - 8, {
        buyuk: 26,
        kucuk: 14,
        kalin: true,
      }),
    );
  }
  return s;
}

// ---- Molecules ----

type Atom = [string, number, number];
/** Atoms on a small grid and the bonds between them (which, which, single/double/triple). */
const MODELLER: Record<
  Molekul,
  { ad: string; formul: string; atomlar: Atom[]; baglar: [number, number, number][] }
> = {
  H2: {
    ad: "Hidrojen",
    formul: "H₂",
    atomlar: [
      ["H", -0.6, 0],
      ["H", 0.6, 0],
    ],
    baglar: [[0, 1, 1]],
  },
  O2: {
    ad: "Oksijen",
    formul: "O₂",
    atomlar: [
      ["O", -0.75, 0],
      ["O", 0.75, 0],
    ],
    baglar: [[0, 1, 2]],
  },
  N2: {
    ad: "Azot",
    formul: "N₂",
    atomlar: [
      ["N", -0.75, 0],
      ["N", 0.75, 0],
    ],
    baglar: [[0, 1, 3]],
  },
  H2O: {
    ad: "Su",
    formul: "H₂O",
    // The two bonds open at about 104,5 degrees.
    atomlar: [
      ["O", 0, -0.35],
      ["H", -1.03, 0.45],
      ["H", 1.03, 0.45],
    ],
    baglar: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  },
  CO2: {
    ad: "Karbondioksit",
    formul: "CO₂",
    atomlar: [
      ["C", 0, 0],
      ["O", -1.5, 0],
      ["O", 1.5, 0],
    ],
    baglar: [
      [0, 1, 2],
      [0, 2, 2],
    ],
  },
  CH4: {
    ad: "Metan",
    formul: "CH₄",
    atomlar: [
      ["C", 0, 0],
      ["H", 0, -1.15],
      ["H", 0, 1.15],
      ["H", -1.15, 0],
      ["H", 1.15, 0],
    ],
    baglar: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
    ],
  },
  NH3: {
    ad: "Amonyak",
    formul: "NH₃",
    atomlar: [
      ["N", 0, -0.4],
      ["H", -1.1, 0.35],
      ["H", 0, 0.85],
      ["H", 1.1, 0.35],
    ],
    baglar: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
    ],
  },
  HCl: {
    ad: "Hidrojen klorür",
    formul: "HCl",
    atomlar: [
      ["H", -0.8, 0],
      ["Cl", 0.6, 0],
    ],
    baglar: [[0, 1, 1]],
  },
};
export const MOLEKUL_ADI = Object.fromEntries(
  Object.entries(MODELLER).map(([k, m]) => [k, m.ad]),
) as Record<Molekul, string>;
const ATOM: Record<string, { r: number; dolgu: string; renk: string }> = {
  H: { r: 0.36, dolgu: "#FFFFFF", renk: RENK.kabuk },
  O: { r: 0.52, dolgu: "#C0453A", renk: "#FFFFFF" },
  C: { r: 0.54, dolgu: "#3A3F47", renk: "#FFFFFF" },
  N: { r: 0.52, dolgu: "#4F7FB0", renk: "#FFFFFF" },
  Cl: { r: 0.6, dolgu: "#5E9150", renk: "#FFFFFF" },
};

function molekul(c: Tur<"molekul">, a: Alan, d: CizimDurumu): Sekil[] {
  const n = c.molekuller.length;
  const notH = 24;
  const adH = 40;
  const w = a.dar ? a.w : a.w / n;
  const h = (a.dar ? (a.h - notH) / n : a.h - notH) - adH;
  const o = Math.min(w / 4.4, h / 3.5, 78);
  return [
    ...c.molekuller.flatMap((ad, i) => {
      const m = MODELLER[ad];
      const mx = a.x + (a.dar ? a.w / 2 : i * w + w / 2);
      const ust = a.y + (a.dar ? i * (h + adH) : 0);
      const my = ust + h / 2;
      const nokta = (k: number): Nokta => {
        const [, x, y] = m.atomlar[k] ?? ["", 0, 0];
        return [mx + x * o, my + y * o];
      };
      return [
        ...m.baglar.flatMap(([p, q, kat]) => {
          const [x1, y1] = nokta(p);
          const [x2, y2] = nokta(q);
          const boy = Math.hypot(x2 - x1, y2 - y1) || 1;
          const nx = -(y2 - y1) / boy;
          const ny = (x2 - x1) / boy;
          return Array.from({ length: kat }, (_, k) => {
            const kay = (k - (kat - 1) / 2) * o * 0.2;
            return cizgi(
              x1 + nx * kay,
              y1 + ny * kay,
              x2 + nx * kay,
              y2 + ny * kay,
              RENK.ikincil,
              o * 0.09,
            );
          });
        }),
        ...m.atomlar.flatMap(([el], k) => {
          const [x, y] = nokta(k);
          const b = ATOM[el] ?? { r: 0.4, dolgu: RENK.beyaz, renk: RENK.kabuk };
          const r = b.r * o;
          return [
            daire(x, y, r, b.dolgu, RENK.kabuk, 2),
            yazi(el, x - r, y - r, 2 * r, 2 * r, {
              buyuk: r,
              kucuk: 12,
              kalin: true,
              renk: b.renk,
            }),
          ];
        }),
        ...(adsiz(d)
          ? soruKutusu(mx - 60, ust + h + 2, 120, adH - 8)
          : [
              yazi(`${m.ad} (${m.formul})`, mx - w / 2 + 4, ust + h, w - 8, adH - 6, {
                buyuk: 26,
                kucuk: 15,
                kalin: true,
                grup: "ad",
              }),
            ]),
      ];
    }),
    yazi("Şematik model; atom boyutları ölçekli değildir.", a.x, a.y + a.h - notH, a.w, notH, {
      buyuk: 18,
      kucuk: 13,
      renk: RENK.ikincil,
    }),
  ];
}

// ---- Concept map, dialogue, table, cards, shapes ----

function kavramHaritasi(c: Tur<"kavram_haritasi">, a: Alan, d: CizimDurumu): Sekil[] {
  const n = c.dallar.length;
  const s: Sekil[] = [];
  const dal = (b: (typeof c.dallar)[number], x: number, y: number, w: number, h: number) => {
    const ac = b.aciklama && !kapali(d) ? b.aciklama : "";
    // Five narrow boxes: a long word gets the room of the margin instead of being cut.
    const pay = n > 4 ? 3 : 8;
    s.push(
      kutu(x, y, w, h, RENK.beyaz, RENK.cizgi),
      yazi(b.ad, x + pay, y + 4, w - 2 * pay, ac ? h * 0.44 : h - 8, {
        buyuk: 27,
        kucuk: 15,
        kalin: true,
        renk: RENK.ciniKoyu,
        grup: "dal",
      }),
      ...(ac
        ? [
            yazi(ac, x + pay, y + h * 0.46, w - 2 * pay, h * 0.5, {
              buyuk: 23,
              kucuk: 14,
              grup: "dal-not",
            }),
          ]
        : []),
    );
  };
  if (a.dar) {
    const mh = 56;
    const h = Math.min(92, (a.h - mh) / n - 10);
    s.push(cizgi(a.x + 18, a.y + mh, a.x + 18, a.y + mh + n * (h + 10) - h / 2, RENK.ikincil, 2.5));
    c.dallar.forEach((b, i) => {
      const y = a.y + mh + 10 + i * (h + 10);
      s.push(cizgi(a.x + 18, y + h / 2, a.x + 40, y + h / 2, RENK.ikincil, 2.5));
      dal(b, a.x + 40, y, a.w - 40, h);
    });
    s.push(
      kutu(a.x, a.y, a.w, mh - 4, RENK.kabuk),
      yazi(c.merkez, a.x + 8, a.y, a.w - 16, mh - 4, {
        buyuk: 25,
        kucuk: 14,
        kalin: true,
        renk: RENK.krem,
      }),
    );
    return s;
  }
  const mw = Math.min(360, a.w * 0.6);
  const mh = Math.min(70, a.h * 0.26);
  const ara = 16;
  const w = Math.min(240, (a.w - ara * (n - 1)) / n);
  const h = Math.min(136, a.h - mh - 48);
  const y0 = a.y + (a.h - mh - 48 - h) / 2;
  const x0 = a.x + (a.w - n * w - (n - 1) * ara) / 2;
  const mx = a.x + a.w / 2;
  c.dallar.forEach((b, i) => {
    const x = x0 + i * (w + ara);
    s.push(cizgi(mx, y0 + mh, x + w / 2, y0 + mh + 48, RENK.ikincil, 2.5));
    dal(b, x, y0 + mh + 48, w, h);
  });
  s.push(
    kutu(mx - mw / 2, y0, mw, mh, RENK.kabuk),
    yazi(c.merkez, mx - mw / 2 + 10, y0, mw - 20, mh, {
      buyuk: 32,
      kucuk: 16,
      kalin: true,
      renk: RENK.krem,
    }),
  );
  return s;
}

function diyalog(c: Tur<"diyalog">, a: Alan, d: CizimDurumu): Sekil[] {
  const l = c.satirlar.slice(0, d.gorunen);
  const kisiler = [...new Set(c.satirlar.map((x) => x.kisi))];
  const h = Math.min(104, a.h / c.satirlar.length - 10);
  const w = a.w * 0.76;
  return l.flatMap((r, i) => {
    const sag = kisiler.indexOf(r.kisi) % 2 === 1;
    const x = sag ? a.x + a.w - w : a.x;
    const y = a.y + (a.h - c.satirlar.length * (h + 10)) / 2 + i * (h + 10);
    const uc = sag ? x + w - 34 : x + 34;
    return [
      alan(
        [
          [uc - 10, y + h - 10],
          [uc + 14, y + h - 10],
          [sag ? uc + 18 : uc - 14, y + h + 7],
        ],
        sag ? RENK.hamur : RENK.mavi,
      ),
      kutu(x, y, w, h - 6, sag ? RENK.hamur : RENK.mavi, undefined, 16),
      yazi(r.kisi, x + 18, y + 4, w - 36, 24, {
        buyuk: 20,
        kucuk: 14,
        kalin: true,
        hiza: sag ? "sag" : "sol",
        renk: RENK.ikincil,
      }),
      yazi(r.soz, x + 18, y + 26, w - 36, h - 38, {
        buyuk: 30,
        kucuk: 14,
        hiza: sag ? "sag" : "sol",
        grup: "soz",
      }),
    ];
  });
}

function tablo(c: Tur<"tablo">, a: Alan): Sekil[] {
  const n = c.basliklar.length;
  const h = Math.min(58, a.h / (c.satirlar.length + 1));
  const w = a.w / n;
  const y0 = a.y + (a.h - h * (c.satirlar.length + 1)) / 2;
  return [c.basliklar, ...c.satirlar].flatMap((r, i) =>
    Array.from({ length: n }, (_, k): Sekil[] => [
      {
        t: "kutu",
        x: a.x + k * w,
        y: y0 + i * h,
        w,
        h,
        dolgu: i === 0 ? RENK.hamur : RENK.beyaz,
        cizgi: RENK.ikincil,
        kalinlik: 1.5,
      },
      yazi(r[k] || " ", a.x + k * w + 6, y0 + i * h, w - 12, h, {
        buyuk: 26,
        kucuk: 14,
        kalin: i === 0,
        grup: "hucre",
      }),
    ]).flat(),
  );
}

function kartlar(c: Tur<"kartlar">, a: Alan): Sekil[] {
  const n = c.kartlar.length;
  const alta = a.dar && n > 2;
  const ara = 16;
  const w = alta ? a.w : Math.min(270, (a.w - ara * (n - 1)) / n);
  const resimli = c.kartlar.some((k) => k.nesne);
  const altli = c.kartlar.some((k) => k.alt);
  const h = alta ? (a.h - ara * (n - 1)) / n : Math.min(a.h, resimli ? 260 : altli ? 210 : 150);
  const x0 = a.x + (alta ? 0 : (a.w - n * w - (n - 1) * ara) / 2);
  const y0 = a.y + (alta ? 0 : (a.h - h) / 2);
  return c.kartlar.flatMap((k, i) => {
    const x = alta ? x0 : x0 + i * (w + ara);
    const y = alta ? y0 + i * (h + ara) : y0;
    const m = k.nesne ? nesneMotifi(k.nesne) : null;
    const rb = m ? Math.min(w * 0.6, h * 0.5) : 0;
    const kalan = h - rb - 16;
    const ustH = k.alt ? kalan * 0.5 : kalan;
    return [
      kutu(x, y, w, h, RENK.beyaz, RENK.cizgi, 16),
      kutu(x, y, w, 8, KALEM_RENKLERI[i % 5] ?? RENK.bal, undefined, 4),
      ...(m ? motifKoy(m, x + (w - rb) / 2, y + 14, rb) : []),
      yazi(k.ust, x + 10, y + rb + 12, w - 20, ustH, {
        buyuk: 40,
        kucuk: 16,
        kalin: true,
        grup: "kart-ust",
      }),
      ...(k.alt
        ? [
            yazi(k.alt, x + 10, y + rb + 12 + ustH, w - 20, kalan - ustH - 4, {
              buyuk: 25,
              kucuk: 14,
              dikey: "ust",
              grup: "kart-alt",
            }),
          ]
        : []),
    ];
  });
}

type SekilOgesi = Tur<"geometri">["sekiller"][number];
const SEKIL_ADI: Record<SekilOgesi["sekil"], string> = {
  ucgen: "üçgen",
  ucgen_yukseklik: "yüksekliği verilen üçgen",
  aci: "açı",
  kare: "kare",
  dikdortgen: "dikdörtgen",
  daire: "daire",
};
/** Corner points in the shape's own unit, and its sides; null when the sides cannot close. */
function koseler(s: SekilOgesi): { n: Nokta[]; olcu: string[]; r?: number } | null {
  const [p, q, r] = s.olculer;
  const yaz = s.olculer.map((x) => sayiYaz(x));
  switch (s.sekil) {
    case "kare": {
      const k = p ?? 1;
      return {
        n: [
          [0, 0],
          [k, 0],
          [k, k],
          [0, k],
        ],
        olcu: yaz.slice(0, 1),
      };
    }
    case "dikdortgen": {
      const w = Math.max(p ?? 1.7, q ?? 1);
      const h = Math.min(p ?? 1.7, q ?? 1);
      return {
        n: [
          [0, 0],
          [w, 0],
          [w, h],
          [0, h],
        ],
        olcu: p && q ? [sayiYaz(w), sayiYaz(h)] : [],
      };
    }
    case "daire":
      return { n: [], olcu: yaz.slice(0, 1), r: p ?? 0.6 };
    case "ucgen_yukseklik": {
      const [w, h] = [p ?? 1.4, q ?? 1];
      return {
        n: [
          [0, h],
          [w, h],
          [w * 0.36, 0],
        ],
        olcu: p && q ? [sayiYaz(p), sayiYaz(q)] : [],
      };
    }
    case "aci": {
      const t = ((p ?? 60) * Math.PI) / 180;
      const [x, y] = [Math.cos(t), Math.sin(t)];
      const sol = Math.min(0, x);
      const boy = Math.max(0.16, y);
      // First ray, corner, second ray; the corner is where the arc is drawn.
      return {
        n: [
          [1 - sol, boy],
          [-sol, boy],
          [x - sol, boy - y],
        ],
        olcu: p ? [`${sayiYaz(p)}°`] : [],
      };
    }
    case "ucgen": {
      const [a, b, c] = p && q && r ? [p, q, r].sort((x, y) => y - x) : [1, 1, 1];
      if (!a || !b || !c || b + c <= a) return null;
      const x = (a * a + c * c - b * b) / (2 * a);
      const y = Math.sqrt(Math.max(0, c * c - x * x));
      return {
        n: [
          [0, y],
          [a, y],
          [x, 0],
        ],
        olcu: p && q && r ? [sayiYaz(a), sayiYaz(b), sayiYaz(c)] : [],
      };
    }
  }
}

function geometri(c: Tur<"geometri">, a: Alan): Sekil[] {
  const l = c.sekiller.flatMap((s) => {
    const k = koseler(s);
    return k ? [{ s, k }] : [];
  });
  const adH = 36;
  const w = a.w / Math.max(1, l.length);
  const boyut = l.map(({ k }) => ({
    w: k.r ? 2 * k.r : Math.max(...k.n.map(([x]) => x)),
    h: k.r ? 2 * k.r : Math.max(...k.n.map(([, y]) => y)),
  }));
  // One scale for all of them when they are measured.
  const olcekli = l.every(({ k }) => k.olcu.length > 0);
  const olcekler = boyut.map((b) => Math.min((w - 160) / b.w, (a.h - adH - 60) / b.h));
  const ortakOlcek = Math.min(...olcekler);
  const birim = c.birim ? ` ${c.birim}` : "";
  return l.flatMap(({ s, k }, i) => {
    const b = boyut[i] ?? { w: 1, h: 1 };
    const o = olcekli ? ortakOlcek : (olcekler[i] ?? ortakOlcek);
    const x0 = a.x + i * w + (w - b.w * o) / 2;
    const y0 = a.y + (a.h - adH - b.h * o) / 2;
    const p = k.n.map(([x, y]): Nokta => [x0 + x * o, y0 + y * o]);
    const etiket = (m: string, x: number, y: number) =>
      yazi(`${m}${birim}`, x - 46, y - 15, 92, 30, { buyuk: 24, kucuk: 14, kalin: true });
    const mx = x0 + (b.w * o) / 2;
    const my = y0 + (b.h * o) / 2;
    const kenar = (m: string | undefined, u: number, v: number): Sekil[] => {
      const n1 = p[u];
      const n2 = p[v];
      if (!m || !n1 || !n2) return [];
      const ox = (n1[0] + n2[0]) / 2;
      const oy = (n1[1] + n2[1]) / 2;
      const boy = Math.hypot(ox - mx, oy - my) || 1;
      return [etiket(m, ox + ((ox - mx) / boy) * 40, oy + ((oy - my) / boy) * 20)];
    };
    const altYazi = yazi(
      ilkBuyuk(s.sekil === "ucgen_yukseklik" ? "üçgen" : SEKIL_ADI[s.sekil]),
      a.x + i * w,
      a.y + a.h - adH,
      w,
      adH,
      {
        buyuk: 25,
        kucuk: 15,
        kalin: true,
        grup: "ad",
      },
    );
    const [p0 = [0, 0], p1 = [0, 0], p2 = [0, 0]] = p;
    if (s.sekil === "aci") {
      const der = s.olculer[0] ?? 60;
      const yari = Math.min(70, o * 0.34);
      const orta = (-der / 2) * (Math.PI / 180);
      return [
        cizgi(p1[0], p1[1], p0[0], p0[1], RENK.kabuk, 4),
        cizgi(p1[0], p1[1], p2[0], p2[1], RENK.kabuk, 4),
        der === 90
          ? egri(
              [
                [p1[0] + yari * 0.6, p1[1]],
                [p1[0] + yari * 0.6, p1[1] - yari * 0.6],
                [p1[0], p1[1] - yari * 0.6],
              ],
              RENK.cini,
              3,
            )
          : egri(yay(p1[0], p1[1], yari, -der, 0, 24), RENK.cini, 3),
        daire(p1[0], p1[1], 5, RENK.kabuk),
        yazi(
          k.olcu[0] ?? "",
          p1[0] + Math.cos(orta) * (yari + 40) - 46,
          p1[1] + Math.sin(orta) * (yari + 34) - 17,
          92,
          34,
          { buyuk: 28, kucuk: 15, kalin: true, renk: RENK.ciniKoyu },
        ),
        altYazi,
      ];
    }
    if (s.sekil === "ucgen_yukseklik") {
      const ayak = 12;
      return [
        alan(p, RENK.hamur, RENK.kabuk, 3),
        cizgi(p2[0], p2[1], p2[0], p0[1], RENK.cini, 3, { kesik: true }),
        egri(
          [
            [p2[0] + ayak, p0[1]],
            [p2[0] + ayak, p0[1] - ayak],
            [p2[0], p0[1] - ayak],
          ],
          RENK.cini,
          2,
        ),
        ...(k.olcu.length > 0
          ? [
              etiket(k.olcu[0] ?? "", (p0[0] + p1[0]) / 2, p0[1] + 18),
              etiket(k.olcu[1] ?? "", p2[0] + 48, (p2[1] + p0[1]) / 2 + 14),
            ]
          : []),
        altYazi,
      ];
    }
    return [
      ...(k.r
        ? [
            daire(mx, my, k.r * o, RENK.hamur, RENK.kabuk, 3),
            cizgi(mx, my, mx + k.r * o, my, RENK.cini, 3),
            daire(mx, my, 4, RENK.kabuk),
            ...(k.olcu[0] ? [etiket(k.olcu[0], mx + (k.r * o) / 2, my - 18)] : []),
          ]
        : [alan(p, RENK.hamur, RENK.kabuk, 3)]),
      ...(s.sekil === "ucgen"
        ? [...kenar(k.olcu[0], 0, 1), ...kenar(k.olcu[1], 1, 2), ...kenar(k.olcu[2], 2, 0)]
        : s.sekil === "daire"
          ? []
          : [...kenar(k.olcu[0], 2, 3), ...kenar(k.olcu[1], 1, 2)]),
      altYazi,
    ];
  });
}

// ---- The registry ----

const ikiye = (m: string, ayrac: string): [string, string] => {
  const i = m.indexOf(ayrac);
  return i === -1 ? [m.trim(), ""] : [m.slice(0, i).trim(), m.slice(i + ayrac.length).trim()];
};
const borulu = (m: string) => m.split("|").map((x) => x.trim());
const sayisi = (m: string) => Number(m.trim().replace(",", ".") || NaN);

export const SAHNE = {
  kesir_dogrusu: {
    ciz: kesirDogrusu,
    aciklama: (c, d) => {
      const l = c.kesirler.map((k) => `${k.pay}/${k.payda}`).join("; ");
      return kapali(d)
        ? `0 ile 1 arasında sayı doğrusu; adı yazılmamış noktalar. Yerleştirilecek kesirler: ${l}.`
        : `0 ile 1 arasındaki sayı doğrusunda ${l}. Soldan sağa: ${kesirSirasi(c)}.`;
    },
    ipucu: () => "0 ile 1 arasını paydadaki sayı kadar eş parçaya böl; pay kadar parça say.",
    cevap: (c) => `soldan sağa: ${kesirSirasi(c)}`,
    sonucAdi: () => "Kesirleri yerleştir",
    etiket: "Çizimdeki kesirler (her satır: 3/4)",
    metin: (c) => c.kesirler.map((k) => `${k.pay}/${k.payda}`).join("\n"),
    oku: (l) => ({
      kesirler: l.map((s) => {
        const [pay, payda] = s.split("/").map(sayisi);
        return { pay, payda };
      }),
    }),
    enAz: () => 206,
    dar: () => 320,
  },
  nesneler: {
    ciz: nesneler,
    aciklama: (c, d) => {
      const boylu = boyluNesneler(c, d);
      if (boylu.length > 0) {
        const ad = NESNE_ADI[boylu[0]?.nesne ?? "kalem"];
        const sayili = c.gruplar.some((g) => g.boylar?.length && !g.farkliBoy);
        return sayili
          ? `${boylu.length} ${ad}, uzunlukları sırayla: ${boylu.map((x) => x.ad).join("; ")}.`
          : `Farklı uzunluklarda ${boylu.length} ${ad}: ${boylu.map((x) => x.ad).join(", ")}.`;
      }
      return kapali(d)
        ? `Sayılacak nesneler: ${c.gruplar.map((g) => grupIpucu(g) || NESNE_ADI[g.nesne]).join("; ")}.`
        : `${c.gruplar.map((g) => `${g.yer ? (g.yer === "sol" ? "Solda " : "Sağda ") : ""}${grupAdi(g)}`).join("; ")}.`;
    },
    ipucu: (c) =>
      c.gruplar.some((g) => g.boylar?.length || g.farkliBoy)
        ? "Hepsi aynı çizgiden başlıyor: uçlarının nereye vardığına bak."
        : "Her grubu ayrı ayrı say.",
    cevap: (c, siralat) => {
      const l = boyluNesneler(c, { siralat: true, sonuc: true });
      if (l.length === 0) return c.gruplar.map(grupAdi).join("; ");
      return siralat || !c.sirali ? `kısadan uzuna: ${l.map((x) => x.ad).join("; ")}` : null;
    },
    sonucAdi: (c) =>
      c.gruplar.some((g) => g.boylar?.length || g.farkliBoy) ? null : "Sayıları göster",
    etiket: "Çizimdeki nesneler (her satır: 5 kalem: 6; 8; 10; 12; 15 cm)",
    metin: (c) => c.gruplar.map((g) => grupMetni(g, c.birim)).join("\n"),
    oku: (l, eski) => {
      const gruplar = l.map((s, i) => grupOku(s, eski.gruplar[i]));
      const birim = gruplar.find((g) => g?.birim)?.birim ?? eski.birim;
      return { birim, gruplar: gruplar.map((g) => (g ? { ...g, birim: undefined } : {})) };
    },
    enAz: (c) => (c.gruplar.some((g) => g.boylar?.length || g.farkliBoy) ? 200 : 190),
    dar: (c) => (c.gruplar.length > 2 ? 460 : 320),
  },
  konum: {
    ciz: konum,
    aciklama: (c, d) =>
      kapali(d)
        ? `${c.sahneler.length} resim: ${c.sahneler.map((k) => `${NESNE_ADI[k.nesne]} ve ${NESNE_ADI[k.referans]}`).join("; ")}. Yerleri soruluyor.`
        : `${c.sahneler.map((k) => k.etiket).join("; ")}.`,
    ipucu: () => "Önce sabit duran nesneyi bul, sonra ötekinin ona göre nerede olduğunu söyle.",
    cevap: (c) => c.sahneler.map((k, i) => `${i + 1}) ${k.etiket}`).join(" "),
    sonucAdi: () => "Yerlerini yaz",
    etiket: "Çizimdeki konumlar (her satır: top | üstünde | kutu | yazı)",
    metin: (c) =>
      c.sahneler
        .map(
          (k) =>
            `${NESNE_ADI[k.nesne]} | ${ILISKI_ADI[k.iliski]} | ${NESNE_ADI[k.referans]} | ${k.etiket}`,
        )
        .join("\n"),
    oku: (l) => ({
      sahneler: l.map((s) => {
        const [n = "", i = "", r = "", e] = borulu(s);
        const iliski = ILISKILER.find((x) => ILISKI_ADI[x] === kucult(i));
        return {
          nesne: anahtari(NESNE_ADI, n),
          iliski,
          referans: anahtari(NESNE_ADI, r),
          etiket: e || iliski,
        };
      }),
    }),
    enAz: () => 200,
    dar: (c) => (c.sahneler.length > 2 ? 420 : 260),
  },
  cumle: {
    ciz: cumle,
    aciklama: (c, d) => {
      const tam = c.parcalar.map((p) => p.metin).join(" ");
      const l = c.parcalar.filter((p) => p.oge);
      return kapali(d)
        ? `“${tam}” cümlesi parçalara ayrılmış; öge adları soruluyor.`
        : `“${tam}” ${l.map((p) => `${p.oge}: ${p.metin}`).join("; ")}.`;
    },
    ipucu: () => "Önce yüklemi bul; sonra yükleme “kim, ne, neyi” diye sor.",
    cevap: (c) =>
      c.parcalar
        .filter((p) => p.oge)
        .map((p) => `${p.metin}: ${p.oge}`)
        .join("; ") || null,
    sonucAdi: (c) => (c.parcalar.some((p) => p.oge) ? "Ögeleri göster" : null),
    etiket: "Çizimdeki cümle (her satır: sözcük: öge)",
    metin: (c) => c.parcalar.map((p) => (p.oge ? `${p.metin}: ${p.oge}` : p.metin)).join("\n"),
    oku: (l) => ({
      parcalar: l.map((s) => {
        const [metin, oge] = ikiye(s, ":");
        return { metin, oge: oge || null };
      }),
    }),
    enAz: () => 158,
    dar: () => 300,
  },
  gok: {
    ciz: gok,
    aciklama: (c, d) =>
      c.durum === "gece_gunduz"
        ? adsiz(d)
          ? "Işık, bir gök cisminin bir yarısını aydınlatıyor; adları soruluyor."
          : "Güneş Dünya'nın bir yarısını aydınlatıyor: orada gündüz, öteki yarıda gece. Dünya kendi ekseninde dönüyor."
        : c.durum === "ay_evreleri"
          ? adsiz(d)
            ? "Ay'ın sekiz evresi sırayla; adları soruluyor."
            : `Ay'ın evreleri sırayla: ${EVRELER.join(", ")}.`
          : adsiz(d) && c.durum !== "donme_dolanma"
            ? "Üç gök cismi; adları soruluyor."
            : c.durum === "iki_dolanma"
              ? "Yan yana iki şema: solda Dünya Güneş'in, sağda Ay Dünya'nın çevresinde dolanıyor."
              : c.durum === "donme_dolanma"
                ? `Yan yana iki şema: Dünya kendi ekseninde dönüyor; Dünya Güneş'in çevresinde dolanıyor. ${kapali(d) ? "Süreleri soruluyor." : "Dönme 1 gün, dolanma 1 yıl sürer."}`
                : c.durum === "yorunge"
                  ? "Ortada Güneş; Dünya Güneş'in, Ay Dünya'nın çevresinde dolanıyor."
                  : c.durum === "gunes_tutulmasi"
                    ? "Sırayla Güneş, Ay, Dünya: Ay'ın gölgesi Dünya'ya düşüyor."
                    : "Sırayla Güneş, Dünya, Ay: Dünya'nın gölgesi Ay'a düşüyor.",
    ipucu: (c) =>
      c.durum === "gece_gunduz"
        ? "Işık hangi yarıya ulaşıyor, hangisine ulaşmıyor?"
        : c.durum === "donme_dolanma"
          ? "Hangi hareket gece ile gündüzü oluşturur?"
          : c.durum === "ay_evreleri"
            ? "Aydınlık bölüm büyüyor mu, küçülüyor mu? Önce Dolunay'ı bul."
            : "Işık veren cisim hangisi? Ondan başla, sonra kim kimin çevresinde dolanıyor bak.",
    cevap: (c) =>
      c.durum === "gece_gunduz"
        ? "Güneş'e bakan yarı gündüz, öteki yarı gece"
        : c.durum === "ay_evreleri"
          ? EVRELER.join(", ")
          : c.durum === "iki_dolanma"
            ? "Dünya Güneş'in, Ay Dünya'nın çevresinde dolanır"
            : c.durum === "donme_dolanma"
              ? "Dönme: 1 gün, gece ve gündüz. Dolanma: 1 yıl"
              : c.durum === "yorunge"
                ? "Güneş ortada, Dünya onun yörüngesinde, Ay Dünya'nın yörüngesinde"
                : c.durum === "gunes_tutulmasi"
                  ? "Güneş, Ay, Dünya"
                  : "Güneş, Dünya, Ay",
    sonucAdi: () => "Adları göster",
    etiket:
      "Çizimdeki durum (yörünge, güneş tutulması, ay tutulması, ay evreleri ya da gece ve gündüz)",
    metin: (c) => GOK_ADI[c.durum],
    oku: (l) => ({
      durum: anahtari(GOK_ADI, l[0] ?? ""),
    }),
    enAz: (c) => (c.durum === "iki_dolanma" || c.durum === "donme_dolanma" ? 262 : 214),
    dar: () => 320,
  },
  hucre: {
    ciz: hucre,
    aciklama: (c, d) => {
      const turler: ("bitki" | "hayvan")[] =
        c.hucreler === "ikisi" ? ["bitki", "hayvan"] : [c.hucreler];
      return turler
        .map((t, i) => {
          if (adsiz(d) && turler.length === 2)
            return `${"AB"[i] ?? ""} hücresi: adı ve yapıları soruluyor.`;
          const ad = t === "bitki" ? "Bitki hücresi" : "Hayvan hücresi";
          const l = hucreYapilari(c, t);
          return adsiz(d)
            ? `${ad}: ${l.length} yapı numaralanmış.`
            : `${ad}: ${l.map((y) => kucult(YAPI_ADI[y])).join(", ")}.`;
        })
        .join(" ");
    },
    ipucu: (c) =>
      c.hucreler === "ikisi"
        ? "En dıştaki katmandan başla; iki hücrede ortak olanları ve yalnız birinde olanları ayır."
        : "En dıştaki katmandan içe doğru ilerle.",
    cevap: (c) => {
      const turler: ("bitki" | "hayvan")[] =
        c.hucreler === "ikisi" ? ["bitki", "hayvan"] : [c.hucreler];
      return turler
        .map((t) => {
          const { yer } = hucreCiz(t, 0, 0, 100, 100);
          const l = [...hucreYapilari(c, t)].sort((p, q) => yer[p][1] - yer[q][1]);
          return `${t === "bitki" ? "Bitki" : "Hayvan"}: ${l.map((y, i) => `${i + 1} ${kucult(YAPI_ADI[y])}`).join(", ")}`;
        })
        .join(". ");
    },
    sonucAdi: () => "Yapıların adlarını göster",
    etiket: "Çizimdeki hücreler (ilk satır: bitki, hayvan ya da ikisi; sonra yapılar)",
    metin: (c) => [c.hucreler, ...(c.yapilar ?? []).map((y) => YAPI_ADI[y])].join("\n"),
    oku: (l) => ({
      hucreler: kucult(l[0] ?? ""),
      yapilar: l.length > 1 ? l.slice(1).map((y) => anahtari(YAPI_ADI, y)) : null,
    }),
    enAz: () => 236,
    dar: (c) => (c.hucreler === "ikisi" ? 540 : 300),
  },
  golge: {
    ciz: golge,
    aciklama: (c, d) =>
      d.uygulama && kapali(d)
        ? `Sırayla ${c.kaynak}, ${c.cisim} ve ${c.perde}. Gölgenin yeri soruluyor.`
        : `Sırayla ${c.kaynak}, ${c.cisim} ve ${c.perde}. Cismin geçirmediği ışık yüzünden gölge ${kucult(c.perde)} üzerinde oluşuyor.`,
    ipucu: () => "Işık doğrular boyunca yayılır. Cismin kenarlarından geçen ışınları izle.",
    cevap: (c) => `gölge, ışık kaynağının ters tarafında, ${kucult(c.perde)} üzerinde oluşur`,
    sonucAdi: () => null,
    etiket: "Çizimdeki sıra (ışık kaynağı | cisim | perde)",
    metin: (c) => `${c.kaynak} | ${c.cisim} | ${c.perde}`,
    oku: (l) => {
      const [kaynak, cisim, perde] = borulu(l[0] ?? "");
      return { kaynak, cisim, perde };
    },
    enAz: () => 200,
    dar: () => 280,
  },
  top_hareketi: {
    ciz: (c, a, d) => (c.sahne === "sicrama" ? sicrama(a) : enerjiYolu(a, d)),
    aciklama: (c, d) =>
      c.sahne === "sicrama"
        ? "Zeminde art arda dört kez sıçrayan top; her sıçrayışta bir öncekinden daha az yükseliyor."
        : d.uygulama && kapali(d)
          ? "Düşen topun enerji yolu: çekim potansiyel enerjisi, soru işareti, çarpışma ve üç soru işareti."
          : `Düşen topta çekim potansiyel enerjisi kinetik enerjiye dönüşür; çarpışmada enerji harekete, ısıya ve sese aktarılır. ${TOP_ENERJI.korunum}`,
    ipucu: (c) =>
      c.sahne === "sicrama"
        ? "Kesikli çizgilerin boylarını karşılaştır: ne değişiyor?"
        : "Düşerken ne değişiyor? Çarpışınca ne duyulur, ne ısınır, ne hareket eder?",
    cevap: (c) =>
      c.sahne === "sicrama"
        ? null
        : "çekim potansiyel enerjisi → kinetik enerji → çarpışma → hareket, ısı ve ses; toplam enerji korunur",
    sonucAdi: () => null,
    etiket: "Çizimdeki sahne (sıçrama ya da enerji)",
    metin: (c) => (c.sahne === "sicrama" ? "sıçrama" : "enerji"),
    oku: (l) => ({ sahne: anahtari({ sicrama: "sıçrama", enerji: "enerji" }, l[0] ?? "") }),
    enAz: (c) => (c.sahne === "sicrama" ? 210 : 250),
    dar: (c) => (c.sahne === "sicrama" ? 230 : 360),
  },
  devre: {
    ciz: devre,
    aciklama: (c, d) => {
      const bas = `Pil, anahtar ve ampul aynı devrede; anahtar ${c.anahtar === "acik" ? "açık, tel kesik" : "kapalı, devre tam"}.`;
      return d.uygulama && kapali(d)
        ? `${bas} Ampulün durumu soruluyor.`
        : `${bas} Ampul ${c.anahtar === "acik" ? "yanmıyor" : "yanıyor"}.`;
    },
    ipucu: () => "Pilden çık, teli parmağınla izle: kesinti olmadan pile dönebiliyor musun?",
    cevap: (c) =>
      c.anahtar === "acik"
        ? "ampul yanmaz; açık anahtar devreyi keser"
        : "ampul yanar; devre tamamlanmıştır",
    sonucAdi: () => null,
    etiket: "Çizimdeki anahtar (açık ya da kapalı)",
    metin: (c) => (c.anahtar === "acik" ? "açık" : "kapalı"),
    oku: (l) => ({ anahtar: anahtari({ acik: "açık", kapali: "kapalı" }, l[0] ?? "") }),
    enAz: () => 226,
    dar: () => 300,
  },
  kuvvet: {
    ciz: kuvvet,
    aciklama: (c, d) => {
      const l = c.kuvvetler
        .map(
          (k) =>
            `${k.ad} ${YON_ADI[k.yon]}${k.buyukluk ? ` ${sayiYaz(k.buyukluk)}${c.birim ? ` ${c.birim}` : ""}` : ""}`,
        )
        .join("; ");
      const net = netSoruluyor(d) ? null : netKuvvet(c);
      return `${ilkBuyuk(c.cisim)} üzerindeki kuvvetler: ${l}.${net ? ` ${net}.` : ""}`;
    },
    ipucu: () => "Aynı yöndeki kuvvetleri topla, zıt yöndekileri çıkar.",
    cevap: netKuvvet,
    sonucAdi: (c) => (netKuvvet(c) ? "Net kuvveti göster" : null),
    etiket: "Çizimdeki kuvvetler (ilk satır: cisim; sonra: ad | sağa | 10)",
    metin: (c) =>
      [
        c.cisim,
        ...c.kuvvetler.map((k) =>
          [
            k.ad,
            YON_ADI[k.yon],
            ...(k.buyukluk ? [String(k.buyukluk).replace(".", ",")] : []),
          ].join(" | "),
        ),
      ].join("\n"),
    oku: (l) => ({
      cisim: l[0],
      kuvvetler: l.slice(1).map((s) => {
        const [ad, yon = "", b] = borulu(s);
        return { ad, yon: anahtari(YON_ADI, yon), buyukluk: b ? sayisi(b) : null };
      }),
    }),
    enAz: (c) => (c.kuvvetler.some((k) => k.yon === "yukari" || k.yon === "asagi") ? 270 : 190),
    dar: () => 320,
  },
  molekul: {
    ciz: molekul,
    aciklama: (c, d) =>
      adsiz(d)
        ? `${c.molekuller.length} molekül modeli; adları soruluyor.`
        : `Molekül modelleri: ${c.molekuller.map((m) => `${MODELLER[m].ad} (${MODELLER[m].formul})`).join("; ")}.`,
    ipucu: () => "Hangi atomdan kaç tane var? Say ve formülünü yaz.",
    cevap: (c) => c.molekuller.map((m) => `${MODELLER[m].ad}: ${MODELLER[m].formul}`).join("; "),
    sonucAdi: () => "Adları göster",
    etiket: "Çizimdeki moleküller (her satır bir formül: H2O)",
    metin: (c) => c.molekuller.join("\n"),
    oku: (l) => ({ molekuller: l }),
    enAz: () => 200,
    dar: (c) => 180 * c.molekuller.length + 30,
  },
  kavram_haritasi: {
    ciz: kavramHaritasi,
    aciklama: (c, d) =>
      `${c.merkez}: ${c.dallar.map((b) => `${b.ad}${b.aciklama && !kapali(d) ? ` (${b.aciklama})` : ""}`).join("; ")}.`,
    ipucu: () => "Her dalın ana kavramla bağını bir cümleyle söyle.",
    cevap: () => null,
    sonucAdi: () => null,
    etiket: "Çizimdeki kavramlar (ilk satır: ana kavram; sonra: dal: kısa açıklama)",
    metin: (c) =>
      [c.merkez, ...c.dallar.map((b) => (b.aciklama ? `${b.ad}: ${b.aciklama}` : b.ad))].join("\n"),
    oku: (l) => ({
      merkez: l[0],
      dallar: l.slice(1).map((s) => {
        const [ad, aciklama] = ikiye(s, ":");
        return { ad, aciklama: aciklama || null };
      }),
    }),
    enAz: () => 220,
    dar: (c) => 70 + c.dallar.length * 100,
  },
  diyalog: {
    ciz: diyalog,
    aciklama: (c, d) =>
      c.satirlar
        .slice(0, d.gorunen)
        .map((r) => `${r.kisi}: ${r.soz}`)
        .join(" "),
    ipucu: () => "Sözleri sırayla oku; kim soruyor, kim yanıtlıyor?",
    cevap: () => null,
    sonucAdi: () => null,
    etiket: "Çizimdeki konuşma (her satır: kişi: söz)",
    metin: (c) => c.satirlar.map((r) => `${r.kisi}: ${r.soz}`).join("\n"),
    oku: (l) => ({
      satirlar: l.map((s) => {
        const [kisi, soz] = ikiye(s, ":");
        return { kisi, soz };
      }),
    }),
    enAz: (c) => c.satirlar.length * 74,
    dar: (c) => c.satirlar.length * 110,
  },
  tablo: {
    ciz: tablo,
    aciklama: (c) =>
      `Tablo: ${c.satirlar.map((r) => r.map((h, i) => `${c.basliklar[i] ?? ""} ${h}`).join(", ")).join("; ")}.`,
    ipucu: () => "Önce sütun başlıklarını oku, sonra satırları karşılaştır.",
    cevap: () => null,
    sonucAdi: () => null,
    etiket: "Çizimdeki tablo (ilk satır başlıklar; hücreleri | ile ayırın)",
    metin: (c) => [c.basliklar, ...c.satirlar].map((r) => r.join(" | ")).join("\n"),
    oku: (l) => ({ basliklar: borulu(l[0] ?? ""), satirlar: l.slice(1).map(borulu) }),
    enAz: (c) => (c.satirlar.length + 1) * 40,
    dar: (c) => (c.satirlar.length + 1) * 56,
  },
  kartlar: {
    ciz: kartlar,
    aciklama: (c) =>
      `Kartlar: ${c.kartlar.map((k) => `${k.ust}${k.alt ? ` (${k.alt})` : ""}`).join("; ")}.`,
    ipucu: () => "Kartları tek tek oku; aralarındaki bağı kur.",
    cevap: () => null,
    sonucAdi: () => null,
    etiket: "Çizimdeki kartlar (her satır: söz: açıklama)",
    metin: (c) => c.kartlar.map((k) => (k.alt ? `${k.ust}: ${k.alt}` : k.ust)).join("\n"),
    oku: (l, eski) => ({
      kartlar: l.map((s, i) => {
        const [ust, alt] = ikiye(s, ":");
        return { ust, alt: alt || null, nesne: eski.kartlar[i]?.nesne ?? null };
      }),
    }),
    enAz: () => 130,
    dar: (c) => (c.kartlar.length > 2 ? c.kartlar.length * 110 : 220),
  },
  geometri: {
    ciz: geometri,
    aciklama: (c) =>
      `${c.sekiller
        .map((s) =>
          s.sekil === "aci"
            ? `${sayiYaz(s.olculer[0] ?? 60)} derecelik açı`
            : s.sekil === "ucgen_yukseklik" && s.olculer.length === 2
              ? `Üçgen (taban ${sayiYaz(s.olculer[0] ?? 0)}, yükseklik ${sayiYaz(s.olculer[1] ?? 0)}${c.birim ? ` ${c.birim}` : ""})`
              : `${ilkBuyuk(SEKIL_ADI[s.sekil])}${s.olculer.length ? ` (${s.olculer.map((o) => sayiYaz(o)).join("; ")}${c.birim ? ` ${c.birim}` : ""})` : ""}`,
        )
        .join("; ")}.`,
    ipucu: () => "Kenar sayısına ve verilen ölçülere bak.",
    cevap: () => null,
    sonucAdi: () => null,
    etiket: "Çizimdeki şekiller (her satır: üçgen: 3; 4; 5)",
    metin: (c) =>
      c.sekiller
        .map(
          (s) =>
            `${SEKIL_ADI[s.sekil]}${s.olculer.length ? `: ${s.olculer.map((o) => String(o).replace(".", ",")).join("; ")}` : ""}`,
        )
        .join("\n"),
    oku: (l) => ({
      sekiller: l.map((s) => {
        const [ad, o] = ikiye(s, ":");
        return { sekil: anahtari(SEKIL_ADI, ad), olculer: o ? o.split(";").map(sayisi) : [] };
      }),
    }),
    enAz: () => 200,
    dar: () => 320,
  },
} satisfies { [K in SahneTuru]: Tanim<Tur<K>> };

export type SahneTuru = Exclude<
  Cizim["tur"],
  "sayi_dagilimi" | "sayi_dogrusu" | "sutun" | "kesir" | "akis" | "karsilastirma" | "zaman"
>;
export type SahneCizimi = Tur<SahneTuru>;

/** The fractions from left to right on the line. */
function kesirSirasi(c: Tur<"kesir_dogrusu">): string {
  const l = [...c.kesirler].sort((a, b) => a.pay * b.payda - b.pay * a.payda);
  return l.length < 2 ? l.map((k) => `${k.pay}/${k.payda}`).join("") : (kesirKarsilastir(l) ?? "");
}

export const sahneMi = (c: Cizim): c is SahneCizimi => c.tur in SAHNE;

/** The entry of a drawing's kind; the pair belongs together by construction. */
export const sahneTanimi = (c: SahneCizimi) => SAHNE[c.tur] as unknown as Tanim<SahneCizimi>;

export function sahneCiz(c: SahneCizimi, en: number, boy: number, d: CizimDurumu): Sekil[] {
  const { ust, alt, sekiller } = cerceve(c, en, boy);
  const a = { x: 0, y: ust, w: en, h: alt - ust, dar: en < 450 };
  return [...sekiller, ...sahneTanimi(c).ciz(c, a, d)];
}
