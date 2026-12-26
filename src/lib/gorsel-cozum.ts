import { istatistik, sayiYaz } from "./cizim-hesap";
import type { CizimDurumu } from "./cizim-durum";
import type { Cizim, Simge } from "./cizim-schema";
import { motifBul, motifMetni, type MotifAdi } from "./gorsel-motif";
import { sayiGruplari, sayiOku, type SayiGrubu } from "./ifade-denetimi";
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
export type CizimSecenegi = Pick<CizimDurumu, "daire" | "siralat" | "boyat">;

export type SlaytGorseli = {
  cizimler: CozulenCizim[];
  secenek: CizimSecenegi;
  /** With two sets: the drawings each line is about, null for all of them. */
  baglar: (number[] | null)[];
  /** Things to draw when there is no data to draw: a book and a clock for reading time. */
  motifler: MotifAdi[];
  kaynak: GorselKaynagi;
  celiski: Celiski | null;
};

const kucult = (m: string) => m.toLocaleLowerCase("tr");
const imza = (l: readonly number[]) => [...l].sort((a, b) => a - b).join(";");

/** Drawings belong to the three middle slides; the first and the last are built on a question. */
export const cizimYeri = (sira: number): boolean => sira >= 1 && sira <= 3;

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

const KESIR = /(?<![\d/,.])(\d{1,2})\s?\/\s?(\d{1,2})(?![\d/]|[.,]\d)/g;
type Kesir = { pay: number; payda: number };

export function kesirleri(metin: string): Kesir[] {
  const sonuc: Kesir[] = [];
  // A result after "=" is not one of the given fractions.
  for (const m of metin.replace(/=\s*\d+\s?\/\s?\d+/g, "").matchAll(KESIR)) {
    const k = { pay: Number(m[1]), payda: Number(m[2]) };
    if (k.payda < 2 || k.payda > 12 || k.pay > k.payda) continue;
    if (!sonuc.some((x) => x.pay === k.pay && x.payda === k.payda)) sonuc.push(k);
  }
  return sonuc;
}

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

const SIMGE_SOZCUKLERI: [RegExp, Simge][] = [
  [/güneş/u, "gunes"],
  [/yoğuş|yoğun|bulut/u, "bulut"],
  [/yağ(?:ış|mur|ar)|birik|deniz|göl|\bsu(?:yu)?\b|damla|eri/u, "su"],
  [/buhar|ısı|ısın|sıcak|yan(?:ma|ar)/u, "isi"],
  [/kinetik|hareket|hız|düş/u, "hareket"],
  [/potansiyel|yüksek/u, "yukseklik"],
  [/ses/u, "ses"],
  [/ışık/u, "isik"],
  [/elektrik|akım|pil/u, "elektrik"],
  [/bitki|tohum|fotosentez|filiz|yaprak|çiçek/u, "bitki"],
];
const simgesi = (ad: string): Simge =>
  SIMGE_SOZCUKLERI.find(([r]) => r.test(kucult(ad)))?.[1] ?? "yok";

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
    const adlar = (m?.[1] ?? "").split(/,\s+|\s+ve\s+/u).map(temizAd);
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

const KARSILASTIRMAYA_DAIR = /karşılaştır|yan yana|iki (?:alan|sütun|kart|bölüm|kutu)|tablo|fark/u;

