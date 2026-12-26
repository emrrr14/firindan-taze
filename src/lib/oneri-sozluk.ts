import type { Iliski, Nesne, RenkAdi } from "./sahne-schema";
import type { Kesir } from "./sayi";

// The words a suggestion is read with: numbers, fractions, colours and things, in Turkish and in
// the English of an English lesson. Reading only: nothing here decides what is drawn.

export const kucult = (m: string) => m.toLocaleLowerCase("tr");

const SAYILAR: Record<string, number> = {
  bir: 1,
  iki: 2,
  üç: 3,
  dört: 4,
  beş: 5,
  altı: 6,
  yedi: 7,
  sekiz: 8,
  dokuz: 9,
  "on bir": 11,
  "on iki": 12,
  on: 10,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
/** Longer names first, so that "on iki" is not read as "on". */
const sozler = (l: string[]) => [...l].sort((a, b) => b.length - a.length).join("|");
export const SAYI = `(?<![\\p{L}\\d/,.])(?:${sozler(Object.keys(SAYILAR))}|\\d{1,2})(?![\\p{L}\\d/]|[.,]\\d)(?<!(?<!\\p{L})on(?=\\s+(?:the|a|an|my|your|top|and|or)(?!\\p{L})|\\s*["”’',;.)]|$))(?<!(?<!\\p{L})altı(?=\\s+çiz))`;
export const sayiDegeri = (s: string): number => SAYILAR[s.trim()] ?? Number(s);

const YONELME: Record<string, number> = {
  ikiye: 2,
  üçe: 3,
  dörde: 4,
  beşe: 5,
  altıya: 6,
  yediye: 7,
  sekize: 8,
  dokuza: 9,
  "on ikiye": 12,
  ona: 10,
};
const BULUNMA: Record<string, number> = {
  ikide: 2,
  üçte: 3,
  dörtte: 4,
  beşte: 5,
  altıda: 6,
  yedide: 7,
  sekizde: 8,
  dokuzda: 9,
  "on ikide": 12,
  onda: 10,
};
const HAZIR_KESIR: Record<string, string> = {
  "½": "1/2",
  "⅓": "1/3",
  "⅔": "2/3",
  "¼": "1/4",
  "¾": "3/4",
  "⅕": "1/5",
  "⅖": "2/5",
  "⅗": "3/5",
  "⅘": "4/5",
  "⅙": "1/6",
  "⅚": "5/6",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

const KESIR_SOZU = new RegExp(
  `(?<!\\p{L})(${sozler(Object.keys(BULUNMA))})\\s+(${sozler(Object.keys(SAYILAR).slice(0, 12))})(?=(?:i|ı|u|ü|si|sı|ini|ını|unu|ünü|lik|lık|luk|lük|den|dan|e|ye)?(?!\\p{L}))`,
  "gu",
);

/** "üçte bir", "⅓" and "yarım pizza" written as 1/3 and 1/2; the rest of the text is untouched. */
export function kesirleriRakamla(metin: string): string {
  return kucult(metin)
    .replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/gu, (k) => HAZIR_KESIR[k] ?? k)
    .replace(KESIR_SOZU, (tam, payda: string, pay: string) => {
      const p = BULUNMA[payda] ?? 0;
      const n = SAYILAR[pay] ?? 0;
      return n <= p ? `${n}/${p}` : tam;
    })
    .replace(/(?<!\p{L})yarım(?=\s+(?:pizza|pasta|elma|ekmek|bütün|daire|şerit|çikolata))/gu, "1/2")
    .replace(
      /(?<!\p{L})çeyrek(?=\s+(?:pizza|pasta|elma|ekmek|bütün|daire|şerit|çikolata))/gu,
      "1/4",
    );
}

const KESIR = /(?<![\d/,.])(\d{1,3})\s?\/\s?(\d{1,3})(?![\d/]|[.,]\d)/g;

/** The fractions of a text in its order, each once; `disi`: those the drawings cannot hold. */
export function kesirOku(metin: string): { kesirler: Kesir[]; disi: string[] } {
  const kesirler: Kesir[] = [];
  const disi: string[] = [];
  // A result after "=" is not one of the given fractions.
  for (const m of kesirleriRakamla(metin)
    .replace(/=\s*\d+\s?\/\s?\d+/g, "")
    .matchAll(KESIR)) {
    const k = { pay: Number(m[1]), payda: Number(m[2]) };
    if (k.payda < 2) continue;
    if (k.payda > 12 || k.pay > k.payda) disi.push(`${k.pay}/${k.payda}`);
    else if (!kesirler.some((x) => x.pay === k.pay && x.payda === k.payda)) kesirler.push(k);
  }
  return { kesirler, disi };
}

const BOYALI = String.raw`(?:boya|taral|taran|renkl|işaretl|dolu|seçil|shaded)`;
const EKSIK = String.raw`(?:eksik|yen|alın|çıkar|kes(?:ip)? al|missing)`;
const kacParca = (ek: string) =>
  new RegExp(`(${SAYI})\\s+(?:eş\\s+)?(?:parça|dilim)\\p{L}*\\s+(?:\\p{L}+\\s+)?${ek}`, "u");

/** "Beş parçası boyanmış", "üç dilimi eksik": how many of the parts are marked or gone. */
export function parcaIsareti(metin: string): { boyali: number | null; eksik: number | null } {
  const m = kucult(metin);
  const oku = (r: RegExp) => {
    const x = r.exec(m);
    return x ? sayiDegeri(x[1] ?? "") : null;
  };
  return { boyali: oku(kacParca(BOYALI)), eksik: oku(kacParca(EKSIK)) };
}

/** Numbers the suggestion says, in digits or in words, once each. "Bir" is mostly an article. */
export function soylenenSayilar(metin: string): number[] {
  // "İki uçta", "iki yanda": both sides, nothing to count.
  const m = kesirleriRakamla(metin).replace(/(?<!\p{L})iki (?:uç|yan|taraf)/gu, "");
  const l = [
    ...[...m.matchAll(/(?<![\p{L}\d,.])\d+(?:[.,]\d+)?/gu)].map((x) =>
      Number(x[0].replace(",", ".")),
    ),
    ...[...m.matchAll(new RegExp(SAYI, "gu"))].map((x) => sayiDegeri(x[0])),
    ...[
      ...m.matchAll(new RegExp(`(?<!\\p{L})(?:${sozler(Object.keys(YONELME))})(?!\\p{L})`, "gu")),
    ].map((x) => YONELME[x[0]] ?? 1),
  ];
  return [...new Set(l)].filter((n) => Number.isFinite(n) && n !== 1);
}

/** Into how many equal parts each whole is cut: "üç ve dört eş parça", "biri üçe, diğeri dörde". */
export function parcaSayilari(metin: string): number[] {
  // "biri üç, diğeri dört eş parça" is the list "üç, dört".
  const m = kucult(metin)
    .replace(
      /(?<!\p{L})(?:biri(?:ni|si)?|diğeri(?:ni)?|öteki(?:ni)?|öbürü(?:nü)?|ikincisi(?:ni)?)\s+/gu,
      "",
    )
    // Marked or missing parts are not another whole.
    .replace(kacParca(BOYALI), " ")
    .replace(kacParca(EKSIK), " ");
  const liste = new RegExp(
    `((?:${SAYI})(?:\\s*(?:,|ve|ile)\\s*(?:${SAYI}))*)\\s+(?:eş\\s+|eşit\\s+)*(?:parça|dilimli|dilime|bölme|bölüm|equal)`,
    "gu",
  );
  const l = [...m.matchAll(liste)].flatMap((x) =>
    [...(x[1] ?? "").matchAll(new RegExp(SAYI, "gu"))].map((s) => sayiDegeri(s[0])),
  );
  if (l.length > 0) return l.filter((n) => n >= 2 && n <= 12);
  if (!/böl|ayır|ayrıl|paylaş|kes/u.test(m)) return [];
  const yonelme = new RegExp(
    `(?<!\\p{L})(?:(${sozler(Object.keys(YONELME))})(?!\\p{L})|(\\d{1,2})['’][ea](?!\\p{L})|(\\d{1,2})['’]y[ea](?!\\p{L}))`,
    "gu",
  );
  return [...m.matchAll(yonelme)]
    .map((x) => (x[1] ? (YONELME[x[1]] ?? 0) : Number(x[2] ?? x[3])))
    .filter((n) => n >= 2 && n <= 12);
}

// ---- Things, colours, places ----

/** Turkish and English stems of the things that have a drawing. */
export const NESNE_SOZLERI: [Nesne, string][] = [
  ["dogru", "doğru parça\\p{L}*|line segments?"],
  ["kalem", "kalem\\p{L}*|pencils?|pens?"],
  ["kitap", "kita[pb]\\p{L}*|books?"],
  ["elma", "elma(?!s)\\p{L}*|apples?"],
  ["top", "top(?:u|un|a|lar|ları|unu|unun|ların)?|balls?"],
  ["kutu", "kutu(?!p)\\p{L}*|box(?:es)?"],
  ["masa", "masa(?!l)\\p{L}*|tables?|desks?"],
  ["sandalye", "sandalye\\p{L}*|chairs?"],
  ["kedi", "kedi\\p{L}*|cats?"],
  ["kopek", "köpe[kğ]\\p{L}*|dogs?"],
  ["kus", "kuş(?!ak|at|ku)\\p{L}*|birds?"],
  ["balik", "balı[kğ]\\p{L}*|fish(?:es)?"],
  ["canta", "çanta\\p{L}*|(?:school)?bags?"],
  ["araba", "araba\\p{L}*|otomobil\\p{L}*|cars?"],
  ["cicek", "çiçe[kğ]\\p{L}*|flowers?"],
  ["agac", "ağa[çc]\\p{L}*|trees?"],
  ["ev", "ev(?:i|in|ler|lerin|e|de|den|leri)?|houses?"],
  ["bardak", "barda[kğ]\\p{L}*|glass(?:es)?|cups?"],
  ["saat", "saat(?:i|in|ler|leri|lerin)?|clocks?"],
  ["cocuk", "çocu[kğ]\\p{L}*|children|child|boys?|girls?"],
  ["yildiz", "yıldız\\p{L}*|stars?"],
];
export const NESNE = `(?<!\\p{L})(?:${NESNE_SOZLERI.map(([, r]) => r).join("|")})(?!\\p{L})`;
const TEK_TEK = NESNE_SOZLERI.map(
  ([ad, r]) => [ad, new RegExp(`^(?:${r})$`, "u")] as [Nesne, RegExp],
);
export const nesneOku = (soz: string): Nesne | null =>
  TEK_TEK.find(([, r]) => r.test(soz))?.[0] ?? null;

export const RENK_SOZLERI: [RenkAdi, RegExp, string][] = [
  ["kirmizi", /(?<!\p{L})(?:kırmızı|red)(?!\p{L})/u, "red"],
  ["yesil", /(?<!\p{L})(?:yeşil|green)(?!\p{L})/u, "green"],
  ["mavi", /(?<!\p{L})(?:mavi|blue)(?!\p{L})/u, "blue"],
  ["sari", /(?<!\p{L})(?:sarı|yellow)(?!\p{L})/u, "yellow"],
  ["turuncu", /(?<!\p{L})(?:turuncu|orange)(?!\p{L})/u, "orange"],
  ["mor", /(?<!\p{L})(?:mor|purple)(?!\p{L})/u, "purple"],
  ["kahverengi", /(?<!\p{L})(?:kahverengi|brown)(?!\p{L})/u, "brown"],
  ["pembe", /(?<!\p{L})(?:pembe|pink)(?!\p{L})/u, "pink"],
];

export const INGILIZCE_AD: Record<Nesne, [string, string]> = {
  dogru: ["line segment", "line segments"],
  kalem: ["pencil", "pencils"],
  kitap: ["book", "books"],
  elma: ["apple", "apples"],
  top: ["ball", "balls"],
  kutu: ["box", "boxes"],
  masa: ["table", "tables"],
  sandalye: ["chair", "chairs"],
  kedi: ["cat", "cats"],
  kopek: ["dog", "dogs"],
  kus: ["bird", "birds"],
  balik: ["fish", "fish"],
  canta: ["bag", "bags"],
  araba: ["car", "cars"],
  cicek: ["flower", "flowers"],
  agac: ["tree", "trees"],
  ev: ["house", "houses"],
  bardak: ["glass", "glasses"],
  saat: ["clock", "clocks"],
  cocuk: ["child", "children"],
  yildiz: ["star", "stars"],
  anahtar: ["key", "keys"],
  defter: ["notebook", "notebooks"],
  raf: ["shelf", "shelves"],
  oyuncak: ["toy", "toys"],
};
export const TAMLAYAN: Record<Nesne, string> = {
  dogru: "doğru parçasının",
  kalem: "kalemin",
  kitap: "kitabın",
  elma: "elmanın",
  top: "topun",
  kutu: "kutunun",
  masa: "masanın",
  sandalye: "sandalyenin",
  kedi: "kedinin",
  kopek: "köpeğin",
  kus: "kuşun",
  balik: "balığın",
  canta: "çantanın",
  araba: "arabanın",
  cicek: "çiçeğin",
  agac: "ağacın",
  ev: "evin",
  bardak: "bardağın",
  saat: "saatin",
  cocuk: "çocuğun",
  yildiz: "yıldızın",
  anahtar: "anahtarın",
  defter: "defterin",
  raf: "rafın",
  oyuncak: "oyuncağın",
};

export const TURKCE_ILISKI: [Iliski, string][] = [
  ["ustunde", "üstünde|üzerinde"],
  ["altinda", "altında"],
  ["icinde", "içinde"],
  ["yaninda", "yanında"],
  ["arasinda", "arasında"],
  ["onunde", "önünde"],
  ["arkasinda", "arkasında"],
];
/** Longer phrases first: "in front of" is not "in". */
export const INGILIZCE_ILISKI: [Iliski, string][] = [
  ["onunde", "in front of"],
  ["yaninda", "next to|beside"],
  ["arasinda", "between"],
  ["arkasinda", "behind"],
  ["altinda", "under"],
  ["ustunde", "on"],
  ["icinde", "in"],
];

/** The lesson speaks English: its labels do too. */
export const ingilizceMi = (metin: string): boolean =>
  (kucult(metin).match(/(?<!\p{L})(?:the|is|are|there|where|what|how|my|your|we)(?!\p{L})/gu) ?? [])
    .length >= 2;
