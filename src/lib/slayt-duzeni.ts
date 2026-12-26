import { COZULMUS, GIRIS, SORULAN, type CizimDurumu } from "./cizim-durum";
import { ipucuMetni, karsilastirilir } from "./cizim-hesap";
import type { Cizim } from "./cizim-schema";
import {
  cevapMaddesi,
  cizimYeri,
  kapsananMaddeler,
  maddeAyniniSoyler,
  maddeKosulu,
  slaytGorseli,
  sonucMaddesi,
  type CizimSecenegi,
  type MaddeKosulu,
} from "./gorsel-cozum";
import { motifBul, type MotifAdi } from "./gorsel-motif";
import { suAsamalari } from "./su-dongusu";
import { baslikEni, listeOlcusu, listeSigar, satirlaraBol, sigdir } from "./metin-olcu";
import type { Slayt } from "./plan-schema";
import { sahneMi, sahneTanimi } from "./sahne-turleri";

export { cizimYeri } from "./gorsel-cozum";

// How a slide is composed, decided once for the page preview, the presentation and the
// PowerPoint file. Lengths are in thousandths of the slide's width (a slide is 1000 x 562,5);
// one unit is 0,72 pt on a 10 inch slide, so 40 units is about 29 pt.

export const SLAYT_EN = 1000;
export const SLAYT_BOY = 562.5;

export type SlaytTuru = "giris" | "kavram" | "ornek" | "uygulama" | "cikis";
const TURLER: readonly SlaytTuru[] = ["giris", "kavram", "ornek", "uygulama", "cikis"];

export type Kutu = { x: number; y: number; w: number; h: number };

/** A line on the slide; `kosul`: it gives a later step away and waits for it. */
export type SlaytMaddesi = { metin: string; kosul: MaddeKosulu | null };

export type Bolge =
  | {
      t: "metin";
      kutu: Kutu;
      maddeler: SlaytMaddesi[];
      punto: number;
      /** Small markers in front of the lines: only for a list. */
      isaretli: boolean;
      ortali: boolean;
      /** On a white panel: the slide has nothing else to look at. */
      panelli: boolean;
    }
  /** `koyu`: drawn straight on the opening slide's dark. */
  | { t: "cizim"; kutu: Kutu; cizim: Cizim; secenek: CizimSecenegi; koyu?: boolean }
  | { t: "motif"; kutu: Kutu; adlar: MotifAdi[] }
  /** A light field under a drawing on the dark opening slide. */
  | { t: "panel"; kutu: Kutu }
  | {
      t: "fikir";
      kutu: Kutu;
      metin: string;
      punto: number;
      simge: MotifAdi | null;
    };

export type SlaytDuzeni = {
  tur: SlaytTuru;
  baslik: string;
  baslikKutusu: Kutu;
  baslikPunto: number;
  baslikOrtali: boolean;
  bolgeler: Bolge[];
  /** The slide's lines as they are shown, without what the drawing says itself. */
  maddeler: string[];
  /** The exit question, shown on its own panel. */
  cikisSorusu: string | null;
  cikisPunto: number;
  cikisKutusu: Kutu;
  /** The first drawing, or null. */
  cizim: Cizim | null;
  cizimler: Cizim[];
  /** A practice slide: its drawing hides the answers. */
  cevapsiz: boolean;
  maddePunto: number;
  /** A practice slide: how to go about it, and what the slide must not show yet. */
  ipucu: string | null;
  cevaplar: string[];
  /** There is something to open with "Cevabı göster". */
  cevapVar: boolean;
  /** Notes for the teacher about the fit. */
  cizimSigmadi: boolean;
  kucukMetin: boolean;
};

