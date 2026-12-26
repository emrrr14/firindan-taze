import { COZULMUS, SORULAN, type CizimDurumu } from "./cizim-durum";
import { ipucuMetni, kesirKarsilastir } from "./cizim-hesap";
import type { Cizim } from "./cizim-schema";
import {
  cevapMaddesi,
  cizimYeri,
  kapsananMaddeler,
  maddeAyniniSoyler,
  maddeKosulu,
  slaytGorseli,
  type CizimSecenegi,
  type MaddeKosulu,
} from "./gorsel-cozum";
import { motifBul, type MotifAdi } from "./gorsel-motif";
import { baslikEni, listeOlcusu, listeSigar, satirlaraBol, sigdir } from "./metin-olcu";
import type { Slayt } from "./plan-schema";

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
  | { t: "cizim"; kutu: Kutu; cizim: Cizim; secenek: CizimSecenegi }
  | { t: "motif"; kutu: Kutu; adlar: MotifAdi[] }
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
  baslik: { x: KENAR, y: 28, w: TAM_EN, h: 98 },
  govde: { x: KENAR, y: 138, w: TAM_EN, h: 376 },
  /** The hint and the answers of a practice slide open here. */
  serit: { x: KENAR, y: 462, w: 800, h: 62 },
  /** The last slide: the exit question on a panel. */
  panel: { x: KENAR, y: 346, w: TAM_EN, h: 164 },
} as const;

const METIN_ADIMLARI = [
  44, 42, 40, 38, 36, 34, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14, 12,
] as const;
/** Below this (about 17 pt) the back row strains; the teacher is told. */
const RAHAT_PUNTO = 24;
const EN_AZ_CIZIMLI = 16;

/** Titles made here for the drawing's data; the slide's own title says it better. */
const GENEL_ADLAR = new Set([
  "Veri grubu",
  "Karşılaştırma",
  "Adımlar",
  "Zaman çizelgesi",
  "Kesir modeli",
  "Sayı doğrusu",
]);

const ayni = (a: string, b: string) =>
  a.trim().toLocaleLowerCase("tr") === b.trim().toLocaleLowerCase("tr");

const adsiz = (c: Cizim, s: Slayt): Cizim =>
  GENEL_ADLAR.has(c.baslik) || ayni(c.baslik, s.baslik) ? { ...c, baslik: "" } : c;

/** The marker and its gap take 1,1 em of the line. */
const maddePayi = (isaretli: boolean, punto: number) => (isaretli ? punto * 1.1 : 0);

function metinBoyu(maddeler: string[], punto: number, en: number, isaretli: boolean): number {
  const ic = en - maddePayi(isaretli, punto) - 4;
  const satir = maddeler.reduce((t, m) => t + satirlaraBol(m, punto, ic).length, 0);
  return satir * punto * 1.3 + Math.max(0, maddeler.length - 1) * punto * 0.5;
}

