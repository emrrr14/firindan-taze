import { simgesi } from "./cizim-ortak";
import { istatistik, sayiYaz } from "./cizim-hesap";
import type { CizimDurumu } from "./cizim-durum";
import { CIZIM_ADLARI, type Cizim, type CizimTuru, type Simge } from "./cizim-schema";
import { motifBul, motifMetni, motifSozu, type MotifAdi } from "./gorsel-motif";
import { sayiGruplari, sayiOku, type SayiGrubu } from "./ifade-denetimi";
import {
  durumAnlatir,
  hareketAnlatir,
  ingilizceYerler,
  konumEtiketi,
  oneriyiOku,
  type Okunan,
} from "./oneri-oku";
import { kesirOku, soylenenSayilar, nesneOku } from "./oneri-sozluk";
import type { Slayt } from "./plan-schema";

// One answer to "what does the class see on this slide?", for the preview, the presentation and
// the PowerPoint file. The suggestion (`gorsel`) says what kind of picture is wanted; the values
// always come from the slide's own lines or from its checked drawing data (`cizim`). Nothing is
// invented: what cannot be read with confidence becomes no drawing, and the teacher is told why.

export type GorselKaynagi =
  /** The teacher edited the drawing: it is kept as it is. */
  | "elle"
  /** The drawing data that came with the plan, checked against the text. */
  | "plan"
  /** Made here from the suggestion and the lines. */
  | "metin"
  | "yok"
  /** The teacher took the picture off. */
  | "kapali"
  /** An older record says "no drawing" without saying who decided that. */
  | "belirsiz";

export type Celiski = {
  /** Values only the drawing has, and only the text has. */
  cizimde: number[];
  metinde: number[];
  birim: { cizimde: string; metinde: string } | null;
};

export type CozulenCizim = {
  cizim: Cizim;
  /** The line the data came from, when one line holds it. */
  madde: number | null;
};

/** How the slide wants its drawing: round wholes, an order to find, parts to shade. */
export type CizimSecenegi = Pick<CizimDurumu, "daire" | "siralat" | "boyat" | "adSor">;

export type SlaytGorseli = {
  cizimler: CozulenCizim[];
  secenek: CizimSecenegi;
  /** With two sets: the drawings each line is about, null for all of them. */
  baglar: (number[] | null)[];
  /** Things to draw when there is no data to draw: a book and a clock for reading time. */
  motifler: MotifAdi[];
  kaynak: GorselKaynagi;
  celiski: Celiski | null;
  /** Two different pictures of the same lesson, side by side ("pizza modeli ile sayı doğrusu"). */
  yanYana: boolean;
  /** What the suggestion asked for and the slide does not show, each as a sentence. */
  eksikler: string[];
  /** The plan's own drawing gave way to the one the suggestion asks for. */
  degisen: CizimTuru | null;
  /** A schematic picture of something the class has to imagine larger, rounder, further away. */
  sema: boolean;
};

const kucult = (m: string) => m.toLocaleLowerCase("tr");
const imza = (l: readonly number[]) => [...l].sort((a, b) => a - b).join(";");

/** Every slide can carry a drawing; the first and the last keep their question in front. */
export const cizimYeri = (sira: number): boolean => sira >= 0 && sira <= 4;
/** The three middle slides also turn numbers of their lines into a drawing by themselves. */
export const ortaSlayt = (sira: number): boolean => sira >= 1 && sira <= 3;

// ---- Sets of numbers ----

export type VeriGrubu = SayiGrubu & { madde: number };

/** `kucuk` holds nothing that `buyuk` does not, counting repeats. */
function icinde(kucuk: number[], buyuk: number[]): boolean {
  const kalan = [...buyuk];
  return kucuk.every((d) => {
    const i = kalan.indexOf(d);
    if (i === -1) return false;
    kalan.splice(i, 1);
    return true;
  });
}

/**
 * The different sets of numbers in the lines, in order. The sorted repeat of a set is the same
 * set, and so is a short piece of it ("ortadaki 8, 10, 12").
 */
export function veriGruplari(maddeler: string[]): VeriGrubu[] {
  const gruplar: VeriGrubu[] = [];
  maddeler.forEach((m, madde) => {
    for (const g of sayiGruplari(m)) {
      if (g.degerler.length > 12) continue;
      const ayni = gruplar.some(
        (x) =>
          imza(x.degerler) === imza(g.degerler) ||
          (g.degerler.length === 3 && x.degerler.length > 3 && icinde(g.degerler, x.degerler)),
      );
      // Years are dates, not data.
      const yil = !g.birim && g.degerler.every((d) => Number.isInteger(d) && d > 1000 && d < 2101);
      if (!ayni && !yil) gruplar.push({ ...g, madde });
    }
  });
  return gruplar;
}

/** "1. grup: 7, 9…" is called "1. grup"; a longer opening is not a name. */
function grupAdi(madde: string, bas: number): string | null {
  const once = madde.slice(0, bas).trim();
  const m = /^(.{2,24}):$/u.exec(once);
  return m?.[1]?.trim() ?? null;
}

const metinleri = (s: Slayt) => [s.baslik, ...s.maddeler].join("\n");

/** "hangi grupta", "iki grubu da", "gruplar": a question about all the sets together. */
const HEPSINE =
  /(?<!\p{L})(?:(?:her\s+)?iki|hangi|bütün|tüm)\s+(?:veri\s+|sayı\s+)?gru[pb]|(?<!\p{L})gruplar/u;
/** "2. grubun", "ilk grupta": a set called by its place. */
const SIRASIYLA =
  /(?<!\p{L})(?:(\d)\.|(ilk|birinci)|(ikinci))\s+(?:veri\s+|sayı\s+)?(?:gru[pb]|liste|dizi)/u;
/** "aynı sayıların", "bu verilerin", "bu grubun", "bunların", or a bare "Ortancası kaç?". */
const ONCEKINE =
  /(?<!\p{L})(?:aynı|bu|şu|yukarıdaki|önceki)\s+(?:\p{L}+\s+)?(?:sayı|veri|gru[pb]|değer|süre|liste|dizi|küme|puan|ölçüm)|(?<!\p{L})(?:bunlar|bunun|onlar)|^\s*(?:peki,?\s+)?(?:aritmetik\s+)?(?:ortancası|ortalaması)/u;

/**
 * Which sets of numbers each line is about, as places in `veriMaddeleri` (the line that holds
 * each set). Null: no particular set, so the line is about all of them.
 */
export function soruBaglari(
  maddeler: string[],
  veriMaddeleri: (number | null)[],
): (number[] | null)[] {
  let son: number[] | null = null;
  return maddeler.map((m, i) => {
    const kendi = veriMaddeleri.flatMap((v, k) => (v === i ? [k] : []));
    if (kendi.length > 0) return (son = kendi);
    const metin = kucult(m);
    if (HEPSINE.test(metin)) return null;
    const ad = SIRASIYLA.exec(metin);
    if (ad) {
      const k = ad[1] ? Number(ad[1]) - 1 : ad[2] ? 0 : 1;
      return veriMaddeleri[k] === undefined ? null : (son = [k]);
    }
    return ONCEKINE.test(metin) ? son : null;
  });
}

/** What is asked about the set at place `k`; the whole slide when its lines do not say. */
function sorulan(s: Slayt, veriMaddeleri: (number | null)[], k: number) {
  const baglar = soruBaglari(s.maddeler, veriMaddeleri);
  const kendi = kucult(s.maddeler.filter((_, i) => baglar[i]?.includes(k) ?? true).join("\n"));
  const kapsam = /ortalama|ortanca/u.test(kendi)
    ? kendi
    : kucult([metinleri(s), s.gorsel].join("\n"));
  return { ortalama: /ortalama/u.test(kapsam), ortanca: /ortanca/u.test(kapsam) };
}

function dagilim(s: Slayt, gruplar: VeriGrubu[]): Cizim[] {
  const cok = gruplar.length > 1;
  const yerler = gruplar.map((g) => (g.madde < 0 ? null : g.madde));
  return gruplar.map((g, k) => ({
    tur: "sayi_dagilimi",
    baslik: grupAdi(s.maddeler[g.madde] ?? "", g.bas) ?? (cok ? `${k + 1}. grup` : "Veri grubu"),
    birim: g.birim || ortakBirim(s),
    degerler: g.degerler,
    ...sorulan(s, yerler, k),
  }));
}

const BIRIM_ADI =
  /\d\s*(dakika|dk|saniye|sn|saat|sayfa|puan|kg|gram|cm|km|metre|lira|litre|derece|°C)(?![\p{L}])/gu;
/** The one unit a slide uses, or nothing when it uses several. */
function ortakBirim(s: Slayt): string {
  const metin = [...s.maddeler, s.baslik].join("\n");
  const adlar = new Set([...metin.matchAll(BIRIM_ADI)].map((m) => birimYaz(m[1] ?? "")));
  const cinsinden = /(dakika|saat|sayfa|metre|kilogram|gram|lira|litre)\s+cinsinden/u.exec(
    kucult(metin),
  );
  if (cinsinden?.[1]) return cinsinden[1];
  return adlar.size === 1 ? ([...adlar][0] ?? "") : "";
}
const birimYaz = (b: string) => ({ dk: "dakika", sn: "saniye" })[b] ?? b;

// ---- Fractions ----

type Kesir = { pay: number; payda: number };

export const kesirleri = (metin: string): Kesir[] => kesirOku(metin).kesirler;

// ---- Categories, steps, dates, comparisons ----