function karsilastirma(s: Slayt): Cizim | null {
  const tanimlar = s.maddeler.map(tanimi).filter((t) => t !== null);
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

  const a = adimlar(s);
  if (a) {
    return tek(
      {
        tur: "akis",
        baslik: "Adımlar",
        dongu: /döngü/u.test(`${oneri}\n${metin}`),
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

const bellek = new WeakMap<Slayt, Map<number, SlaytGorseli>>();

/** What the suggestion names; the opening scene may also take it from the question. */
function motifleri(s: Slayt, sira: number): MotifAdi[] {
  const oneriden = motifBul(s.gorsel, sira === 0 ? 3 : 2);
  return oneriden.length > 0 || sira !== 0 ? oneriden : motifBul(s.baslik);
}

function secenekleri(s: Slayt, sira: number): CizimSecenegi {
  const metin = kucult(metinleri(s));
  const hepsi = `${metin}\n${kucult(s.gorsel)}`;
  return {
    daire:
      /pizza|pasta|turta|daire|\bkek|dilim/u.test(hepsi) &&
      !/çubuk|şerit|çikolata/u.test(kucult(s.gorsel)),
    siralat: sira === 3 && /sırala|sıraya|sırasına|yerleştir/u.test(metin),
    boyat: sira === 3 && /model|göster|boya|büyük|küçük|karşılaştır|sırala/u.test(metin),
  };
}

/** The model sometimes fills the note with talk about the form itself; the class never reads it. */
const FORM_DILI =
  /şema|bu alan|alan(?:ı|ına)? (?:boş|doldur|kullan)|json|null|kullanılacaktır|yer tutucu/iu;
const notuAyikla = (c: Cizim): Cizim => (c.not && FORM_DILI.test(c.not) ? { ...c, not: null } : c);

function coz(s: Slayt, sira: number): SlaytGorseli {
  const ham = cizimleriCoz(s, sira);
  const yerler = ham.cizimler.map((c) => c.madde);
  const g = {
    ...ham,
    cizimler: ham.cizimler.map((c, k) => ({
      ...c,
      cizim: notuAyikla(yerler.length > 1 ? grubaSorulan(c.cizim, s, yerler, k) : c.cizim),
    })),
  };
  const motifli = g.cizimler.length === 0 && (g.kaynak === "yok" || g.kaynak === "metin");
  return {
    ...g,
    baglar: yerler.length > 1 ? soruBaglari(s.maddeler, yerler) : [],
    secenek: secenekleri(s, sira),
    motifler: motifli && sira !== 4 ? motifleri(s, sira) : [],
  };
}

function cizimleriCoz(
  s: Slayt,
  sira: number,
): Pick<SlaytGorseli, "cizimler" | "kaynak" | "celiski"> {
  const bos = (kaynak: GorselKaynagi) => ({ cizimler: [], kaynak, celiski: null });
  if (s.gorselTercihi === "kapali") return bos("kapali");
  if (!cizimYeri(sira)) return bos("yok");
  if (s.gorselTercihi === "elle" && s.cizim) {
    return {
      cizimler: [s.cizim, ...(s.ikinciCizim ? [s.ikinciCizim] : [])].map((cizim) => ({
        cizim,
        madde: maddesi(cizim, s),
      })),
      kaynak: "elle",
      celiski: celiskiBul(s.cizim, s),
    };
  }
  // Before the preference existed, null was written both by the plan and by "Çizimi kaldır".
  if (s.cizim === null && s.gorselTercihi === undefined) return bos("belirsiz");

  const turetilen = metindenCiz(s);
  if (s.cizim) {
    const verilen = kartaCevir(s.cizim, s);
    const c = turetilen.length === 2 ? verilen : sorulaniEkle(verilen, s, sira);
    const celiski = celiskiBul(c, s);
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
      };
    }
    // The class never sees data that contradicts the question.
    if (celiski.birim && c.tur === "sayi_dagilimi") {
      return {
        cizimler: [{ cizim: { ...c, birim: celiski.birim.metinde }, madde: maddesi(c, s) }],
        kaynak: "metin",
        celiski,
      };
    }
    return { cizimler: turetilen, kaynak: turetilen.length > 0 ? "metin" : "yok", celiski };
  }
  return { cizimler: turetilen, kaynak: turetilen.length > 0 ? "metin" : "yok", celiski: null };
}

function maddesi(c: Cizim, s: Slayt): number | null {
  if (c.tur !== "sayi_dagilimi") return null;
  return veriGruplari(s.maddeler).find((g) => imza(g.degerler) === imza(c.degerler))?.madde ?? null;
}

/** The picture data of a slide; the same slide object always gives the same answer. */
export function slaytGorseli(s: Slayt, sira: number): SlaytGorseli {
  let m = bellek.get(s);
  if (!m) bellek.set(s, (m = new Map()));
  let g = m.get(sira);
  if (!g) m.set(sira, (g = coz(s, sira)));
  return g;
}

/** What "Otomatik görsele dön" would show: the slide without the teacher's choice. */
export function otomatikGorsel(s: Slayt, sira: number): SlaytGorseli {
  const { gorselTercihi, ikinciCizim: _i, cizim, ...kalan } = s;
  return coz(cizim && gorselTercihi !== "elle" ? { ...kalan, cizim } : kalan, sira);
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

/** One sentence for the teacher about where the picture comes from, or why there is none. */
export function gorselAciklamasi(s: Slayt, sira: number): string | null {
  const g = slaytGorseli(s, sira);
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
  switch (g.kaynak) {
    case "elle":
      return "Çizimi siz düzenlediniz; metin değişse de kendiliğinden değişmez.";
    case "plan":
      return "Çizim planla birlikte geldi ve maddelerle karşılaştırıldı.";
    case "metin":
      return "Çizim, öneriden ve maddelerdeki bilgilerden otomatik oluştu.";
    case "kapali":
      return "Görseli siz kaldırdınız.";
    case "belirsiz":
      return otomatikGorsel(s, sira).cizimler.length > 0
        ? "Bu kayıtta slayt çizimsiz işaretli. İsterseniz öneriden otomatik görsel oluşturabilirsiniz."
        : null;
    case "yok":
      if (g.motifler.length > 0) {
        return /fotoğraf|resim|görüntü/u.test(kucult(s.gorsel))
          ? `Fotoğraf yerine sade bir çizim gösteriliyor: ${motifMetni(g.motifler)}.`
          : `Öneriden sade bir çizim gösteriliyor: ${motifMetni(g.motifler)}.`;
      }
      return cizimYeri(sira)
        ? "Öneri otomatik çizilemedi: maddelerde çizime dönüşecek sayı, adım, tarih ya da iki kavram tanımı bulunamadı. Slayt metin düzeniyle gösteriliyor."
        : null;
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

export type MaddeKosulu = "sirali" | "ortanca" | "ortalama";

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

/** A line of a practice slide that holds the answer. */
export function cevapMaddesi(madde: string, cizimler: Cizim[]): boolean {
  if (/^\s*(?:cevap|çözüm|yanıt)(?:ı|lar|lar[ıi])?\s*[:=]/iu.test(madde)) return true;
  return cizimler.some((c) => {
    const k = maddeKosulu(madde, c);
    return k === "ortanca" || k === "ortalama";
  });
}