/** The least height at which this drawing still reads from the back, at full width. */
function enAzBoy(c: Cizim): number {
  switch (c.tur) {
    case "sayi_dagilimi":
      return 252;
    case "karsilastirma":
      return c.satirlar.length === 1 ? 240 : 62 + c.satirlar.length * 78;
    case "akis":
      return c.dongu ? 288 : 226;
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
): { metin: { kutu: Kutu; punto: number } | null; cizim: Kutu } | null {
  if (maddeler.length === 0) return { metin: null, cizim: alan };
  const isaretli = maddeler.length > 2;
  const ustte = (punto: number) => {
    const h = metinBoyu(maddeler, punto, alan.w, isaretli);
    const kalan = alan.h - h - 14;
    return kalan >= enAzBoy(c)
      ? {
          metin: { kutu: { ...alan, h: h + 4 }, punto },
          cizim: { ...alan, y: alan.y + h + 14, h: kalan },
        }
      : null;
  };
  const yanda = (punto: number) => {
    const w = 330;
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
  return (
    dene(ustte, 38, 28) ??
    dene(yanda, 34, RAHAT_PUNTO) ??
    dene(ustte, 26, 22) ??
    dene(yanda, 22, EN_AZ_CIZIMLI)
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

type Govde = { bolgeler: Bolge[]; punto: number; sigmadi: boolean };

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

/** The middle slides: text with one drawing, two question-and-data rows, a scene or text. */
function govde(
  s: Slayt,
  maddeler: SlaytMaddesi[],
  cizimler: Cizim[],
  akis: Akis,
  secenek: CizimSecenegi,
  motifler: MotifAdi[],
  alan: Kutu,
): Govde {
  const metinler = maddeler.map((m) => m.metin);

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
    const y = yerlestir(metinler, tek, alan);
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
function giris(s: Slayt, motifler: MotifAdi[]) {
  const sahneli = motifler.length > 0;
  const w = sahneli ? 500 : TAM_EN;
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
      maddePunto: listeOlcusu(s.maddeler, olcu, METIN_ADIMLARI.slice(6)),
    };
  };
  let secim = dene(72);
  for (let p = 68; p >= 48 && secim.maddePunto < 28; p -= 4) {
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
  if (sahneli) {
    bolgeler.push({ t: "motif", kutu: { x: 592, y: 96, w: 372, h: 372 }, adlar: motifler });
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

const bellek = new WeakMap<Slayt, Map<number, SlaytDuzeni>>();

export function slaytDuzeni(s: Slayt, sira: number): SlaytDuzeni {
  let m = bellek.get(s);
  if (!m) bellek.set(s, (m = new Map()));
  let d = m.get(sira);
  if (!d) m.set(sira, (d = duzenle(s, sira)));
  return d;
}

function duzenle(s: Slayt, sira: number): SlaytDuzeni {
  const tur = TURLER[sira] ?? "kavram";
  const g = slaytGorseli(s, sira);
  const ortak = {
    tur,
    baslik: s.baslik,
    cikisSorusu: null,
    cikisPunto: 0,
    cizim: null,
    cizimler: [],
    cevapsiz: tur === "uygulama",
    ipucu: null,
    cevaplar: [],
    cevapVar: false,
    cizimSigmadi: false,
  };

  if (tur === "giris") {
    const r = giris(s, g.motifler);
    return {
      ...ortak,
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
      54,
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
    const r = ozet(maddeler, cikisSorusu !== null);
    return {
      ...ortak,
      ...baslik,
      bolgeler: r.bolgeler,
      maddeler,
      maddePunto: r.punto,
      cikisSorusu,
      cikisPunto:
        cikisSorusu === null
          ? 0
          : sigdir(cikisSorusu, { en: TAM_EN - 70, boy: KUTULAR.panel.h - 62 }, 40, 14, 1.25).punto,
      kucukMetin: r.punto < 20,
    };
  }

  const uygulama = tur === "uygulama";
  const hamCizimler = g.cizimler.map((c) => c.cizim);
  const cevaplar = uygulama ? s.maddeler.filter((m) => cevapMaddesi(m, hamCizimler)) : [];
  let cizimler = g.cizimler.map((c) => adsiz(c.cizim, s));
  const akis =
    cizimler.length > 1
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
    const kapsanan = new Set(uygulama ? [] : kapsananMaddeler(s.maddeler, ilk));
    const kosullu = s.maddeler.map((metin, i) => ({
      metin,
      kosul: uygulama ? null : maddeKosulu(metin, ilk),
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
    maddeler = s.maddeler.filter((m) => !cevaplar.includes(m)).map(yalinMadde);
  }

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
  const r = govde(s, maddeler, cizimler, akis, g.secenek, g.motifler, alan);
  // When the text leaves no room for the drawing nothing is left out of it either.
  const gosterilen = r.sigmadi ? [] : cizimler;
  const tam = r.sigmadi
    ? govde(
        s,
        s.maddeler.filter((m) => !cevaplar.includes(m)).map(yalinMadde),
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
      c.tur === "sayi_dagilimi" ||
      (c.tur === "kesir" && (g.secenek.boyat || kesirKarsilastir(c.kesirler) !== null)) ||
      (g.secenek.siralat && (c.tur === "zaman" || c.tur === "akis" || c.tur === "sayi_dogrusu")),
  );
  return {
    ...ortak,
    ...baslik,
    bolgeler: tam.bolgeler,
    maddeler: r.sigmadi
      ? s.maddeler.filter((m) => !cevaplar.includes(m))
      : maddeler.map((m) => m.metin),
    maddePunto: tam.punto,
    cizim: gosterilen[0] ?? null,
    cizimler: gosterilen,
    ipucu: r.sigmadi ? null : ipucu,
    cevaplar,
    cevapVar: uygulama && (cizimCevabi || cevaplar.length > 0),
    cizimSigmadi: r.sigmadi,
    kucukMetin: tam.punto < RAHAT_PUNTO,
  };
}

/** The state a slide is shown in when nobody clicks: the preview, the print and the file. */
export function varsayilanDurum(d: Pick<SlaytDuzeni, "tur">): CizimDurumu {
  return d.tur === "uygulama" ? SORULAN : COZULMUS;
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