/** "Elma: 5, armut: 8 ve muz: 3" or one pair on each line. */
function kategoriler(maddeler: string[]): {
  ogeler: { ad: string; deger: number }[];
  birim: string;
} {
  const oku = (parcalar: string[]) => {
    const ogeler: { ad: string; deger: number }[] = [];
    const birimler = new Set<string>();
    for (const p of parcalar) {
      const m =
        /^(\p{L}[\p{L}\p{M} ]{0,22}?)\s*(?::|=|\s)\s*(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s*(\p{L}{1,10}|%|°C)?[.]?$/u.exec(
          p.trim(),
        );
      if (!m) return null;
      ogeler.push({ ad: ilkBuyuk(m[1] ?? ""), deger: sayiOku(m[2] ?? "") });
      birimler.add(birimYaz(m[3] ?? ""));
    }
    return ogeler.length >= 2 && ogeler.length <= 6 && birimler.size === 1
      ? { ogeler, birim: [...birimler][0] ?? "" }
      : null;
  };
  for (const m of maddeler) {
    const r = oku(m.replace(/[.]$/, "").split(/[;,](?!\d)\s*|\s+ve\s+/u));
    if (r) return r;
  }
  return oku(maddeler.filter((m) => /\d/.test(m))) ?? { ogeler: [], birim: "" };
}

const ilkBuyuk = (m: string) => m.charAt(0).toLocaleUpperCase("tr") + m.slice(1);

const temizAd = (m: string) =>
  ilkBuyuk(
    m
      .trim()
      .replace(/^\d+[.)]\s*/, "")
      .replace(/[.;,]$/, "")
      .trim(),
  );

const SURECE_DAIR = /döngü|akış|süreç|aşama|basamak|adım|oklu|oklar|neden.{0,4}sonuç|şema|yolculu/u;

/** Steps written with arrows, as a numbered run of lines, or as a list of processes. */
function adimlar(s: Slayt): { adlar: string[]; madde: number | null } | null {
  const kaynaklar: [string, number | null][] = [
    ...s.maddeler.map((m, i): [string, number | null] => [m, i]),
    [s.gorsel, null],
  ];
  const uygun = (adlar: string[]) =>
    adlar.length >= 3 && adlar.length <= 5 && adlar.every((a) => a.length > 1 && a.length <= 48);
  for (const [metin, madde] of kaynaklar) {
    const adlar = metin
      .split(/\s*(?:→|➔|⟶|->|=>)\s*/u)
      .map((a) => temizAd(a.replace(/^.{0,40}:\s*/u, (x) => (x.length > 30 ? x : ""))));
    if (uygun(adlar)) return { adlar, madde };
  }
  const oneri = kucult(s.gorsel);
  if (!SURECE_DAIR.test(oneri) && !SURECE_DAIR.test(kucult(s.baslik))) return null;
  const sirali = s.maddeler.filter((m) => /^\s*\d+[.)]\s+\p{L}/u.test(m));
  if (sirali.length >= 3 && uygun(sirali.map(temizAd))) {
    return { adlar: sirali.map(temizAd), madde: null };
  }
  // "Buharlaşma, yoğuşma, yağış ve birikme …": single process nouns, one after another.
  for (const [metin, madde] of kaynaklar) {
    const m =
      /(?:^|[\s:(])((?:\p{L}{4,}(?:\s\p{L}{4,})?,\s+){1,3}\p{L}{4,}(?:\s\p{L}{4,})?\s+ve\s+\p{L}{4,})/u.exec(
        metin,
      );
    const adlar = (m?.[1] ?? "")
      .split(/,\s+|\s+ve\s+/u)
      .map((a) => temizAd(a.replace(/(?<=\p{L}m[ae])n[iı]n$/u, "")));
    if (uygun(adlar) && adlar.every((a) => /(?:ma|me|ış|iş|uş|üş|im|ım|um|üm)$/u.test(a))) {
      return { adlar, madde };
    }
  }
  return null;
}

const ENERJI: [RegExp, string, Simge][] = [
  [/potansiyel/u, "Potansiyel enerji", "yukseklik"],
  [/kinetik|hareket enerji/u, "Kinetik enerji", "hareket"],
  [/kimyasal/u, "Kimyasal enerji", "yok"],
  [/elektrik/u, "Elektrik enerjisi", "elektrik"],
  [/(?<!\p{L})ısı(?!n|t)/u, "Isı", "isi"],
  [/(?<!\p{L})ses(?:e|in|i)?(?!\p{L})/u, "Ses", "ses"],
  [/ışığ|ışık/u, "Işık", "isik"],
];

/**
 * "… potansiyel enerjisi vardır. Düşerken kinetik enerjiye dönüşür. … ısı ve sese dönüşür.":
 * the chain a text tells in its own order. A line that does not fit the chain ends the attempt.
 */
function donusumler(s: Slayt): Cizim | null {
  if (!/enerji/u.test(kucult(metinleri(s))) || !/ok|akış|dönüş|şema/u.test(kucult(s.gorsel))) {
    return null;
  }
  const zincir: { ad: string; simge: Simge }[] = [];
  const gecen = new Set<string>();
  for (const m of s.maddeler) {
    const k = kucult(m);
    if (/\?/.test(k)) continue;
    const yeni = ENERJI.filter(([r, ad]) => r.test(k) && !gecen.has(ad));
    if (yeni.length === 0) continue;
    if (zincir.length > 0 && !/dönüş/u.test(k)) return null;
    // One sentence naming source and target has its own grammar; it is not guessed here.
    if (yeni.length > 2 || (zincir.length === 0 && yeni.length !== 1)) return null;
    for (const [, ad] of yeni) gecen.add(ad);
    zincir.push({
      ad: ilkBuyuk(kucult(yeni.map(([, ad]) => ad).join(" ve "))),
      simge: yeni[0]?.[2] ?? "yok",
    });
  }
  return zincir.length >= 3 && zincir.length <= 5
    ? { tur: "akis", baslik: "Adımlar", dongu: false, adimlar: zincir }
    : null;
}