export const soruMu = (m: string) => /\?["”’)\s]*$/u.test(m);

const KENAR = 56;
const TAM_EN = SLAYT_EN - 2 * KENAR;

/** Boxes of the fixed parts, shared with the PowerPoint export. */
export const KUTULAR = {
  kenar: KENAR,
  baslik: { x: KENAR, y: 34, w: TAM_EN, h: 66 },
  govde: { x: KENAR, y: 116, w: TAM_EN, h: 402 },
  /** The hint and the answers of a practice slide open here. */
  serit: { x: KENAR, y: 462, w: 800, h: 62 },
  /** The last slide: the exit question on a panel. */
  panel: { x: KENAR, y: 346, w: TAM_EN, h: 164 },
} as const;

const METIN_ADIMLARI = [36, 34, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14, 12] as const;
/** Below this (about 17 pt) the back row strains; the teacher is told. */
const RAHAT_PUNTO = 20;
const EN_AZ_CIZIMLI = 16;

/** Titles made here for the drawing's data; the slide's own title says it better. */
const GENEL_ADLAR = new Set([
  "Veri grubu",
  "Karşılaştırma",
  "Adımlar",
  "Zaman çizelgesi",
  "Kesir modeli",
  "Sayı doğrusu",
  "Nesneler",
  "Konumlar",
  "Cümle",
  "Güneş, Dünya ve Ay",
  "Hücre",
  "Gölge",
  "Elektrik devresi",
  "Kuvvetler",
  "Molekül modeli",
  "Kavram haritası",
  "Diyalog",
  "Tablo",
  "Kartlar",
  "Geometrik şekiller",
]);
/** Kinds that name everything on themselves: a heading over them would only repeat the slide. */
const BASLIKSIZ = new Set<Cizim["tur"]>([
  "kesir",
  "kesir_dogrusu",
  "konum",
  "cumle",
  "tablo",
  "kartlar",
  "gok",
  "hucre",
  "golge",
  "top_hareketi",
  "devre",
  "diyalog",
]);
/** "Birim kesir gösterimi.", "Pizza modeli.": a note that only says what one sees anyway. */
const BOS_NOT =
  /^(?:\S+\s+){0,3}(?:gösterimi|modeli|çizimi|şeması|görseli|örneği|karşılaştırması)\.?$/iu;

const ayni = (a: string, b: string) =>
  a.trim().toLocaleLowerCase("tr") === b.trim().toLocaleLowerCase("tr");

const adsiz = (c: Cizim, s: Slayt): Cizim => {
  const baslik =
    GENEL_ADLAR.has(c.baslik) ||
    BASLIKSIZ.has(c.tur) ||
    (c.tur === "akis" && suAsamalari(c) !== null) ||
    ayni(c.baslik, s.baslik)
      ? ""
      : c.baslik;
  const not = c.not && BOS_NOT.test(c.not.trim()) ? null : c.not;
  return { ...c, baslik, ...(c.not === undefined ? {} : { not }) };
};

/** The marker and its gap take 1,1 em of the line. */
const maddePayi = (isaretli: boolean, punto: number) => (isaretli ? punto * 1.1 : 0);

function metinBoyu(maddeler: string[], punto: number, en: number, isaretli: boolean): number {
  const ic = en - maddePayi(isaretli, punto) - 4;
  const satir = maddeler.reduce((t, m) => t + satirlaraBol(m, punto, ic).length, 0);
  return satir * punto * 1.3 + Math.max(0, maddeler.length - 1) * punto * 0.5;
}

/** Pictures that are the lesson of their slide: they take the larger side, the text the smaller. */
const buyukGorsel = (c: Cizim) =>
  c.tur === "gok" ||
  // Two cells side by side need the width for the names of their parts.
  (c.tur === "hucre" && c.hucreler !== "ikisi") ||
  c.tur === "golge" ||
  c.tur === "top_hareketi" ||
  (c.tur === "konum" && c.sahneler.length >= 4) ||
  (c.tur === "kesir" && c.kesirler.length >= 3) ||
  (c.tur === "akis" && suAsamalari(c) !== null);

/** The least height at which this drawing still reads from the back, at full width. */
function enAzBoy(c: Cizim): number {
  if (sahneMi(c)) return sahneTanimi(c).enAz(c);
  switch (c.tur) {
    case "sayi_dagilimi":
      return 252;
    case "karsilastirma":
      return c.satirlar.length === 1 ? 240 : 62 + c.satirlar.length * 78;
    case "akis":
      return suAsamalari(c) ? 300 : c.dongu ? 288 : 226;
    case "zaman":
      return 236;
    case "kesir":
      return Math.max(196, 90 * c.kesirler.length);
    default:
      return 246;
  }
}

/**
 * Text and one drawing in the same area: first a short text over a wide drawing, then side by
 * side, then smaller; null when even that would not be readable.
 */
function yerlestir(
  maddeler: string[],
  c: Cizim,
  alan: Kutu,
  yatay = false,
): { metin: { kutu: Kutu; punto: number } | null; cizim: Kutu } | null {
  if (maddeler.length === 0) return { metin: null, cizim: alan };
  const isaretli = maddeler.length > 2;
  const ustte = (punto: number) => {
    const h = metinBoyu(maddeler, punto, alan.w, isaretli);
    const kalan = alan.h - h - 14;
    return kalan >= (yatay ? 224 : enAzBoy(c))
      ? {
          metin: { kutu: { ...alan, h: h + 4 }, punto },
          cizim: { ...alan, y: alan.y + h + 14, h: kalan },
        }
      : null;
  };
  const yanda = (punto: number) => {
    const w = buyukGorsel(c) ? 316 : 340;
    const h = metinBoyu(maddeler, punto, w, true);
    return h <= alan.h
      ? {
          metin: { kutu: { ...alan, w }, punto },
          cizim: { ...alan, x: alan.x + w + 30, w: alan.w - w - 30 },
        }
      : null;
  };
  const dene = (f: typeof ustte, bas: number, son: number) => {
    for (let p = bas; p >= son; p -= 2) {
      const r = f(p);
      if (r) return r;
    }
    return null;
  };
  const iki = c.tur === "gok" && (c.durum === "iki_dolanma" || c.durum === "donme_dolanma");
  // What the picture is decides the place of the text, not which lesson or slide it is.
  const yandaOnce = buyukGorsel(c) && !iki;
  return (
    (yandaOnce ? dene(yanda, 27, RAHAT_PUNTO) : null) ??
    dene(ustte, yatay || iki ? 23 : 30, yatay || iki ? 18 : 24) ??
    dene(yanda, 27, RAHAT_PUNTO) ??
    dene(ustte, 22, 20) ??
    dene(yanda, 19, EN_AZ_CIZIMLI)
  );
}

/** Where the picture and the text of a summary card go, inside the card. */
export function fikirKutulari(k: Kutu, simgeli: boolean): { simge: Kutu | null; metin: Kutu } {
  if (!simgeli) return { simge: null, metin: { x: 24, y: 16, w: k.w - 48, h: k.h - 32 } };
  if (k.w > 340) {
    const b = Math.min(116, k.h - 40);
    return {
      simge: { x: 24, y: (k.h - b) / 2, w: b, h: b },
      metin: { x: b + 46, y: 16, w: k.w - b - 66, h: k.h - 32 },
    };
  }
  return {
    simge: { x: (k.w - 68) / 2, y: 12, w: 68, h: 68 },
    metin: { x: 20, y: 86, w: k.w - 40, h: k.h - 98 },
  };
}

/** The scene's round field: a shade of the slide it stands on. */
export const sahneZemini = (tur: SlaytTuru) => (tur === "giris" ? "#2C3A50" : "#F6E7C8");

const yalinMadde = (metin: string): SlaytMaddesi => ({ metin, kosul: null });

function metinBolgesi(
  maddeler: SlaytMaddesi[],
  kutu: Kutu,
  punto: number,
  ek: Partial<Pick<Extract<Bolge, { t: "metin" }>, "isaretli" | "ortali" | "panelli">> = {},
): Bolge {
  return {
    t: "metin",
    kutu,
    maddeler,
    punto,
    isaretli: false,
    ortali: false,
    panelli: false,
    ...ek,
  };
}

type Govde = {
  bolgeler: Bolge[];
  punto: number;
  sigmadi: boolean;
  /** Only the first of two pictures found room. */
  ikinciSigmadi?: boolean;
};

/** Two different pictures: the text over them, or in a column of its own on their left. */
function ikiCizim(
  maddeler: SlaytMaddesi[],
  cizimler: Cizim[],
  secenek: CizimSecenegi,
  alan: Kutu,
  oran: number,
  enBuyuk: number,
): Govde | null {
  const metinler = maddeler.map((m) => m.metin);
  const enAz = Math.max(...cizimler.slice(0, 2).map(enAzBoy)) * oran;
  const ara = 28;
  const koy = (x: number, y: number, w: number, h: number): Bolge[] => {
    // A line or a chart needs more width than two small wholes.
    const pay = cizimler
      .slice(0, 2)
      .map((c) => (c.tur === "kesir" || c.tur === "tablo" ? 0.44 : 0.56));
    const top = (pay[0] ?? 0.5) + (pay[1] ?? 0.5);
    const w1 = ((w - ara) * (pay[0] ?? 0.5)) / top;
    return cizimler.slice(0, 2).map((cizim, i): Bolge => ({
      t: "cizim",
      kutu: { x: i === 0 ? x : x + w1 + ara, y, w: i === 0 ? w1 : w - ara - w1, h },
      cizim,
      secenek,
    }));
  };
  if (metinler.length === 0) {
    return { bolgeler: koy(alan.x, alan.y, alan.w, alan.h), punto: 40, sigmadi: false };
  }
  const isaretli = metinler.length > 1;
  for (let p = enBuyuk; p >= 22; p -= 2) {
    const h = metinBoyu(metinler, p, alan.w, isaretli);
    if (alan.h - h - 14 >= enAz) {
      return {
        bolgeler: [
          metinBolgesi(maddeler, { ...alan, h: h + 4 }, p, { isaretli }),
          ...koy(alan.x, alan.y + h + 14, alan.w, alan.h - h - 14),
        ],
        punto: p,
        sigmadi: false,
      };
    }
  }
  const w = 250;
  for (let p = 26; p >= 22; p -= 2) {
    if (metinBoyu(metinler, p, w, true) <= alan.h && alan.h >= enAz) {
      return {
        bolgeler: [
          metinBolgesi(maddeler, { ...alan, w }, p, { isaretli: true }),
          ...koy(alan.x + w + ara, alan.y, alan.w - w - ara, alan.h),
        ],
        punto: p,
        sigmadi: false,
      };
    }
  }
  return null;
}

type Akis = ({ t: "metin"; maddeler: string[] } | { t: "cizim"; sira: number })[];

/**
 * The lines in their own order with each set of cards after the questions about it: "Aynı
 * sayıların ortancası?" stands between the first question and the first cards.
 */
function veriAkisi(
  maddeler: string[],
  yerler: (number | null)[],
  baglar: (number[] | null)[],
  gizli: string[],
): Akis {
  // A set's cards wait for the lines right after its own that are still about it.
  const sonu = yerler.map((yer) => {
    if (yer === null) return maddeler.length;
    let son = yer;
    while (son + 1 < maddeler.length && !yerler.includes(son + 1)) {
      const bag = baglar[son + 1];
      if (!bag?.some((k) => yerler[k] === yer)) break;
      son++;
    }
    return son;
  });
  const akis: Akis = [];
  let metin: string[] = [];
  const kapat = () => {
    if (metin.length > 0) akis.push({ t: "metin", maddeler: metin });
    metin = [];
  };
  for (let i = 0; i <= maddeler.length; i++) {
    const m = maddeler[i];
    if (m !== undefined && !gizli.includes(m)) metin.push(m);
    sonu.forEach((son, sira) => {
      if (son !== i) return;
      kapat();
      akis.push({ t: "cizim", sira });
    });
  }
  kapat();
  return akis;
}

const SOLDAN_SAGA = /soldan sağa|yan ?yana|yatay|eski olay(?:lar)? solda/iu;

const duz = (m: string) =>
  m
    .toLocaleLowerCase("tr")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const cumleKendisi = (m: string, c: Extract<Cizim, { tur: "cumle" }>) =>
  duz(m) === duz(c.parcalar.map((p) => p.metin).join(" "));

/** The middle slides: text with one drawing, two question-and-data rows, a scene or text. */
function govde(
  s: Slayt,
  maddeler: SlaytMaddesi[],
  cizimler: Cizim[],
  akis: Akis,
  secenek: CizimSecenegi,
  motifler: MotifAdi[],
  alan: Kutu,
  yanYana = false,
): Govde {
  const metinler = maddeler.map((m) => m.metin);

  if (yanYana && cizimler.length > 1) {
    const r = ikiCizim(maddeler, cizimler, secenek, alan, 1, 30);
    if (r) return r;
    // Too much text for both: the first picture stays, and the teacher is told.
    const tekli = govde(s, maddeler, cizimler.slice(0, 1), [], secenek, motifler, alan);
    return { ...tekli, ikinciSigmadi: true };
  }

  // Two sets of data: the lines keep their order, and each set stands right under the
  // questions about it.
  if (cizimler.length > 1) {
    const ARA = { metinSonrasi: 8, cizimSonrasi: 18 };
    for (let punto = 32; punto >= 18; punto -= 2) {
      const olculu = akis.map((p) =>
        p.t === "metin" ? { ...p, h: metinBoyu(p.maddeler, punto, alan.w, false) } : { ...p, h: 0 },
      );
      const sabit = olculu.reduce(
        (t, p, i) =>
          t +
          p.h +
          (i === olculu.length - 1 ? 0 : p.t === "metin" ? ARA.metinSonrasi : ARA.cizimSonrasi),
        0,
      );
      const kartH = (alan.h - sabit) / cizimler.length;
      if (kartH < 78) continue;
      let y = alan.y;
      const bolgeler = olculu.flatMap((p): Bolge[] => {
        const kutu = { ...alan, y, h: p.t === "metin" ? p.h + 4 : kartH };
        y += p.t === "metin" ? p.h + ARA.metinSonrasi : kartH + ARA.cizimSonrasi;
        if (p.t === "metin") return [metinBolgesi(p.maddeler.map(yalinMadde), kutu, punto)];
        const c = cizimler[p.sira];
        return c ? [{ t: "cizim", kutu, cizim: c, secenek }] : [];
      });
      return { bolgeler, punto, sigmadi: false };
    }
  }

  const tek = cizimler.length === 1 ? cizimler[0] : undefined;
  if (tek) {
    // A line that is said to run from left to right needs the width of the slide.
    const yatay = tek.tur === "zaman" && SOLDAN_SAGA.test([s.gorsel, ...metinler].join(" "));
    const y = yerlestir(metinler, tek, alan, yatay);
    if (y) {
      const yanda = y.metin !== null && y.metin.kutu.w < alan.w;
      return {
        bolgeler: [
          ...(y.metin
            ? [
                metinBolgesi(maddeler, y.metin.kutu, y.metin.punto, {
                  isaretli: yanda || maddeler.length > 2,
                }),
              ]
            : []),
          { t: "cizim", kutu: y.cizim, cizim: tek, secenek },
        ],
        punto: y.metin?.punto ?? 40,
        sigmadi: false,
      };
    }
  }

  const sigmadi = cizimler.length > 0;
  const isaretli = metinler.length > 2;
  if (motifler.length > 0) {
    const w = 530;
    const punto = listeOlcusu(metinler, { en: w - 46, boy: alan.h }, METIN_ADIMLARI);
    if (punto >= 28) {
      return {
        bolgeler: [
          metinBolgesi(maddeler, { ...alan, w }, punto, { isaretli }),
          {
            t: "motif",
            kutu: { x: alan.x + w + 34, y: alan.y, w: alan.w - w - 34, h: alan.h - 8 },
            adlar: motifler,
          },
        ],
        punto,
        sigmadi,
      };
    }
  }
  // Text alone: a panel gives a short text the slide's weight.
  const pay = 36;
  const ic = { en: alan.w - 2 * pay - 46, boy: alan.h - 2 * pay };
  if (metinler.length <= 3 && listeSigar(metinler, ic, 34, 0.7)) {
    const punto = listeOlcusu(metinler, ic, METIN_ADIMLARI, 0.7);
    const h = Math.min(alan.h, metinBoyu(metinler, punto, ic.en, isaretli) * 1.12 + 2 * pay + 8);
    return {
      bolgeler: [metinBolgesi(maddeler, { ...alan, h }, punto, { isaretli, panelli: true })],
      punto,
      sigmadi,
    };
  }
  const punto = listeOlcusu(metinler, { en: alan.w - 46, boy: alan.h }, METIN_ADIMLARI);
  return {
    bolgeler: [metinBolgesi(maddeler, alan, punto, { isaretli: true })],
    punto,
    sigmadi,
  };
}

/** The opening slide: one large question, and the scene it is about. */
function giris(s: Slayt, motifler: MotifAdi[], cizim: Cizim | null, secenek: CizimSecenegi) {
  const sahneli = motifler.length > 0 || cizim !== null;
  const koyu = cizim?.tur === "gok";
  const w = cizim ? (koyu ? 390 : 400) : sahneli ? 450 : TAM_EN;
  const x = KENAR;
  const maddeEn = sahneli ? w : 760;
  // The question is as large as it can be while the lines under it still read from the back.
  const dene = (enBuyuk: number) => {
    const b = sigdir(s.baslik, { en: w - 4, boy: 250 }, enBuyuk, 24, 1.12, baslikEni);
    const h = b.satirlar.length * b.punto * 1.12 + 8;
    const olcu = { en: maddeEn - 6, boy: Math.min(200, 384 - h) };
    return {
      punto: b.punto,
      baslikH: h,
      maddePunto: listeOlcusu(
        s.maddeler,
        olcu,
        METIN_ADIMLARI.filter((p) => p <= 26),
      ),
    };
  };
  let secim = dene(52);
  for (let p = 50; p >= 40 && secim.maddePunto < 24; p -= 2) {
    const aday = dene(p);
    if (aday.maddePunto > secim.maddePunto) secim = aday;
  }
  const { punto, baslikH, maddePunto } = secim;
  const maddeH = s.maddeler.length ? metinBoyu(s.maddeler, maddePunto, maddeEn, false) + 6 : 0;
  // The question and its lines stand together in the middle of the slide.
  const y = Math.max(100, 104 + (404 - baslikH - 26 - maddeH) / 2);
  const bolgeler: Bolge[] = [];
  if (s.maddeler.length) {
    bolgeler.push(
      metinBolgesi(
        s.maddeler.map(yalinMadde),
        { x: sahneli ? x : (SLAYT_EN - maddeEn) / 2, y: y + baslikH + 26, w: maddeEn, h: maddeH },
        maddePunto,
        { ortali: !sahneli },
      ),
    );
  }
  if (cizim) {
    // The picture has the whole right side of the slide, not a box on it; the sky needs none.
    const kutu = koyu ? { x: 462, y: 20, w: 520, h: 522 } : { x: 488, y: 0, w: 512, h: SLAYT_BOY };
    const pay = koyu ? { x: 0, y: 12 } : { x: 32, y: 48 };
    if (!koyu) bolgeler.push({ t: "panel", kutu });
    bolgeler.push({
      t: "cizim",
      kutu: {
        x: kutu.x + pay.x,
        y: kutu.y + pay.y,
        w: kutu.w - 2 * pay.x,
        h: kutu.h - 2 * pay.y,
      },
      cizim,
      secenek,
      ...(koyu ? { koyu } : {}),
    });
  } else if (sahneli) {
    bolgeler.push({ t: "motif", kutu: { x: 524, y: 56, w: 450, h: 450 }, adlar: motifler });
  }
  return {
    baslikKutusu: { x, y, w, h: baslikH },
    baslikPunto: punto,
    baslikOrtali: !sahneli,
    bolgeler,
    punto: maddePunto,
  };
}

/** The last slide: two or three ideas side by side over the exit question. */
function ozet(maddeler: string[], cikisVar: boolean): { bolgeler: Bolge[]; punto: number } {
  const alan: Kutu = {
    x: KENAR,
    y: KUTULAR.govde.y,
    w: TAM_EN,
    h: cikisVar ? KUTULAR.panel.y - KUTULAR.govde.y - 22 : KUTULAR.govde.h,
  };
  const n = maddeler.length;
  if (n === 2 || n === 3) {
    const ara = 20;
    const w = (alan.w - ara * (n - 1)) / n;
    const simgeler = maddeler.map((m) => {
      const k = m.toLocaleLowerCase("tr");
      const ilk = k.search(/ortalama/u);
      const iki = k.search(/ortanca/u);
      if (ilk !== -1 && (iki === -1 || ilk < iki)) return "ortalama" as const;
      if (iki !== -1) return "ortanca" as const;
      return motifBul(m, 1)[0] ?? null;
    });
    // A picture on one card only would look like a mistake on the others.
    const simgeli = simgeler.every((x) => x !== null) && new Set(simgeler).size === n;
    const h = Math.min(alan.h, 186);
    const ic = fikirKutulari({ x: 0, y: 0, w, h }, simgeli).metin;
    const olcu = { en: ic.w - 4, boy: ic.h };
    const punto = Math.min(...maddeler.map((m) => sigdir(m, olcu, 36, 12, 1.25).punto));
    if (punto >= 22) {
      return {
        bolgeler: maddeler.map((metin, i) => ({
          t: "fikir" as const,
          kutu: { x: alan.x + i * (w + ara), y: alan.y, w, h },
          metin,
          punto,
          simge: simgeli ? (simgeler[i] ?? null) : null,
        })),
        punto,
      };
    }
  }
  const punto = listeOlcusu(maddeler, { en: alan.w - 46, boy: alan.h }, METIN_ADIMLARI);
  return {
    bolgeler:
      n > 0 ? [metinBolgesi(maddeler.map(yalinMadde), alan, punto, { isaretli: true })] : [],
    punto,
  };
}

/** The last slide with its picture: the ideas on the left, the picture beside them. */
function ozetCizimli(
  maddeler: string[],
  cizimler: Cizim[],
  motifler: MotifAdi[],
  secenek: CizimSecenegi,
  cikisVar: boolean,
): (Govde & { cizilen: Cizim[]; panel: Kutu }) | null {
  const panel = { ...KUTULAR.panel, y: 404, h: 112 };
  const alan: Kutu = {
    x: KENAR,
    y: 112,
    w: TAM_EN,
    h: (cikisVar ? panel.y - 18 : KUTULAR.govde.y + KUTULAR.govde.h) - 112,
  };
  const satirlar = maddeler.map(yalinMadde);
  if (cizimler.length > 1) {
    const r = ikiCizim(satirlar, cizimler, secenek, alan, 0.74, 28);
    if (r) return { ...r, cizilen: cizimler.slice(0, 2), panel };
  }
  const ilk = cizimler[0];
  if (!ilk && motifler.length === 0) return null;
  // Two cards that say the takeaways word for word: the lines beside them would repeat them.
  if (ilk?.tur === "karsilastirma" && ilk.satirlar.length === 1) {
    const kapsanan = new Set(kapsananMaddeler(maddeler, ilk));
    const kalan = maddeler.filter((_, i) => !kapsanan.has(i));
    if (kalan.length > 0 && kalan.length < maddeler.length)
      return ozetCizimli(kalan, cizimler, motifler, secenek, cikisVar);
  }
  if (ilk && alan.h < enAzBoy(ilk) * 0.8) return null;
  for (const w of [316, 380, 440]) {
    const punto = listeOlcusu(
      maddeler,
      { en: w - 40, boy: alan.h },
      METIN_ADIMLARI.filter((p) => p <= 26),
    );
    if (punto < 20) continue;
    const kutu = { x: alan.x + w + 28, y: alan.y, w: alan.w - w - 28, h: alan.h };
    return {
      bolgeler: [
        metinBolgesi(satirlar, { ...alan, w }, punto, { isaretli: maddeler.length > 1 }),
        ilk ? { t: "cizim", kutu, cizim: ilk, secenek } : { t: "motif", kutu, adlar: motifler },
      ],
      punto,
      sigmadi: false,
      ikinciSigmadi: cizimler.length > 1,
      cizilen: ilk ? [ilk] : [],
      panel,
    };
  }
  return null;
}

const DERSSIZ: readonly Slayt[] = [];
const bellek = new WeakMap<Slayt, Map<number, { ders: readonly Slayt[]; duzen: SlaytDuzeni }>>();

const kesirAdlari = (l: Cizim[]): { pay: number; payda: number }[] => {
  const c = l.find((x) => x.tur === "kesir_dogrusu" || x.tur === "kesir");
  return c?.tur === "kesir_dogrusu" || c?.tur === "kesir"
    ? c.kesirler.filter((x) => x.pay > 0)
    : [];
};

/** With the telling lines closed, a slide of fractions asks for what they told. */
function kalanGorev(maddeler: string[], gizli: string[], cizimler: Cizim[]): string[] {
  if (gizli.length === 0 || maddeler.some((m) => soruMu(m) && !gizli.includes(m))) return [];
  const l = kesirAdlari(cizimler);
  if (l.length < 2) return [];
  const adlar = l.map((k) => `${k.pay}/${k.payda}`);
  const dizi = `${adlar.slice(0, -1).join(", ")} ve ${adlar[adlar.length - 1] ?? ""}`;
  return [
    cizimler.some((c) => c.tur === "kesir_dogrusu")
      ? `${dizi} kesirlerini sayı doğrusuna yerleştir.`
      : `${dizi} kesirlerini karşılaştır.`,
    l.length === 2 ? "Hangi kesir daha büyüktür? Neden?" : "En büyük kesir hangisidir? Neden?",
  ];
}

/** What opens with the answer: the closed lines, and for unit fractions the reason. */
function acilanCevap(gizli: string[], cizimler: Cizim[]): string[] {
  const l = kesirAdlari(cizimler);
  if (gizli.length === 0 || l.length < 2) return gizli;
  // Further right on the number line is greater: the second line says it in the task's word.
  const satirlar = gizli.map((m, i) =>
    i > 0 ? m.replace(/sağda(?:dır|\s+(?:kalır|durur|yer alır|olur))/u, "büyüktür") : m,
  );
  const birim = l.every((k) => k.pay === 1);
  return birim && !satirlar.some((m) => /payda/iu.test(m))
    ? [...satirlar, "Payda büyüdükçe bütün daha çok parçaya bölünür; her parça küçülür."]
    : satirlar;
}

/** `ders`: the lesson's slides; the last slide repeats the pictures the lesson used. */
export function slaytDuzeni(s: Slayt, sira: number, ders: readonly Slayt[] = DERSSIZ): SlaytDuzeni {
  const baglam = sira === 1 || sira === 2 ? DERSSIZ : ders;
  let m = bellek.get(s);
  if (!m) bellek.set(s, (m = new Map()));
  const eski = m.get(sira);
  if (eski && eski.ders === baglam) return eski.duzen;
  const duzen = duzenle(s, sira, baglam);
  m.set(sira, { ders: baglam, duzen });
  return duzen;
}

function duzenle(s: Slayt, sira: number, ders: readonly Slayt[]): SlaytDuzeni {
  const tur = TURLER[sira] ?? "kavram";
  const g = slaytGorseli(s, sira, ders);
  const ortak = {
    tur,
    baslik: s.baslik,
    cikisSorusu: null,
    cikisPunto: 0,
    cikisKutusu: KUTULAR.panel as Kutu,
    cizim: null,
    cizimler: [],
    cevapsiz: tur === "uygulama",
    ipucu: null,
    cevaplar: [],
    cevapVar: false,
    cizimSigmadi: false,
  };

  if (tur === "giris") {
    const c = g.cizimler[0];
    const cizim = c ? adsiz(c.cizim, s) : null;
    const r = giris(s, g.motifler, cizim, g.secenek);
    return {
      ...ortak,
      cizim,
      cizimler: cizim ? [cizim] : [],
      baslikKutusu: r.baslikKutusu,
      baslikPunto: r.baslikPunto,
      baslikOrtali: r.baslikOrtali,
      bolgeler: r.bolgeler,
      maddeler: s.maddeler,
      maddePunto: r.punto,
      kucukMetin: r.punto < 20,
    };
  }

  const baslik = {
    baslikKutusu: KUTULAR.baslik,
    baslikPunto: sigdir(
      s.baslik,
      { en: TAM_EN - 4, boy: KUTULAR.baslik.h },
      37,
      20,
      1.12,
      baslikEni,
    ).punto,
    baslikOrtali: false,
  };

  if (tur === "cikis") {
    const son = s.maddeler[s.maddeler.length - 1];
    const cikisSorusu = son !== undefined && soruMu(son) ? son : null;
    const maddeler = cikisSorusu === null ? s.maddeler : s.maddeler.slice(0, -1);
    const cizimli =
      g.cizimler.length > 0 || g.motifler.length > 0
        ? ozetCizimli(
            maddeler,
            g.cizimler.map((c) => adsiz(c.cizim, s)),
            g.motifler,
            g.secenek,
            cikisSorusu !== null,
          )
        : null;
    const r = cizimli ?? ozet(maddeler, cikisSorusu !== null);
    const panel: Kutu = cizimli?.panel ?? KUTULAR.panel;
    return {
      ...ortak,
      ...baslik,
      cizim: cizimli?.cizilen[0] ?? null,
      cizimler: cizimli?.cizilen ?? [],
      cizimSigmadi: g.cizimler.length > (cizimli?.cizilen.length ?? 0),
      cikisKutusu: panel,
      bolgeler: r.bolgeler,
      maddeler,
      maddePunto: r.punto,
      cikisSorusu,
      cikisPunto:
        cikisSorusu === null
          ? 0
          : sigdir(
              cikisSorusu,
              { en: TAM_EN - 70, boy: panel.h - (cizimli ? 58 : 62) },
              cizimli ? 34 : 40,
              14,
              1.25,
            ).punto,
      kucukMetin: r.punto < 20,
    };
  }

  const uygulama = tur === "uygulama";
  const hamCizimler = g.cizimler.map((c) => c.cizim);
  const sorular = [s.baslik, ...s.maddeler].filter(soruMu);
  const gizli = uygulama ? s.maddeler.filter((m) => cevapMaddesi(m, hamCizimler, sorular)) : [];
  const ekGorev = kalanGorev(s.maddeler, gizli, hamCizimler);
  // Something has to be left to work on: a slide of answers only is shown as it is.
  const cevaplar = gizli.length < s.maddeler.length || ekGorev.length > 0 ? gizli : [];
  /** A worked example that asks first keeps the line that tells until it is opened. */
  const sonucMu = (m: string) => tur === "ornek" && sonucMaddesi(m, sorular);
  let cizimler = g.cizimler.map((c) => adsiz(c.cizim, s));
  const akis =
    cizimler.length > 1 && !g.yanYana
      ? veriAkisi(
          s.maddeler,
          g.cizimler.map((c) => c.madde),
          g.baglar,
          cevaplar,
        )
      : [];

  const ilk = cizimler[0];
  let maddeler: SlaytMaddesi[];
  if (cizimler.length === 1 && ilk) {
    // What the drawing says word for word is not written a second time; a line that gives a
    // later step away waits for that step.
    const kapsanan = new Set(
      uygulama
        ? ilk.tur === "cumle"
          ? s.maddeler.flatMap((m, i) => (cumleKendisi(m, ilk) ? [i] : []))
          : []
        : kapsananMaddeler(s.maddeler, ilk),
    );
    const kosullu = s.maddeler.map((metin, i) => ({
      metin,
      kosul: uygulama ? null : (maddeKosulu(metin, ilk) ?? (sonucMu(metin) ? "sonuc" : null)),
      kapsanan: kapsanan.has(i),
    }));
    if (ilk.tur === "sayi_dagilimi") {
      const var_ = (k: MaddeKosulu) => kosullu.some((m) => m.kosul === k);
      cizimler = [
        {
          ...ilk,
          ortalama: ilk.ortalama || var_("ortalama"),
          ortanca: ilk.ortanca || var_("ortanca"),
        },
      ];
    }
    const kalan = kosullu.filter(
      (m) => !m.kapsanan && !(m.kosul !== null && maddeAyniniSoyler(m.metin)),
    );
    maddeler = [...kalan.filter((m) => m.kosul === null), ...kalan.filter((m) => m.kosul !== null)]
      .filter((m) => !cevaplar.includes(m.metin))
      .map(({ metin, kosul }) => ({ metin, kosul }));
  } else {
    maddeler = s.maddeler
      .filter((m) => !cevaplar.includes(m))
      .map((metin) => ({ metin, kosul: sonucMu(metin) ? ("sonuc" as const) : null }));
    if (g.yanYana) {
      const kapsanan = new Set(
        uygulama ? [] : cizimler.flatMap((c) => kapsananMaddeler(s.maddeler, c)),
      );
      maddeler = maddeler.filter((m) => !kapsanan.has(s.maddeler.indexOf(m.metin)));
    }
    maddeler = [
      ...maddeler.filter((m) => m.kosul === null),
      ...maddeler.filter((m) => m.kosul !== null),
    ];
  }

  maddeler.push(...ekGorev.map(yalinMadde));

  const ipuclari = uygulama ? [...new Set(cizimler.map(ipucuMetni))] : [];
  // Two sets that differ only in being odd or even get both rules in one sentence.
  const ipucu =
    ipuclari.length === 0
      ? null
      : ipuclari.length === 1
        ? (ipuclari[0] ?? null)
        : "Ortalama: topla, veri adedine böl. Ortanca: sırala, ortadakine bak; ortada iki değer varsa ortalamasını al.";
  const alan: Kutu = {
    ...KUTULAR.govde,
    ...(ipucu || cevaplar.length > 0 ? { h: KUTULAR.serit.y - 12 - KUTULAR.govde.y } : {}),
  };
  const r = govde(s, maddeler, cizimler, akis, g.secenek, g.motifler, alan, g.yanYana);
  // When the text leaves no room for the drawing nothing is left out of it either.
  const gosterilen = r.sigmadi ? [] : r.ikinciSigmadi ? cizimler.slice(0, 1) : cizimler;
  const tam = r.sigmadi
    ? govde(
        s,
        [...s.maddeler.filter((m) => !cevaplar.includes(m)), ...ekGorev].map(yalinMadde),
        [],
        [],
        g.secenek,
        [],
        {
          ...KUTULAR.govde,
          ...(cevaplar.length > 0 ? { h: KUTULAR.serit.y - 12 - KUTULAR.govde.y } : {}),
        },
      )
    : r;
  const cizimCevabi = gosterilen.some(
    (c) =>
      (sahneMi(c) && sahneTanimi(c).cevap(c, g.secenek.siralat) !== null) ||
      c.tur === "sayi_dagilimi" ||
      (c.tur === "kesir" && (g.secenek.boyat || g.secenek.adSor === true || karsilastirilir(c))) ||
      (g.secenek.siralat && (c.tur === "zaman" || c.tur === "akis" || c.tur === "sayi_dogrusu")),
  );
  return {
    ...ortak,
    ...baslik,
    bolgeler: tam.bolgeler,
    maddeler: r.sigmadi
      ? [...s.maddeler.filter((m) => !cevaplar.includes(m)), ...ekGorev]
      : maddeler.map((m) => m.metin),
    maddePunto: tam.punto,
    cizim: gosterilen[0] ?? null,
    cizimler: gosterilen,
    ipucu: r.sigmadi ? null : ipucu,
    cevaplar: acilanCevap(cevaplar, hamCizimler),
    cevapVar: uygulama && (cizimCevabi || cevaplar.length > 0),
    cizimSigmadi: r.sigmadi || r.ikinciSigmadi === true,
    kucukMetin: tam.punto < RAHAT_PUNTO,
  };
}

/** The state a slide is shown in when nobody clicks: the preview, the print and the file. */
export function varsayilanDurum(d: Pick<SlaytDuzeni, "tur">): CizimDurumu {
  // The opening slide asks: nothing on it is solved, not even in the file.
  return d.tur === "uygulama" ? SORULAN : d.tur === "giris" ? GIRIS : COZULMUS;
}

/** The slide's own wishes on top of a state. */
export const durumla = (durum: CizimDurumu, secenek: CizimSecenegi): CizimDurumu => ({
  ...durum,
  ...secenek,
});

export function maddeAcik(m: SlaytMaddesi, d: CizimDurumu): boolean {
  if (m.kosul === null) return true;
  return m.kosul === "sirali" ? d.sirali || d.ortanca : d[m.kosul];
}