const TARIH =
  /^((?:MÖ|MS)\s?\d{1,4}|(?:\d{1,2}\s)?(?:(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s)?\d{3,4}|\d{1,2}\. yüzyıl)\s*(?::|[-–—]|['’][dt][ea]\b|\syılında\b)\s*(.+)$/u;
const yili = (z: string) => {
  const y = /(\d{1,4})(?!.*\d)/.exec(z);
  const n = Number(y?.[1] ?? NaN) * (/yüzyıl/u.test(z) ? 100 : 1);
  return z.startsWith("MÖ") ? -n : n;
};

function olaylar(maddeler: string[]): { zaman: string; olay: string }[] {
  const bulunan = maddeler.flatMap((m) => {
    const r = TARIH.exec(m.trim());
    const olay = (r?.[2] ?? "").trim();
    return r?.[1] && olay.length > 0 && olay.length <= 90
      ? [{ zaman: r[1].trim(), olay: ilkBuyuk(olay) }]
      : [];
  });
  return bulunan.length >= 2 && bulunan.length <= 5
    ? bulunan.sort((a, b) => yili(a.zaman) - yili(b.zaman))
    : [];
}

/**
 * A slide that explains the mean and the median, in the teacher's own sentences: one for each.
 * The rule for an even count is drawn, so its line is covered.
 */
function olculer(s: Slayt): Cizim | null {
  if (!/ortalama/u.test(kucult(metinleri(s))) || !/ortanca/u.test(kucult(metinleri(s)))) {
    return null;
  }
  const bul = (ilk: RegExp, sonra: RegExp, degil: RegExp) => {
    const uygun = s.maddeler.filter((m) => !/\d|\?/.test(m) && !degil.test(kucult(m)));
    return (
      uygun.find((m) => ilk.test(kucult(m))) ?? uygun.find((m) => sonra.test(kucult(m))) ?? null
    );
  };
  const sol = bul(/^(?:aritmetik )?ortalama/u, /topla/u, /ortanca|çift/u);
  const sag = bul(/^ortanca/u, /sırala|ortadaki/u, /ortalama|çift/u);
  if (!sol || !sag || sol === sag || sol.length > 120 || sag.length > 120) return null;
  const sade = (m: string) =>
    ilkBuyuk(m.replace(/^(?:aritmetik ortalama|ortalama|ortanca)[,:]\s+/iu, ""));
  return {
    tur: "karsilastirma",
    baslik: "Karşılaştırma",
    sol: /aritmetik/u.test(kucult(metinleri(s))) ? "Aritmetik ortalama" : "Ortalama",
    sag: "Ortanca",
    satirlar: [{ ozellik: "Açıklama", sol: sade(sol), sag: sade(sag) }],
  };
}

/** "Kongre: …" or "Ortanca, sıralı verinin …dır.": a term and what is said about it. */
function tanimi(m: string): { ad: string; aciklama: string } | null {
  const r =
    /^([^:]{2,40}):\s+(\S.*)$/u.exec(m.trim()) ??
    /^(\p{Lu}[\p{L} ]{2,30}),\s+(\S.{8,}(?:[dt][ıiuü]r|bulunur|denir|gösterir)\.?)$/u.exec(
      m.trim(),
    );
  const ad = r?.[1]?.trim() ?? "";
  const aciklama = r?.[2]?.trim() ?? "";
  if (!ad || !aciklama || /\d/.test(ad) || aciklama.length > 80) return null;
  return { ad, aciklama: ilkBuyuk(aciklama) };
}

const KARSILASTIRMAYA_DAIR =
  /karşılaştır|yan yana|iki (?:alan|sütun|kart|bölüm|kutu|parça)|tablo|fark|birleş/u;

function karsilastirma(s: Slayt): Cizim | null {
  const hepsi = s.maddeler.map(tanimi).filter((t) => t !== null);
  // A third line may speak of both; the two that the suggestion or the title names count.
  const adi = kucult(`${s.gorsel}\n${s.baslik}`);
  const anilan = hepsi.filter((t) => adi.includes(kucult(t.ad).slice(0, 12)));
  const tanimlar = hepsi.length > 2 && anilan.length === 2 ? anilan : hepsi;
  const [sol, sag] = tanimlar;
  if (tanimlar.length !== 2 || !sol || !sag || kucult(sol.ad) === kucult(sag.ad)) return null;
  const istenen =
    KARSILASTIRMAYA_DAIR.test(kucult(s.gorsel)) || /\s(?:ve|ile|mı|mi|mu|mü)\s/u.test(s.baslik);
  if (!istenen) return null;
  return {
    tur: "karsilastirma",
    baslik: "Karşılaştırma",
    sol: sol.ad,
    sag: sag.ad,
    satirlar: [{ ozellik: "Açıklama", sol: sol.aciklama, sag: sag.aciklama }],
  };
}

// ---- From the suggestion and the lines to a drawing ----

const VERIYE_DAIR = /kart|veri|tablo|liste|sayı|grup|sırala|dağılım/u;

/** The older kinds a suggestion names outright, and the words that name them. */
const BICIMLER: [CizimTuru, RegExp][] = [
  ["zaman", /zaman (?:çizelge|şerid|şerit|çizgi)|tarih (?:şerid|şerit|çizelge)|kronoloji/u],
  ["sutun", /sütun graf|çubuk graf|grafi[kğ]/u],
  ["akis", /döngü|akış|süreç|aşama|basamak|oklu|oklarla/u],
  ["karsilastirma", /karşılaştır|(?:iki|2) (?:alan|sütun|bölüm|kutulu|parçalı)/u],
  ["sayi_dagilimi", /veri grub|sayı kart|yazılı .{0,12}kart/u],
];
/** The kinds the suggestion names, in the order it names them. */
const adiGecen = (oneri: string): CizimTuru[] =>
  BICIMLER.map(([tur, r]) => ({ tur, yer: oneri.search(r) }))
    .filter((x) => x.yer !== -1)
    .sort((a, b) => a.yer - b.yer)
    .map((x) => x.tur);

/** Said to be a cycle, or the water cycle's own stages up to the water gathering again. */
function donguMu(s: Slayt, adlar: string[]): boolean {
  const l = kucult(adlar.join(" "));
  return (
    /döngü/u.test(kucult(`${s.gorsel}\n${metinleri(s)}`)) ||
    (/buhar/u.test(l) && /yağ/u.test(l) && /birik/u.test(l))
  );
}

/** "Neden: …" and "Sonuç: …" lines under a suggestion about cause and effect. */
function nedenSonuc(s: Slayt): Cizim | null {
  if (!/neden.{0,4}sonuç/u.test(kucult(s.gorsel))) return null;
  const l = s.maddeler.flatMap((m) => {
    const r = /^(Neden|Sonuç)\s*:\s+(\S.{1,79})$/iu.exec(m.trim());
    return r?.[1] && r[2] ? [{ ad: ilkBuyuk(kucult(r[1])), aciklama: r[2] }] : [];
  });
  const sirali = [...l.filter((x) => x.ad === "Neden"), ...l.filter((x) => x.ad === "Sonuç")];
  return l.length >= 2 &&
    l.length <= 5 &&
    l.length === s.maddeler.filter((m) => !/\?/.test(m)).length
    ? {
        tur: "akis",
        baslik: "Neden ve sonuç",
        dongu: false,
        adimlar: sirali.map((x) => ({ ...x, simge: "yok" as const })),
      }
    : null;
}

/** One named kind from the slide's own lines. */
function bicimdenCiz(s: Slayt, tur: CizimTuru): Cizim | null {
  if (tur === "zaman") {
    const o = olaylar(s.maddeler);
    return o.length > 0 ? { tur, baslik: "Zaman çizelgesi", olaylar: o } : null;
  }
  if (tur === "sutun") {
    const k = kategoriler(s.maddeler);
    return k.ogeler.length > 0
      ? { tur, baslik: "Karşılaştırma", birim: k.birim, ogeler: k.ogeler }
      : null;
  }
  if (tur === "akis") {
    const nedenli = nedenSonuc(s);
    if (nedenli) return nedenli;
    const a = adimlar(s);
    return a
      ? {
          tur,
          baslik: "Adımlar",
          dongu: donguMu(s, a.adlar),
          adimlar: a.adlar.map((ad) => ({ ad, simge: simgesi(ad) })),
        }
      : null;
  }
  return null;
}

function metindenCiz(s: Slayt): CozulenCizim[] {
  const oneri = kucult(s.gorsel);
  const metin = kucult(metinleri(s));
  const tek = (cizim: Cizim, madde: number | null = null) => [{ cizim, madde }];

  const o = olaylar(s.maddeler);
  if (o.length > 0) return tek({ tur: "zaman", baslik: "Zaman çizelgesi", olaylar: o });

  let gruplar = veriGruplari(s.maddeler);
  // Only the suggestion holds the numbers: they are the picture's own data.
  if (gruplar.length === 0) {
    gruplar = veriGruplari([s.gorsel]).map((g) => ({ ...g, madde: -1 }));
  }
  const ilk = gruplar[0];
  if (ilk && /sayı doğru/u.test(oneri) && gruplar.length === 1) {
    const degerler = [...new Set(ilk.degerler)].slice(0, 8);
    if (degerler.length >= 2) {
      return tek(
        {
          tur: "sayi_dogrusu",
          baslik: "Sayı doğrusu",
          birim: ilk.birim || ortakBirim(s),
          degerler,
        },
        ilk.madde < 0 ? null : ilk.madde,
      );
    }
  }
  if (
    ilk &&
    (VERIYE_DAIR.test(oneri) || /ortalama|ortanca|sırala|veri|açıklık|tepe değer/u.test(metin))
  ) {
    const iki = gruplar.slice(0, 2);
    return dagilim(s, iki).map((cizim, i) => {
      const madde = iki[i]?.madde ?? -1;
      return { cizim, madde: madde < 0 ? null : madde };
    });
  }

  const k = kesirleri([...s.maddeler, s.baslik].join("\n"));
  const kesirKaynagi = k.length > 0 ? k : kesirleri(s.gorsel);
  if (
    kesirKaynagi.length > 0 &&
    /kesir|pizza|pasta|dilim|eş parça|eşit parça|bütün|pay(?:da)?\b/u.test(`${oneri}\n${metin}`)
  ) {
    return tek({ tur: "kesir", baslik: "Kesir modeli", kesirler: kesirKaynagi.slice(0, 4) });
  }

  if (/sütun graf|grafi|çubuk/u.test(oneri)) {
    const kat = kategoriler(s.maddeler);
    if (kat.ogeler.length > 0) {
      return tek({ tur: "sutun", baslik: "Karşılaştırma", birim: kat.birim, ogeler: kat.ogeler });
    }
  }

  const nedenli = nedenSonuc(s);
  if (nedenli) return tek(nedenli);
  const a = adimlar(s);
  if (a) {
    return tek(
      {
        tur: "akis",
        baslik: "Adımlar",
        dongu: donguMu(s, a.adlar),
        adimlar: a.adlar.map((ad) => ({ ad, simge: simgesi(ad) })),
      },
      a.madde,
    );
  }

  const c = donusumler(s) ?? olculer(s) ?? karsilastirma(s);
  return c ? tek(c) : [];
}

// ---- The drawing data of the plan against the text ----

function celiskiBul(c: Cizim, s: Slayt): Celiski | null {
  if (c.tur === "sayi_dagilimi") {
    const gruplar = veriGruplari(s.maddeler).filter(
      (g) => g.degerler.length >= 4 || g.degerler.length === c.degerler.length,
    );
    if (gruplar.length === 0) return null;
    const es = gruplar.find((g) => imza(g.degerler) === imza(c.degerler));
    if (es) {
      const metinde = es.birim || ortakBirim(s);
      return metinde && c.birim && birimYaz(kucult(c.birim)) !== metinde
        ? { cizimde: [], metinde: [], birim: { cizimde: c.birim, metinde } }
        : null;
    }
    const yakin = gruplar[0]?.degerler ?? [];
    const fark = (a: number[], b: number[]) => {
      const kalan = [...b];
      return a.filter((d) => {
        const i = kalan.indexOf(d);
        if (i !== -1) kalan.splice(i, 1);
        return i === -1;
      });
    };
    return { cizimde: fark(c.degerler, yakin), metinde: fark(yakin, c.degerler), birim: null };
  }
  if (c.tur === "sutun") {
    // Columns of totals the text never gives are an invented (or given away) result.
    const metinde = [
      ...s.maddeler.join("\n").matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g),
    ];
    const verilen = new Set(metinde.map((m) => sayiOku(m[0])));
    const fazla = c.ogeler.map((o) => o.deger).filter((d) => !verilen.has(d));
    return verilen.size >= 2 && fazla.length > 0
      ? { cizimde: fazla, metinde: [], birim: null }
      : null;
  }
  if (c.tur === "kesir") {
    const k = kesirleri([...s.maddeler, s.baslik].join("\n"));
    const ayni = (x: Kesir) => k.some((y) => y.pay === x.pay && y.payda === x.payda);
    return k.length > 0 && !c.kesirler.some(ayni)
      ? { cizimde: [], metinde: [], birim: null }
      : null;
  }
  return null;
}

/**
 * What a practice slide asks for is calculated even when an older plan's data does not say so:
 * otherwise "Cevabı göster" and the answer key would leave the mean or the median out.
 */
function sorulaniEkle(c: Cizim, s: Slayt, sira: number): Cizim {
  if (c.tur !== "sayi_dagilimi" || sira !== 3) return c;
  const metin = kucult(s.maddeler.join("\n"));
  const ortalama = c.ortalama || /ortalama/u.test(metin);
  const ortanca = c.ortanca || /ortanca/u.test(metin);
  return ortalama === c.ortalama && ortanca === c.ortanca ? c : { ...c, ortalama, ortanca };
}

/** With two sets, what is asked about this one is added; saved data never loses a question. */
function grubaSorulan(c: Cizim, s: Slayt, yerler: (number | null)[], k: number): Cizim {
  if (c.tur !== "sayi_dagilimi") return c;
  const soru = sorulan(s, yerler, k);
  return {
    ...c,
    ortalama: c.ortalama || soru.ortalama,
    ortanca: c.ortanca || soru.ortanca,
  };
}

/**
 * On a practice slide a number line of the given data would show the order the students are
 * asked to find; the same data becomes cards.
 */
function kartaCevir(c: Cizim, s: Slayt): Cizim {
  if (c.tur !== "sayi_dogrusu" || /sayı doğru/u.test(kucult(s.gorsel))) return c;
  const metin = kucult(metinleri(s));
  const g = veriGruplari(s.maddeler).find((x) => imza(x.degerler) === imza(c.degerler));
  if (!g || !/ortalama|ortanca|sırala/u.test(metin)) return c;
  return {
    tur: "sayi_dagilimi",
    baslik: c.baslik,
    birim: c.birim,
    degerler: g.degerler,
    ortalama: /ortalama/u.test(metin),
    ortanca: /ortanca/u.test(metin),
  };
}

/** What the suggestion names; the opening scene may also take it from the question. */
function motifleri(s: Slayt, sira: number): MotifAdi[] {
  const oneriden = motifBul(s.gorsel, sira === 0 ? 3 : 2);
  return oneriden.length > 0 || sira !== 0 ? oneriden : motifBul(s.baslik);
}

/** The answer the drawing would give away in writing, asked on the practice or the last slide. */
function sorulanAd(s: Slayt, sira: number): boolean {
  if (sira !== 3 && sira !== 4) return false;
  const l = sira === 4 ? s.maddeler.slice(-1) : s.maddeler;
  // Fractions that the lines give are not a secret.
  const verilmis = kesirleri(metinleri(s)).length > 0;
  return l
    .map(kucult)
    .some(
      (m) =>
        (/\?|(?:yaz|bul|söyle)\p{L}*[.!]?$/u.test(m) &&
          !verilmis &&
          /hangi kesir(?!\p{L}*\s+(?:en|daha))|kesir\p{L}*\s+(?:kaç|ned|yaz|bul|söyle)|kesirle(?!r)|kaçta kaç|ne kadar\p{L}* (?:kal|boya)/u.test(
            m,
          )) ||
        (sira === 4 && /(?:net|bileşke)\s+kuvvet\p{L}*[^.]*\?/u.test(m)),
    );
}

function secenekleri(s: Slayt, sira: number): CizimSecenegi {
  const metin = kucult(metinleri(s));
  const hepsi = `${metin}\n${kucult(s.gorsel)}`;
  return {
    daire:
      /pizza|pasta(?!\p{L})|turta|daire|(?<!\p{L})kek(?!\p{L})|(?<!zaman )dilim/u.test(hepsi) &&
      !/çubuk|şerit|çikolata/u.test(kucult(s.gorsel)),
    siralat: sira === 3 && /sırala|sıraya|sırasına|yerleştir/u.test(metin),
    boyat: sira === 3 && /model|göster|boya|büyük|küçük|karşılaştır|sırala/u.test(metin),
    ...(sorulanAd(s, sira) ? { adSor: true } : {}),
  };
}

/** The model sometimes fills the note with talk about the form itself; the class never reads it. */
const FORM_DILI =
  /şema|bu alan|alan(?:ı|ına)? (?:boş|doldur|kullan)|json|null|kullanılacaktır|yer tutucu/iu;
const notuAyikla = (c: Cizim): Cizim => {
  const n = c.not ? yalin(c.not) : "";
  const bos = /^(?:yok|not yok|bos|boş|hiçbiri|none|)$/u.test(n);
  // The title once more says nothing new either.
  const tekrar =
    n === yalin(c.baslik) || (c.tur === "karsilastirma" && n === yalin(`${c.sol} ve ${c.sag}`));
  return c.not && (bos || tekrar || FORM_DILI.test(c.not)) ? { ...c, not: null } : c;
};

/** The model's own form of a drawing, put right where it cannot mean what it says. */
function planCizimi(s: Slayt, ders: readonly Slayt[] = DERSSIZ): Cizim | null {
  const c = s.cizim ?? null;
  // "1, 2, 3, 4" as the dates of steps: an order of steps, not a timeline.
  if (
    c?.tur === "zaman" &&
    c.olaylar.every((o, i) => o.zaman.replace(/\D+$/u, "") === `${i + 1}`)
  ) {
    return {
      tur: "akis",
      baslik: c.baslik,
      not: c.not,
      dongu: donguMu(
        s,
        c.olaylar.map((o) => o.olay),
      ),
      adimlar: c.olaylar.map((o) => ({ ad: kirpAd(o.olay), simge: simgesi(o.olay) })),
    };
  }
  // The answer of a sorting task is this order: it goes by the years, whatever the plan wrote.
  if (c?.tur === "zaman" && c.olaylar.every((o) => /\d{3,4}/.test(o.zaman))) {
    const once = ders
      .flatMap((d) => (d !== s && d.cizim?.tur === "zaman" ? d.cizim.olaylar : []))
      .map((o) => yalin(o.olay));
    const sirasi = (o: string) => once.indexOf(yalin(o));
    const olaylar = [...c.olaylar].sort((p, q) => {
      const fark = yili(p.zaman) - yili(q.zaman);
      const [i, j] = [sirasi(p.olay), sirasi(q.olay)];
      return fark !== 0 ? fark : i !== -1 && j !== -1 ? i - j : 0;
    });
    return { ...c, olaylar };
  }
  // "Nesne sayısı 3 | 3", "Amaç doğru yer edatı | doğru yer edatı": rows that compare nothing.
  if (c?.tur === "karsilastirma") {
    const satirlar = c.satirlar.filter(
      (r) => yalin(r.sol) !== yalin(r.sag) || !/sayı|adet|amaç|görev/u.test(kucult(r.ozellik)),
    );
    if (satirlar.length === 0) return null;
    if (satirlar.length < c.satirlar.length) return { ...c, satirlar };
  }
  // The step numbers alone on a number line show nothing of the lesson. A sorting task has them
  // mixed up, so their order says nothing either.
  if (
    c?.tur === "sayi_dogrusu" &&
    !/sayı doğru/u.test(kucult(s.gorsel)) &&
    [...c.degerler].sort((p, q) => p - q).every((d, i) => d === i + 1)
  ) {
    const metinde = new Set(
      [...metinleri(s).matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => sayiOku(m[0])),
    );
    if (!c.degerler.some((d) => metinde.has(d))) return null;
  }
  // A key on the card of "kalan para": the picture is of nothing the slide speaks about.
  if (c?.tur === "kartlar" && c.kartlar.some((k) => k.nesne)) {
    const gecen = [...metinleri(s).split(/[^\p{L}]+/u), ...s.gorsel.split(/[^\p{L}]+/u)];
    const kartta = c.kartlar.flatMap((k) => `${k.ust} ${k.alt ?? ""}`.split(/[^\p{L}]+/u));
    const adlar = new Set([...gecen, ...kartta].filter(Boolean).map((w) => nesneOku(w)));
    return {
      ...c,
      kartlar: c.kartlar.map((k) => (k.nesne && !adlar.has(k.nesne) ? { ...k, nesne: null } : k)),
    };
  }
  // Equal things side by side do not show the motion or the height the suggestion is about.
  if (
    c?.tur === "nesneler" &&
    durumAnlatir(s.gorsel) &&
    !c.gruplar.some((g) => g.boylar?.length || g.farkliBoy)
  ) {
    return null;
  }
  return c;
}
const kirpAd = (m: string) => (m.length > 48 ? `${m.slice(0, 47).trimEnd()}…` : m);

const ISLEM = /^\s*\d[\d\s.,]*[+\-−–×x·*÷:/]\s*\d/u;
/** Cards of a word problem that already say which operation to do leave nothing to find. */
function islemKartlari(c: Cizim | null, s: Slayt): string | null {
  if (c?.tur !== "kartlar") return null;
  const metin = s.maddeler.join("\n").replace(/\s/gu, "");
  const l = c.kartlar
    .flatMap((k) => [k.ust, k.alt ?? ""])
    .filter((x) => ISLEM.test(x) && !metin.includes(x.replace(/\s/gu, "")));
  return l.length > 0
    ? `Kartlardaki işlemler sorunun cevabını verdiği için slaytta gösterilmiyor (${l.join("; ")}).`
    : null;
}

/** A row of the practice table whose cell says what a question asks about gives it away. */
function soruSatiriGizle(c: Cizim, s: Slayt): { cizim: Cizim | null; not: string[] } {
  if (c.tur !== "karsilastirma") return { cizim: c, not: [] };
  const sorular = s.maddeler
    .filter((m) => /\?\s*$/u.test(m) && /(?<!\p{L})hangi/iu.test(m))
    .flatMap((m) => yalin(m).split(" "));
  const kok = new Set(
    sorular.filter((w) => w.length >= 3 && !/^(?:hangi|ile|için|olan|ned|bu|iki|grup)/u.test(w)),
  );
  const acik = (hucre: string) =>
    yalin(hucre)
      .split(" ")
      .some(
        (w) => w.length >= 3 && [...kok].some((k) => k === w || (k.length >= 5 && w.startsWith(k))),
      );
  const veren = c.satirlar.filter(
    (r) => acik(r.sol) !== acik(r.sag) || (acik(r.sol) && r.sol !== r.sag),
  );
  if (veren.length === 0) return { cizim: c, not: [] };
  const kalan = c.satirlar.filter((r) => !veren.includes(r));
  const not = veren.map(
    (r) =>
      `“${r.ozellik}” satırı sorunun cevabını verdiği için slaytta gösterilmiyor (${c.sol}: ${r.sol}; ${c.sag}: ${r.sag}).`,
  );
  return { cizim: kalan.length > 0 ? { ...c, satirlar: kalan } : null, not };
}

type Ham = Pick<SlaytGorseli, "cizimler" | "kaynak" | "celiski"> &
  Partial<Pick<SlaytGorseli, "yanYana" | "eksikler" | "degisen" | "sema">> & {
    /** Steps taken from an earlier slide are given mixed. */
    siralat?: boolean;
  };

function coz(s: Slayt, sira: number, ders: readonly Slayt[]): SlaytGorseli {
  const ham = cizimleriCoz(s, sira, ders);
  const yerler = ham.cizimler.map((c) => c.madde);
  const cizimler = ham.cizimler.map((c, k) => ({
    ...c,
    cizim: notuAyikla(yerler.length > 1 ? grubaSorulan(c.cizim, s, yerler, k) : c.cizim),
  }));
  const eksikler = [...(ham.eksikler ?? [])];
  // A small drawn thing stands for the suggestion only when nothing more exact was asked for:
  // beside "the map could not be drawn" a decorative map would say the opposite.
  const motifli =
    cizimler.length === 0 &&
    eksikler.length === 0 &&
    (ham.kaynak === "yok" || ham.kaynak === "metin");
  const yanYana = ham.yanYana ?? false;
  const motifler = motifli ? motifleri(s, sira) : [];
  // A single ball does not stand for "topun hareketi".
  const duran = motifler.length > 0 && hareketAnlatir(s.gorsel);
  if (duran) {
    eksikler.push(
      `Öneri bir hareketi anlatıyor; yalnızca ${motifMetni(motifler)} resmi bunu göstermez, bu yüzden çizilmedi. Akış ya da karşılaştırma tablosu önerirseniz çizilir.`,
    );
  }
  return {
    kaynak: ham.kaynak,
    celiski: ham.celiski,
    cizimler,
    baglar: yerler.length > 1 && !yanYana ? soruBaglari(s.maddeler, yerler) : [],
    secenek: { ...secenekleri(s, sira), ...(ham.siralat ? { siralat: true } : {}) },
    motifler: duran ? [] : motifler,
    yanYana,
    eksikler,
    degisen: ham.degisen ?? null,
    sema: ham.sema ?? false,
  };
}

const kume = (l: string[]) => [...l].sort().join("|");

/** Whether the plan's data shows what the suggestion says; the title and the note may differ. */
function oneriyeUyar(c: Cizim, d: Cizim): boolean {
  if (c.tur === "kesir" && d.tur === "kesir") {
    const yaz = (l: Kesir[], paysiz: boolean) =>
      kume(l.map((k) => `${paysiz ? "" : k.pay}/${k.payda}`));
    const paysiz = d.kesirler.every((k) => k.pay === 0);
    return yaz(c.kesirler, paysiz) === yaz(d.kesirler, paysiz);
  }
  if (c.tur === "kesir_dogrusu" && d.tur === "kesir_dogrusu") {
    const yaz = (l: Kesir[]) => kume(l.map((k) => `${k.pay}/${k.payda}`));
    return yaz(c.kesirler) === yaz(d.kesirler);
  }
  if (c.tur === "nesneler" && d.tur === "nesneler") {
    const yaz = (x: typeof c) =>
      kume(x.gruplar.map((g) => `${g.adet}${g.nesne}${g.renk ?? ""}${g.yer ?? ""}`));
    const farkli = d.gruplar.some((g) => g.farkliBoy || g.boylar?.length);
    const boylu = c.gruplar.some((g) => g.farkliBoy || new Set(g.boylar ?? []).size > 1);
    const istenen = d.gruplar.find((g) => g.boylar?.length)?.boylar;
    const verilen = c.gruplar.find((g) => g.boylar?.length)?.boylar;
    return (
      yaz(c) === yaz(d) && (!farkli || boylu) && (!istenen || imza(istenen) === imza(verilen ?? []))
    );
  }
  if (c.tur === "konum" && d.tur === "konum") {
    const yaz = (x: typeof c) =>
      kume(x.sahneler.map((k) => `${k.nesne} ${k.iliski} ${k.referans}`));
    return yaz(c) === yaz(d);
  }
  if (c.tur === "cumle" && d.tur === "cumle") {
    const yaz = (x: typeof c) => yalin(x.parcalar.map((p) => p.metin).join(" "));
    return yaz(c) === yaz(d);
  }
  if (c.tur === "hucre" && d.tur === "hucre") return c.hucreler === d.hucreler;
  if (c.tur === "gok" && d.tur === "gok") return c.durum === d.durum;
  if (c.tur === "devre" && d.tur === "devre") return c.anahtar === d.anahtar;
  if (c.tur === "molekul" && d.tur === "molekul") {
    return kume(c.molekuller) === kume(d.molekuller);
  }
  if (c.tur === "kuvvet" && d.tur === "kuvvet") {
    const yaz = (x: typeof c) => kume(x.kuvvetler.map((k) => `${k.yon}${k.buyukluk ?? ""}`));
    return yaz(c) === yaz(d);
  }
  if (c.tur === "kartlar" && d.tur === "kartlar") {
    return kume(c.kartlar.map((k) => yalin(k.ust))) === kume(d.kartlar.map((k) => yalin(k.ust)));
  }
  return c.tur === d.tur;
}

/** Drawable things the suggestion names beside counted or placed ones, and nobody drew. */
function disarida(s: Slayt, l: { cizim: Cizim | null }[]): string[] {
  const c = l.length === 1 ? l[0]?.cizim : null;
  const cizili: readonly string[] | null =
    c?.tur === "nesneler"
      ? c.gruplar.map((g) => g.nesne)
      : c?.tur === "konum"
        ? c.sahneler.flatMap((k) => [k.nesne, k.referans])
        : null;
  if (!cizili) return [];
  const adlar = motifBul(s.gorsel, 6).filter((m) => !cizili.includes(m));
  return adlar.length > 0 ? [`Önerideki ${motifMetni(adlar)} bu çizimde yok.`] : [];
}

const YINELENDI = "Yerine bu derste kullanılan";
/** The lesson's picture of a kind; of several tables the one that speaks this slide's words. */
function benzeri(onceki: Cizim[], tur: Okunan["tur"], s: Slayt): Cizim | undefined {
  const l = onceki.filter((c) => c.tur === tur);
  if (tur !== "karsilastirma" || l.length < 2) return l[0];
  const metin = kucult(metinleri(s));
  const puan = (c: Cizim) =>
    c.tur === "karsilastirma"
      ? yalin(`${c.sol} ${c.sag}`)
          .split(" ")
          .filter((w) => w.length > 2 && metin.includes(w)).length
      : 0;
  return [...l].sort((a, b) => puan(b) - puan(a))[0];
}

const OZETLEYEN: readonly CizimTuru[] = [
  "zaman",
  "akis",
  "kavram_haritasi",
  "sutun",
  "karsilastirma",
  "cumle",
  "tablo",
];

/** Every number a drawing shows: values, counts, how many things there are, and their sums. */
function gosterilenSayilar(l: Cizim[]): Set<number> {
  const n = new Set<number>([l.length]);
  const gez = (x: unknown): void => {
    if (typeof x === "number") n.add(x);
    else if (typeof x === "string") {
      for (const m of x.matchAll(/\d+(?:[.,]\d+)?/g)) n.add(Number(m[0].replace(",", ".")));
    } else if (Array.isArray(x)) {
      n.add(x.length);
      x.forEach(gez);
    } else if (x && typeof x === "object") Object.values(x).forEach(gez);
  };
  for (const c of l) {
    gez(c);
    if (c.tur === "nesneler") {
      n.add(c.gruplar.reduce((t, g) => t + g.adet, 0));
      // "Üç uzun, iki kısa": how many there are of each length.
      for (const g of c.gruplar)
        for (const b of g.boylar ?? []) n.add((g.boylar ?? []).filter((x) => x === b).length);
    }
    if (c.tur === "kesir") for (const k of c.kesirler) n.add(k.payda - k.pay);
    if (c.tur === "kesir_dogrusu" || c.tur === "sayi_dogrusu") n.add(0);
    if (c.tur === "karsilastirma" || (c.tur === "hucre" && c.hucreler === "ikisi")) n.add(2);
    if (c.tur === "gok") [2, 3, 4, 8].forEach((x) => n.add(x));
    if (c.tur === "golge" || c.tur === "devre") [2, 3].forEach((x) => n.add(x));
    if (c.tur === "konum") n.add(new Set(c.sahneler.map((k) => k.nesne)).size + 1);
  }
  return n;
}

/**
 * The last check before the class sees it: a number the suggestion says and the picture does not
 * show means that something was read wrongly or left out, and the teacher is told.
 */
function sayiEksigi(s: Slayt, l: Cizim[]): string[] {
  if (l.length === 0) return [];
  const var_ = gosterilenSayilar(l);
  const yok = soylenenSayilar(s.gorsel).filter((x) => !var_.has(x));
  return yok.length > 0
    ? [
        `Önerideki ${yok.map((x) => sayiYaz(x)).join(" ve ")} sayısı çizimde görünmüyor; kontrol edin.`,
      ]
    : [];
}

/**
 * What the suggestion itself asks for, built from its own words and the slide's lines. On the
 * last slide a picture the lesson has already used is repeated when its data is not written again.
 */
function istenenler(s: Slayt, sira: number, ders: readonly Slayt[]) {
  // "Beş kutu" over five measurements means the numbers' cards, not five boxes.
  const veriVar =
    veriGruplari(s.maddeler).length > 0 &&
    /ortalama|ortanca|veri|açıklık/u.test(kucult(metinleri(s)));
  const okunan: Okunan[] = oneriyiOku(s, sira).filter(
    (x) => !veriVar || x.cizim?.tur !== "nesneler" || x.cizim.gruplar.some((g) => g.boylar?.length),
  );
  // A practice slide told in Turkish still asks for the English words of its lesson.
  if (ingilizceYerler(ders.flatMap((d) => d.maddeler).join("\n"))) {
    for (const x of okunan) {
      if (x.cizim?.tur !== "konum") continue;
      x.cizim = {
        ...x.cizim,
        sahneler: x.cizim.sahneler.map((k) => ({ ...k, etiket: konumEtiketi(k, true) })),
      };
    }
  }
  const oneri = kucult(s.gorsel);
  const adlar = adiGecen(oneri);
  const l: {
    tur: Okunan["tur"];
    cizim: Cizim | null;
    eksik?: string | undefined;
    sema?: boolean | undefined;
    desteksiz?: boolean | undefined;
  }[] = [...okunan];
  // The older kinds join in when a second picture is asked for, and on the first and last slide.
  if (okunan.length > 0 || adlar.length > 1 || !ortaSlayt(sira)) {
    for (const tur of adlar) {
      if (l.some((x) => x.tur === tur)) continue;
      // These two words are also said of other pictures; alone, they repeat the lesson's own.
      if (tur === "karsilastirma" || tur === "sayi_dagilimi") {
        if (sira === 4 && l.length === 0) l.push({ tur, cizim: null });
        continue;
      }
      const cizim = bicimdenCiz(s, tur);
      if (cizim || sira === 4) l.push({ tur, cizim });
    }
  }
  let siralat = false;
  const onceki =
    sira === 1 || sira === 2
      ? []
      : [1, 2].flatMap((i) => {
          const d = ders[i];
          return d && d !== s
            ? [
                ...slaytGorseli(d, i).cizimler.map((c) => c.cizim),
                // A table the suggestion had no use for there may be the summary here.
                ...(d.cizim?.tur === "karsilastirma" ? [d.cizim] : []),
              ]
            : [];
        });
  if (sira === 4) {
    for (const x of l) {
      const bulunan = benzeri(onceki, x.tur, s);
      // The shadow the lesson has drawn has the lesson's own lamp and object in it.
      // So has the cycle: three of its stages in a line are not a shorter cycle.
      const tam =
        x.cizim?.tur === "akis" &&
        bulunan?.tur === "akis" &&
        bulunan.adimlar.length > x.cizim.adimlar.length;
      // Things left out for a reason are not replaced by other things of the lesson.
      if (x.tur === "nesneler" && !x.cizim && x.eksik) continue;
      if (x.desteksiz || (x.cizim && !(x.tur === "golge" && bulunan) && !tam)) continue;
      if (bulunan) {
        x.cizim = { ...bulunan, baslik: "" };
        x.eksik = undefined;
      }
    }
    // What cannot be drawn gives way to a scheme the class already knows from this lesson.
    const yerine = OZETLEYEN.map((tur) => onceki.find((c) => c.tur === tur)).find(Boolean);
    if (yerine && l.length > 0 && l.every((x) => x.desteksiz)) {
      for (const x of l) x.eksik = x.eksik?.split(/(?<=[^.]\.)\s/u)[0];
      l.push({
        tur: yerine.tur,
        cizim: yerine,
        eksik: `${YINELENDI} ${kucult(CIZIM_ADLARI[yerine.tur])} gösteriliyor.`,
      });
    }
  }
  if (sira === 3 && !l.some((x) => x.cizim) && /akış|döngü|oklu|oklarla/u.test(oneri)) {
    const bulunan = benzeri(onceki, "akis", s);
    if (bulunan?.tur === "akis" && !adimlar(s) && planCizimi(s) === null) {
      siralat = true;
      l.push({
        tur: "akis",
        cizim: bulunan,
        eksik: "Adımlar önceki slayttan alındı ve karışık verildi.",
      });
    }
  }
  if (sira === 0 && !l.some((x) => x.cizim) && /(?:tarih|olay|yıl) kart/u.test(oneri)) {
    const bulunan = benzeri(onceki, "zaman", s);
    if (bulunan?.tur === "zaman") {
      l.length = 0;
      l.push({
        tur: "zaman",
        cizim: { ...bulunan, baslik: "" },
        eksik: "Tarihler maddelerde olmadığı için dersin zaman çizelgesi gösterildi.",
      });
    }
  }
  const yer = (tur: string) => {
    const r = BICIMLER.find(([ad]) => ad === tur)?.[1];
    if (r) return oneri.search(r);
    if (tur === "kesir_dogrusu") return oneri.search(/sayı doğru/u);
    if (tur === "kesir") return oneri.search(/pizza|kesir|daire|şerit|parça/u);
    if (tur === "tablo") return oneri.search(/tablo/u);
    if (tur === "golge") return oneri.search(/gölge/u);
    if (tur === "devre") return oneri.search(/devre/u);
    return 0;
  };
  // Left to right as the suggestion names them.
  const cizilen = l.filter((x) => x.cizim !== null).sort((a, b) => yer(a.tur) - yer(b.tur));
  return {
    cizilen: cizilen.slice(0, 2),
    eksikler: [...l.flatMap((x) => (x.eksik ? [x.eksik] : [])), ...disarida(s, cizilen)],
    siralat,
  };
}

function cizimleriCoz(s: Slayt, sira: number, ders: readonly Slayt[]): Ham {
  const bos = (kaynak: GorselKaynagi) => ({ cizimler: [], kaynak, celiski: null });
  if (s.gorselTercihi === "kapali") return bos("kapali");
  if (!cizimYeri(sira)) return bos("yok");
  if (s.gorselTercihi === "elle" && s.cizim) {
    const cizimler = [s.cizim, ...(s.ikinciCizim ? [s.ikinciCizim] : [])];
    return {
      cizimler: cizimler.map((cizim) => ({ cizim, madde: maddesi(cizim, s) })),
      kaynak: "elle",
      celiski: celiskiBul(s.cizim, s),
      yanYana: cizimler.length > 1 && cizimler.some((c) => c.tur !== "sayi_dagilimi"),
    };
  }
  // Before the preference existed, null was written both by the plan and by "Çizimi kaldır".
  // The first and the last slide never had a drawing to take off.
  if (s.cizim === null && s.gorselTercihi === undefined && ortaSlayt(sira)) return bos("belirsiz");

  const gelen = planCizimi(s, ders);
  const islem = sira === 3 ? islemKartlari(gelen, s) : null;
  const plandan = islem ? null : gelen;
  const istenen = istenenler(s, sira, ders);
  const { cizilen, siralat } = istenen;
  // The plan brought the map whose branches the lines do not name: nothing is left to ask for.
  const eksikler = [
    ...istenen.eksikler.filter(
      (e) => plandan?.tur !== "kavram_haritasi" || !e.startsWith("Haritanın dalları"),
    ),
    ...(islem ? [islem] : []),
  ];
  if (cizilen.length > 0) {
    let kaynak: GorselKaynagi = "metin";
    let degisen: CizimTuru | null = plandan ? plandan.tur : null;
    const cizimler = cizilen.map(({ cizim: d }) => {
      const c = plandan;
      if (!d || !c || c.tur !== d.tur) return { cizim: d as Cizim, madde: null };
      if (!oneriyeUyar(c, d)) return { cizim: d, madde: null };
      kaynak = "plan";
      degisen = null;
      // The plan knows the values; how the whole looks is the suggestion's word.
      const bicim = d.tur === "kesir" && d.bicim ? { bicim: d.bicim } : {};
      return { cizim: { ...c, ...bicim } as Cizim, madde: null };
    });
    return {
      cizimler,
      kaynak,
      celiski: null,
      yanYana: cizimler.length > 1,
      eksikler: [
        ...eksikler,
        ...sayiEksigi(
          s,
          cizimler.map((c) => c.cizim),
        ),
      ],
      degisen,
      sema: cizilen.some((x) => x.sema),
      siralat,
    };
  }

  const uygun = (l: CozulenCizim[]) => {
    if (ortaSlayt(sira)) return l;
    const adlar = adiGecen(kucult(s.gorsel));
    return l.filter((c) => adlar.includes(c.cizim.tur));
  };
  const turetilen = uygun(metindenCiz(s));
  if (plandan) {
    const verilen = kartaCevir(plandan, s);
    const c = turetilen.length === 2 ? verilen : sorulaniEkle(verilen, s, sira);
    const celiski = celiskiBul(c, s);
    if (!celiski && sira === 3) {
      const g = soruSatiriGizle(c, s);
      if (g.not.length > 0) {
        return {
          cizimler: g.cizim ? [{ cizim: g.cizim, madde: null }] : [],
          kaynak: "plan",
          celiski: null,
          eksikler: [...eksikler, ...g.not],
        };
      }
    }
    if (!celiski) {
      // The plan holds one drawing; a second set in the lines gets its own.
      const ikinci =
        c.tur === "sayi_dagilimi" && turetilen.length === 2
          ? turetilen.map((t) =>
              t.cizim.tur === "sayi_dagilimi" && imza(t.cizim.degerler) === imza(c.degerler)
                ? { ...t, cizim: { ...c, baslik: t.cizim.baslik } }
                : t,
            )
          : null;
      return {
        cizimler: ikinci ?? [{ cizim: sorulaniEkle(c, s, sira), madde: maddesi(c, s) }],
        kaynak: "plan",
        celiski: null,
        eksikler: [
          ...eksikler,
          ...bicimEksigi(c, s),
          ...ayniYil(c, s, sira, ders),
          ...sayiEksigi(s, ikinci ? ikinci.map((x) => x.cizim) : [c]),
        ],
      };
    }
    // The class never sees data that contradicts the question.
    if (celiski.birim && c.tur === "sayi_dagilimi") {
      return {
        cizimler: [{ cizim: { ...c, birim: celiski.birim.metinde }, madde: maddesi(c, s) }],
        kaynak: "metin",
        celiski,
        eksikler,
      };
    }
    return {
      cizimler: turetilen,
      kaynak: turetilen.length > 0 ? "metin" : "yok",
      celiski,
      eksikler,
    };
  }
  return {
    cizimler: turetilen,
    kaynak: turetilen.length > 0 ? "metin" : "yok",
    celiski: null,
    eksikler: [
      ...eksikler,
      ...sayiEksigi(
        s,
        turetilen.map((x) => x.cizim),
      ),
    ],
  };
}

/** Events of one year whose order nobody wrote: only the teacher knows it. */
function ayniYil(c: Cizim, s: Slayt, sira: number, ders: readonly Slayt[]): string[] {
  if (c.tur !== "zaman" || sira !== 3) return [];
  const once = ders
    .flatMap((d) => (d !== s && d.cizim?.tur === "zaman" ? d.cizim.olaylar : []))
    .map((o) => yalin(o.olay));
  const belirsiz = c.olaylar.filter(
    (o, i) =>
      c.olaylar.some((x, j) => j !== i && x.zaman === o.zaman) && !once.includes(yalin(o.olay)),
  );
  return belirsiz.length > 0
    ? [
        `${belirsiz[0]?.zaman ?? ""} yılındaki olayların kendi içindeki sırası yazmıyor; cevap açılmadan önce kontrol edin.`,
      ]
    : [];
}

/** The plan's drawing is of another kind than the thing the suggestion names. */
function bicimEksigi(c: Cizim, s: Slayt): string[] {
  const oneri = kucult(s.gorsel);
  const uyan = [...BICIMLER, ["sayi_dogrusu", /sayı doğru/u] as [CizimTuru, RegExp]].some(
    ([tur, r]) => tur === c.tur && r.test(oneri),
  );
  if (uyan || /kart|tablo|sütun|grafi|sayı|diyagram/u.test(oneri)) return [];
  const adlar = motifBul(s.gorsel, 3);
  return adlar.length > 0
    ? [
        `Önerideki ${motifMetni(adlar)} çizilmedi; aynı bilgi ${kucult(CIZIM_ADLARI[c.tur])} olarak gösteriliyor.`,
      ]
    : [];
}

function maddesi(c: Cizim, s: Slayt): number | null {
  if (c.tur !== "sayi_dagilimi") return null;
  return veriGruplari(s.maddeler).find((g) => imza(g.degerler) === imza(c.degerler))?.madde ?? null;
}

const DERSSIZ: readonly Slayt[] = [];
const bellek = new WeakMap<Slayt, Map<number, { ders: readonly Slayt[]; gorsel: SlaytGorseli }>>();

/**
 * The picture data of a slide; the same slide object always gives the same answer. `ders`: the
 * lesson's slides, for the last one, which sums the others up; a changed lesson is read again.
 */
export function slaytGorseli(
  s: Slayt,
  sira: number,
  ders: readonly Slayt[] = DERSSIZ,
): SlaytGorseli {
  // The first, the practice and the last slide may repeat a picture of slides 2 and 3.
  const baglam = sira === 1 || sira === 2 ? DERSSIZ : ders;
  let m = bellek.get(s);
  if (!m) bellek.set(s, (m = new Map()));
  const eski = m.get(sira);
  if (eski && eski.ders === baglam) return eski.gorsel;
  const gorsel = coz(s, sira, baglam);
  m.set(sira, { ders: baglam, gorsel });
  return gorsel;
}

/** What "Otomatik görsele dön" would show: the slide without the teacher's choice. */
export function otomatikGorsel(
  s: Slayt,
  sira: number,
  ders: readonly Slayt[] = DERSSIZ,
): SlaytGorseli {
  const { gorselTercihi, ikinciCizim: _i, cizim, ...kalan } = s;
  return coz(cizim && gorselTercihi !== "elle" ? { ...kalan, cizim } : kalan, sira, ders);
}

export type GorselDurumu =
  | "Öneri uygulandı"
  | "Şematik gösterim"
  | "Kısmen uygulandı"
  | "Kontrol gerekiyor"
  | "Çizilemedi"
  | "Siz düzenlediniz"
  | "Siz kapattınız";

/** How far the picture follows the suggestion, in two words for the teacher. */
export function gorselDurumu(
  s: Slayt,
  sira: number,
  ders: readonly Slayt[] = DERSSIZ,
): GorselDurumu | null {
  const g = slaytGorseli(s, sira, ders);
  if (g.kaynak === "kapali") return "Siz kapattınız";
  if (g.celiski) return "Kontrol gerekiyor";
  if (g.kaynak === "elle") return "Siz düzenlediniz";
  if (g.kaynak === "belirsiz") return null;
  if (g.cizimler.length === 0) {
    if (g.motifler.length === 0) return "Çizilemedi";
    return motifEksigi(s, g.motifler) ? "Kısmen uygulandı" : "Şematik gösterim";
  }
  if (g.eksikler.length > 0) return "Kısmen uygulandı";
  return g.sema ? "Şematik gösterim" : "Öneri uygulandı";
}

const ONEMSIZ =
  /^(?:bir|ve|ile|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|çok|az|küçük|büyük|sade|basit|renkli|gösteren|gösterir|çizim\p{L}*|resim|resmi|görsel\p{L}*|fotoğraf\p{L}*|simge\p{L}*|şekil|yan|yana|altında|üstünde|yanında|içinde|olan|için|da|de|eski|yeni|boş|dolu|uzun|kısa|açık|kapalı|masada|masanın|a|an|the|and|with|of|picture)$/u;

/** Words of the suggestion that a small drawn thing does not stand for. */
function motifEksigi(s: Slayt, adlar: MotifAdi[]): boolean {
  const sozler = kucult(s.gorsel)
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length > 1);
  const adet =
    /(?<!\p{L})(?:iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|two|three|four|five|\d+)(?!\p{L})/u.test(
      kucult(s.gorsel),
    );
  const kalan = sozler.filter((w) => !ONEMSIZ.test(w) && !adlar.some((a) => motifSozu(a).test(w)));
  return adet || kalan.length > 0;
}

/** Which values do not agree, in words. */
export function celiskiCumlesi(c: Celiski): string {
  if (c.birim) {
    return `Çizim verisinde birim ${c.birim.cizimde}, maddelerde ${c.birim.metinde}.`;
  }
  const yaz = (l: number[]) => l.map((d) => sayiYaz(d)).join(", ");
  if (c.cizimde.length === 0 && c.metinde.length === 0) {
    return "Çizim verisindeki değerler maddelerdekilerle aynı değil.";
  }
  return [
    ...(c.cizimde.length > 0 ? [`Yalnızca çizim verisinde: ${yaz(c.cizimde)}.`] : []),
    ...(c.metinde.length > 0 ? [`Yalnızca maddelerde: ${yaz(c.metinde)}.`] : []),
  ].join(" ");
}

/** For the teacher: where the picture comes from, what is missing and what to do about it. */
export function gorselAciklamasi(
  s: Slayt,
  sira: number,
  ders: readonly Slayt[] = DERSSIZ,
): string | null {
  const g = slaytGorseli(s, sira, ders);
  const cizili = g.cizimler.length > 0;
  if (g.celiski) {
    const duzelt =
      g.kaynak === "elle"
        ? "Maddeleri ya da çizimin verisini düzeltin."
        : cizili
          ? "Slaytta maddelerdeki değerler gösteriliyor; doğrusu çizimdekiyse maddeleri düzeltin."
          : "Yanlış olabilecek çizim gösterilmiyor; maddeleri düzeltin ya da bölümü yeniden üretin.";
    return `${celiskiCumlesi(g.celiski)} ${duzelt}`;
  }
  const eksik = g.eksikler.join(" ");
  const ekle = (cumle: string) => [cumle, eksik].filter(Boolean).join(" ");
  switch (g.kaynak) {
    case "elle":
      return "Çizimi siz düzenlediniz; metin değişse de kendiliğinden değişmez.";
    case "plan":
      return ekle("Çizim planla birlikte geldi ve maddelerle karşılaştırıldı.");
    case "metin":
      return ekle(
        eksik.includes(YINELENDI)
          ? ""
          : g.degisen
            ? "Planla gelen çizim öneriyle uyuşmadığı için slayt öneriye göre yeniden çizildi."
            : "Çizim, öneriden ve maddelerdeki bilgilerden otomatik oluştu.",
      );
    case "kapali":
      return "Görseli siz kaldırdınız.";
    case "belirsiz":
      return otomatikGorsel(s, sira).cizimler.length > 0
        ? "Bu kayıtta slayt çizimsiz işaretli. İsterseniz öneriden otomatik görsel oluşturabilirsiniz."
        : null;
    case "yok":
      if (g.motifler.length > 0) {
        const son = motifEksigi(s, g.motifler)
          ? " Önerideki öteki ayrıntılar (sayı, yer, ilişki) bu çizimde yok."
          : "";
        return /fotoğraf|resim|görüntü/u.test(kucult(s.gorsel))
          ? `Fotoğraf yerine sade bir çizim gösteriliyor: ${motifMetni(g.motifler)}.${son}`
          : `Öneriden sade bir çizim gösteriliyor: ${motifMetni(g.motifler)}.${son}`;
      }
      return (
        eksik ||
        "Öneri otomatik çizilemedi: maddelerde çizime dönüşecek sayı, adım, tarih ya da iki kavram tanımı bulunamadı. Slayt metin düzeniyle gösteriliyor."
      );
  }
}

// ---- Lines and the drawing on one face ----

const yalin = (m: string) =>
  kucult(m)
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();

/** Lines the drawing already says word for word: showing them twice would only repeat. */
export function kapsananMaddeler(maddeler: string[], c: Cizim): number[] {
  const parcalar = (() => {
    switch (c.tur) {
      case "karsilastirma":
        return [c.sol, c.sag, ...c.satirlar.flatMap((r) => [r.sol, r.sag, r.ozellik])];
      case "zaman":
        return c.olaylar.flatMap((o) => [o.zaman, o.olay]);
      case "akis":
        return c.adimlar.flatMap((a) => [a.ad, a.aciklama ?? ""]);
      case "cumle":
        return [
          // The sentence itself stands large in the drawing.
          c.parcalar.map((p) => p.metin).join(" "),
          ...c.parcalar.flatMap((p) => (p.oge ? [`${p.oge} ${p.metin}`] : [])),
        ];
      case "kartlar":
        return c.kartlar.flatMap((k) => [k.ust, k.alt ?? ""]);
      case "kavram_haritasi":
        return c.dallar.flatMap((b) => [b.ad, b.aciklama ?? ""]);
      case "diyalog":
        return c.satirlar.flatMap((r) => [r.kisi, r.soz]);
      case "tablo":
        return c.satirlar.map((r) => {
          const birim = /\(([^)]+)\)$/u.exec(c.basliklar[1] ?? "")?.[1] ?? "";
          return [...r, birim].filter(Boolean).join(" ");
        });
      case "sutun":
        return c.ogeler.map((o) => `${o.ad} ${sayiYaz(o.deger)}${c.birim ? ` ${c.birim}` : ""}`);
      default:
        return [];
    }
  })()
    .map(yalin)
    .filter((p) => p.length > 1)
    .sort((a, b) => b.length - a.length);
  if (parcalar.length === 0) return [];
  const ciftKurali =
    c.tur === "karsilastirma" && c.satirlar.length === 1 && /ortanca/iu.test(`${c.sol} ${c.sag}`);
  return maddeler.flatMap((m, i) => {
    if (ciftKurali && !/\d/.test(m) && /çift/iu.test(m) && /ortadaki iki|ortalama/iu.test(m)) {
      return [i];
    }
    const tam = ` ${yalin(m)} `;
    let kalan = tam;
    for (const p of parcalar) kalan = kalan.replace(` ${p} `, "  ");
    kalan = kalan.replace(/\s(?:ve|ile)\s/gu, " ").trim();
    // "… ve birikme birbirini izler": the arrows say the rest.
    const adimSatiri =
      c.tur === "akis" &&
      c.adimlar.every((a) => tam.includes(` ${yalin(a.ad)} `)) &&
      kalan.split(/\s+/).length <= 3 &&
      !/\d/.test(kalan);
    return kalan.length <= 2 || adimSatiri ? [i] : [];
  });
}

export type MaddeKosulu = "sirali" | "ortanca" | "ortalama" | "sonuc";

/**
 * A line that gives away a later step of the drawing: the sorted list, the median or the mean.
 * Null for a line that can be read from the start.
 */
export function maddeKosulu(madde: string, c: Cizim): MaddeKosulu | null {
  if (c.tur !== "sayi_dagilimi") return null;
  const m = kucult(madde);
  if (/\?\s*$/u.test(m)) return null;
  const i = istatistik(c.degerler);
  const sayilar = [...madde.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)].map((x) =>
    sayiOku(x[0]),
  );
  const gruplar = sayiGruplari(madde);
  const son = sayilar[sayilar.length - 1];
  const yakin = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 0.051;
  const veriDisi = gruplar.length === 0 || /=/.test(madde);
  if (/ortanca/u.test(m) && sayilar.some((d) => yakin(d, i.ortanca)) && veriDisi) return "ortanca";
  if (/ortalama/u.test(m) && sayilar.some((d) => yakin(d, i.ortalama)) && veriDisi) {
    return "ortalama";
  }
  if (/=/.test(madde) && yakin(son, i.ortalama)) return "ortalama";
  const ham = c.degerler.join(";");
  const sirali = i.sirali.join(";");
  if (ham !== sirali && gruplar.some((g) => g.degerler.join(";") === sirali)) return "sirali";
  return null;
}

/** Such a line adds nothing to the drawing once the numbers and the usual words are taken out. */
export function maddeAyniniSoyler(madde: string): boolean {
  const kalan = yalin(madde)
    .replace(/\p{N}+/gu, " ")
    .replace(
      /(?<!\p{L})(?:aritmetik|ortalama\p{L}*|ortanca\p{L}*|küçükten|büyüğe|sırala\p{L}*|sıralı|toplam\p{L}*|topla\p{L}*|böl\p{L}*|değer\p{L}*|veri\p{L}*|sayı\p{L}*|okuma|süre\p{L}*|ortadaki|dakika\p{L}*|saat\p{L}*|sayfa\p{L}*|puan\p{L}*|lira\p{L}*|kg|cm|metre\p{L}*|d[ıiuü]r|t[ıiuü]r|ve|ise|olarak|bulunur|olur|eşittir|yani)(?!\p{L})/gu,
      " ",
    )
    .trim();
  return kalan === "" || kalan.split(/\s+/).length <= 1;
}

/** Pairs of opposites a question can turn on; asking and telling share one of them. */
const OLCUTLER = [
  /büyü|küçü/u,
  /(?<!\p{L})(?:sağ|sol)(?:da|ında|a|daki|ındaki|dır|ındadır)?(?!\p{L})/u,
  /uzun(?!lu)|kısa/u,
  /(?<!\p{L})(?:çok|az|fazla)(?!\p{L})/u,
  /ağır(?!lı)|hafif/u,
  /hızlı|yavaş/u,
  /sıcak(?!lı)|soğuk/u,
  /(?<!\p{L})(?:önce|sonra)(?!\p{L})/u,
  /eşit(?!\p{L}* (?:parça|bütün|büyüklü))/u,
];
/** "Aynı büyüklükte iki pizza" gives the wholes, not the answer. */
const kosulSuz = (m: string) =>
  kucult(m).replace(/(?:aynı|eşit|eş)\s+(?:büyüklük|uzunluk|boy|sayı)\p{L}*/gu, " ");

/**
 * A line that tells what the slide is asking ("Hangisi daha büyük?" … "1/3, 1/4'ten büyüktür.").
 * A heuristic on the words: it hides a line until the teacher opens it and never removes one.
 */
export function sonucMaddesi(madde: string, sorular: string[]): boolean {
  if (/\?\s*["”’)]*$/u.test(madde)) return false;
  const m = kosulSuz(madde);
  // A task is not an answer: "Hangisi büyük, bul", "karşılaştır", "sırala".
  if (
    /(?:karşılaştır|sırala|bul|yaz|göster|işaretle|açıkla|söyle|boya|çiz|yerleştir|düşün|diz|incele)[.!]?\s*$/u.test(
      m,
    )
  ) {
    return false;
  }
  return sorular.some((q) => {
    const k = kosulSuz(q);
    if (OLCUTLER.some((r) => r.test(k) && r.test(m))) return true;
    // "Ampul yanar mı?" … "Ampul yanmaz."
    const fiil = /(\p{L}{3,}?)(?:[aeıiuü]?r|[ıiuü]yor|maz|mez)\s+m[ıiuü](?!\p{L})/u.exec(k)?.[1];
    return (
      fiil !== undefined &&
      new RegExp(
        `(?<!\\p{L})${fiil}(?:[aeıiuü]?r|[ıiuü]yor|maz|mez|m[ıiuü]yor)(?!\\p{L})`,
        "u",
      ).test(m)
    );
  });
}

/** What the class is told to do, at the end of a line. */
const YONERGE =
  /(?<!\p{L})(?:yaz|açıkla|söyle|anlat|göster|bul|tartış|çiz|işaretle|eşleştir|karşılaştır|düşün|hesapla|sırala|paylaş|seç|belirt|konuş|say|ölç|incele|dene|bak|oku|dinle|tahmin et|cevap ver|örnek ver|cümle kur)(?:y?[ıiuü]n(?:[ıiuü]z)?|al[ıi]m|el[ıi]m|yal[ıi]m|yel[ıi]m)?[.!]?$|^(?:write|say|explain|look|tell|show|draw|find|choose|talk|ask|discuss|circle|match|use|give)(?!\p{L})/iu;

const SAYI_ADI = String.raw`\d+(?:[.,/]\d+)?`;
/** "1/4, 1/3'ten solda kalır", "7 > 5": what two numbers alone decide is never a given. */
const SAYI_KIYASI = new RegExp(
  `${SAYI_ADI}(?!\\s*\\p{L}*\\?).*?${SAYI_ADI}\\s*['’]?(?:den|dan|ten|tan)\\s+(?:daha\\s+)?(?:büyük|küçük|sol|sağ|fazla|az(?!\\p{L})|ileri|geri)|^\\s*${SAYI_ADI}\\s*[<>]\\s*${SAYI_ADI}`,
  "u",
);
/** "125 + 78 = 203": a worked-out sum, unless the task is to judge it. */
const YAPILMIS_ISLEM = /^[^=?]*\d\s*[+\-−–×x·*÷:]\s*\d[^=?]*=\s*\d/u;

/** A line of a practice slide that holds the answer. */
export function cevapMaddesi(madde: string, cizimler: Cizim[], sorular: string[] = []): boolean {
  if (sonucMaddesi(madde, sorular)) return true;
  if (!/\?\s*["”’)]*$/u.test(madde) && !YONERGE.test(madde.trim())) {
    if (SAYI_KIYASI.test(kucult(madde)) || /^\s*çünkü(?!\p{L})/u.test(kucult(madde))) return true;
    if (YAPILMIS_ISLEM.test(madde) && !sorular.some((q) => /doğru|yanlış|hata/u.test(kucult(q)))) {
      return true;
    }
  }
  if (/^\s*(?:cevap|çözüm|yanıt)(?:ı|lar|lar[ıi])?\s*[:=]/iu.test(madde)) return true;
  // "Kim öttü? Mavi kuş." asks and answers in one breath; "Yanar mı? Nedenini yaz." only asks.
  const devam = /^[^?]{2,60}\?\s+([^?]{2,50})$/u.exec(madde.trim())?.[1];
  if (devam !== undefined && !YONERGE.test(devam)) return true;
  return cizimler.some((c) => {
    if (c.tur === "cumle") {
      // The sentence to work on is the task, not its answer.
      const cumle = yalin(c.parcalar.map((p) => p.metin).join(" "));
      return yalin(madde) !== cumle && kapsananMaddeler([madde], c).length > 0;
    }
    const k = maddeKosulu(madde, c);
    return k === "ortanca" || k === "ortalama";
  });
}
