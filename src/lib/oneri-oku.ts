import type { Cizim, CizimTuru } from "./cizim-schema";
import { sayiGruplari, sayiOku } from "./ifade-denetimi";
import type { Slayt } from "./plan-schema";
import {
  INGILIZCE_AD,
  INGILIZCE_ILISKI,
  NESNE,
  NESNE_SOZLERI,
  RENK_SOZLERI,
  SAYI,
  TAMLAYAN,
  TURKCE_ILISKI,
  ingilizceMi,
  kesirOku,
  kucult,
  nesneOku,
  parcaIsareti,
  parcaSayilari,
  sayiDegeri,
} from "./oneri-sozluk";
import { NESNE_ADI, RENK_ADI } from "./sahne-turleri";
import type { Iliski, Molekul, Nesne, RenkAdi, Yapi, Yon } from "./sahne-schema";

// Reads what a suggestion asks for: which picture, of which things, how many, how long, where.
// The values come from the suggestion first and then from the slide's own lines. A reader answers
// with a drawing, with the reason it cannot draw, or with null when it was not asked.

export type Okunan = {
  cizim: Cizim | null;
  /** The kind that was asked for, also when it could not be drawn. */
  tur: CizimTuru | "harita";
  /** What is missing or shown differently, for the teacher. */
  eksik?: string | undefined;
  /** The app cannot draw this at all; the lesson's other pictures do not stand in for it. */
  desteksiz?: boolean | undefined;
  /** The picture stands for something it does not look like in detail. */
  sema?: boolean | undefined;
};

type Baglam = {
  sira: number;
  /** The suggestion as written and in small letters. */
  ham: string;
  o: string;
  /** The lines the picture may take its values from (not the exit question). */
  maddeler: string[];
  baslik: string;
  metin: string;
  /** Every line, the exit question too: for the language only. */
  tum: string;
  ingilizce: boolean;
};

const soru = (m: string) => /\?["”’)\s]*$/u.test(m);
const ilkBuyuk = (m: string) => m.charAt(0).toLocaleUpperCase("tr") + m.slice(1);
const kirp = (m: string, n: number) => (m.length > n ? `${m.slice(0, n - 1).trimEnd()}…` : m);

// ---- Fractions ----

const KESIR_BICIMI =
  /pizza|turta|pasta(?!\p{L})|kesir|eş(?:it)? parça|dilimli|şerit|şerid|çikolata|(?:daire|bütün)\p{L}*[^.]*(?:böl|boya)/u;

function kesir(b: Baglam): Okunan | null {
  // "Yan yana iki kesir modeli: yarım ve çeyrek": in a fraction picture the words are fractions.
  const oneride = kesirOku(
    KESIR_BICIMI.test(b.o)
      ? b.o
          .replace(/(?<!\p{L})yarım(?!\p{L})/gu, "1/2")
          .replace(/(?<!\p{L})çeyrek(?!\p{L})/gu, "1/4")
      : b.ham,
  );
  const parcalar = parcaSayilari(b.o);
  if (!KESIR_BICIMI.test(b.o) || /(?:zaman|tarih) şeri/u.test(b.o)) return null;
  // Fractions asked for on a number line are not asked for as models too.
  if (
    /sayı doğru/u.test(b.o) &&
    !/pizza|pasta(?!\p{L})|turta|model|daire|bütün|şerit|şerid/u.test(b.o)
  ) {
    return null;
  }
  if (oneride.kesirler.length === 0 && parcalar.length === 0 && /sayı doğru/u.test(b.o)) {
    // "Pizza modeli ile sayı doğrusu": the model shows the fractions of the lines.
    if (!/pizza|model|daire|şerit/u.test(b.o)) return null;
  }
  const maddede = kesirOku([...b.maddeler, b.baslik].join("\n"));
  const dilim =
    /(?:pizza|pasta|turta|kek)\s+dilim(?!li)/u.test(b.o) && !/dilimli|eş(?:it)? parça/u.test(b.o);
  const bicim = /şerit|şerid|çubu[kğ]|çikolata/u.test(b.o)
    ? "serit"
    : dilim
      ? "dilim"
      : /pizza|turta|pasta(?!\p{L})/u.test(b.o)
        ? "pizza"
        : /daire|çember|yuvarlak/u.test(b.o)
          ? "daire"
          : null;
  const cizim = (kesirler: { pay: number; payda: number }[]): Cizim => ({
    tur: "kesir",
    baslik: "Kesir modeli",
    kesirler: kesirler.slice(0, 4),
    ...(bicim ? { bicim } : {}),
  });
  if (oneride.kesirler.length > 0) return { tur: "kesir", cizim: cizim(oneride.kesirler) };
  const { boyali, eksik } = parcaIsareti(b.o);
  const [payda] = parcalar;
  if (parcalar.length === 1 && payda && (boyali !== null || eksik !== null)) {
    const pay = boyali ?? payda - (eksik ?? 0);
    if (pay < 0 || pay > payda) {
      return {
        tur: "kesir",
        cizim: null,
        eksik: `${payda} parçanın ${boyali ?? eksik} parçası işaretlenemez. Sayıları kontrol edin.`,
      };
    }
    const c = cizim([{ pay, payda }]);
    // What is left of a pizza is drawn as the pieces that are left.
    const kalan = eksik !== null && c.tur === "kesir" && bicim !== "serit";
    return { tur: "kesir", cizim: kalan ? { ...c, bicim: "dilim" } : c };
  }
  if (parcalar.length > 0) {
    // One piece of each is marked when the lesson speaks of one piece of each.
    const birer =
      /birer|bir(?:er)? (?:dilim|parça)|her (?:biri|pizza)\p{L}* bir|boyal|renkl/u.test(b.o) ||
      /bir (?:dilim|parça)|hangi (?:dilim|parça)|dilim(?:i|ler)? .{0,20}(?:büyük|küçük)/u.test(
        b.metin,
      );
    const birim = parcalar.every((p) => maddede.kesirler.some((k) => k.payda === p && k.pay === 1));
    const adet = new RegExp(
      `(${SAYI})\\s+(?:eş\\s+|eşit\\s+)?(?:pizza|daire|bütün|pasta|şerit)`,
      "u",
    );
    const kac = sayiDegeri(adet.exec(b.o)?.[1] ?? "1");
    const l =
      parcalar.length === 1 && kac > 1 && kac <= 4
        ? Array.from({ length: kac }, () => parcalar[0] ?? 2)
        : parcalar;
    return {
      tur: "kesir",
      cizim: cizim(l.map((payda) => ({ pay: birer || birim ? 1 : 0, payda }))),
    };
  }
  if (maddede.kesirler.length > 0) return { tur: "kesir", cizim: cizim(maddede.kesirler) };
  const disi = [...oneride.disi, ...maddede.disi][0];
  if (disi) {
    return {
      tur: "kesir",
      cizim: null,
      eksik: `${disi} çizilemiyor: modeller 1'den büyük olmayan ve paydası en çok 12 olan kesirleri gösterir.`,
    };
  }
  return /pizza|turta|pasta(?!\p{L})/u.test(b.o)
    ? null
    : {
        tur: "kesir",
        cizim: null,
        eksik: "Hangi kesirlerin gösterileceği yazmıyor. Kesirleri 1/3 biçiminde ekleyin.",
      };
}

function kesirDogrusu(b: Baglam): Okunan | null {
  if (!/sayı doğru/u.test(b.o)) return null;
  const oneride = kesirOku(b.ham);
  const maddede = kesirOku([...b.maddeler, b.baslik].join("\n"));
  const l = oneride.kesirler.length > 0 ? oneride.kesirler : maddede.kesirler;
  if (l.length === 0) {
    const disi = [...oneride.disi, ...maddede.disi][0];
    return disi
      ? {
          tur: "kesir_dogrusu",
          cizim: null,
          eksik: `${disi} sayı doğrusuna yerleştirilemiyor: 0 ile 1 arasında, paydası en çok 12 olan kesirler çizilir.`,
        }
      : null;
  }
  return {
    tur: "kesir_dogrusu",
    cizim: { tur: "kesir_dogrusu", baslik: "Sayı doğrusu", kesirler: l.slice(0, 4) },
  };
}

// ---- Things ----

const UZUNLUK = String.raw`(\d+(?:,\d+)?)\s*(cm|mm|km|m|metre|santimetre)(?!\p{L})`;
const KISA_BIRIM: Record<string, string> = { santimetre: "cm", metre: "m" };

/** The lengths of `adet` things, in the text's order. */
function uzunluklar(b: Baglam, adet: number): { boylar: number[]; birim: string } | number | null {
  const metinler = [b.ham, ...b.maddeler.filter((m) => !soru(m)), ...b.maddeler.filter(soru)];
  let baska: number | null = null;
  for (const m of metinler) {
    const g = sayiGruplari(m, 2).find((x) => ["cm", "km", "metre", "mm", "m"].includes(x.birim));
    if (!g) continue;
    if (g.degerler.length === adet) {
      return { boylar: g.degerler, birim: KISA_BIRIM[g.birim] ?? g.birim };
    }
    baska ??= g.degerler.length;
  }
  // One length on each line: "Birinci doğru parçası: 3 cm".
  const tek = b.maddeler
    .filter((m) => !soru(m))
    .flatMap((m) => {
      const l = [...m.matchAll(new RegExp(UZUNLUK, "gu"))];
      const x = l[0];
      return l.length === 1 && x ? [{ d: sayiOku(x[1] ?? ""), birim: x[2] ?? "" }] : [];
    });
  const birim = tek[0]?.birim ?? "";
  if (tek.length === adet && tek.every((x) => x.birim === birim)) {
    return { boylar: tek.map((x) => x.d), birim: KISA_BIRIM[birim] ?? birim };
  }
  return baska;
}

const rengi = (m: string): RenkAdi | null => RENK_SOZLERI.find(([, r]) => r.test(m))?.[0] ?? null;

function etiketi(b: Baglam, adet: number, renk: RenkAdi | null, nesne: Nesne): string {
  if (!b.ingilizce) return `${adet} ${renk ? `${RENK_ADI[renk]} ` : ""}${NESNE_ADI[nesne]}`;
  const r = RENK_SOZLERI.find(([ad]) => ad === renk)?.[2];
  return `${adet} ${r ? `${r} ` : ""}${INGILIZCE_AD[nesne][adet === 1 ? 0 : 1]}`;
}

type Sayilan = { adet: number; nesne: Nesne; renk: RenkAdi | null; yer: "sol" | "sag" | null };

/** "İki kırmızı elma ve üç yeşil elma", "three books on the left". */
function sayilanlar(metin: string): Sayilan[] {
  const m = kucult(metin);
  // "Solda üç, sağda iki kitap": the thing is named once.
  const cift = new RegExp(
    `solda\\s+(${SAYI})\\s*,?\\s*(?:ve\\s+)?sağda\\s+(${SAYI})\\s+((?:\\p{L}+\\s+){0,2}?)(${NESNE})`,
    "u",
  ).exec(m);
  if (cift) {
    const nesne = nesneOku(cift[4] ?? "");
    const renk = rengi(cift[3] ?? "");
    if (nesne) {
      return [
        { adet: sayiDegeri(cift[1] ?? ""), nesne, renk, yer: "sol" },
        { adet: sayiDegeri(cift[2] ?? ""), nesne, renk, yer: "sag" },
      ];
    }
  }
  const l: Sayilan[] = [];
  const re = new RegExp(`(${SAYI})\\s+((?:(?!${SAYI})\\p{L}+\\s+){0,3}?)(${NESNE})`, "gu");
  for (const x of m.matchAll(re)) {
    const nesne = nesneOku(x[3] ?? "");
    const ara = x[2] ?? "";
    // "İki kutulu karşılaştırma", "bir kutuda dönme": a box of the layout, not a thing.
    if (/^kutu(?:lu|da|sunda)/u.test(x[3] ?? "")) continue;
    // "iki farklı renkte …" passes; "üç kişi ve kitap" is about people.
    if (!nesne || /(?<!\p{L})(?:ve|ile|and|için|kişi|gün|kez|adım)(?!\p{L})/u.test(ara)) continue;
    const once = m.slice(0, x.index);
    const sonra = m.slice((x.index ?? 0) + x[0].length, (x.index ?? 0) + x[0].length + 22);
    const yon = Math.max(once.lastIndexOf("solda"), once.lastIndexOf("sol taraf"));
    const yon2 = Math.max(once.lastIndexOf("sağda"), once.lastIndexOf("sağ taraf"));
    const yer = /^\s*on the left/u.test(sonra)
      ? "sol"
      : /^\s*on the right/u.test(sonra)
        ? "sag"
        : yon > yon2
          ? "sol"
          : yon2 > yon
            ? "sag"
            : null;
    l.push({ adet: sayiDegeri(x[1] ?? ""), nesne, renk: rengi(ara), yer });
  }
  return l.filter((g) => g.adet >= 1);
}

const FARKLI_BOY =
  /farklı\s+(?:uzunlu|boy|yüksekli)|(?:uzunlu\p{L}*|boy\p{L}*)\s+farklı|kısadan uzuna|uzundan kısaya|boy sırası|different lengths?/u;

/**
 * Motion, speed and height that rows of the same thing cannot show: "3 hareket eden top ve 3
 * yüksekte duran top" drawn as six balls says the two are alike.
 */
const DURUM =
  /(?<!\p{L})(?:hareketli|hareketsiz|hareket (?:ed|hâlinde|halinde)\p{L}*|itilen|çekilen|yuvarlanan|(?<!başına |payına )düşen|fırlat\p{L}+|salınan|zıplayan|sıçrayan|hızlı|hızlanan|yavaş|yavaşlayan|durgun|yerinde duran|yüksekte\p{L}*|havada\p{L}*)(?!\p{L})/u;
export const durumAnlatir = (oneri: string) => DURUM.test(kucult(oneri));
/** The suggestion is about a movement: one still picture of the thing does not show it. */
export const hareketAnlatir = (oneri: string) =>
  durumAnlatir(oneri) ||
  /sıçra|zıpla|yuvarlan|(?<!\p{L})hareketi(?!n?\p{L}*\s+kart)/u.test(kucult(oneri));

function nesneler(b: Baglam): Okunan | null {
  if (
    /kart(?!al)|veri|tablo|grafi|sütun|çizelge|şema|döngü|devre|gölge|hücre|haritası|karşılaştırma/u.test(
      b.o,
    )
  )
    return null;
  const farkli = FARKLI_BOY.test(b.o);
  let l = sayilanlar(b.o);
  if (!l.some((g) => g.adet > 1) && new RegExp(NESNE, "u").test(b.o)) {
    // The suggestion names the thing, the lines say how many.
    const adlar = NESNE_SOZLERI.filter(([, r]) =>
      new RegExp(`(?<!\\p{L})(?:${r})(?!\\p{L})`, "u").test(b.o),
    ).map(([n]) => n);
    const maddede = b.maddeler.flatMap(sayilanlar).filter((g) => adlar.includes(g.nesne));
    if (
      maddede.some((g) => g.adet > 1) &&
      !maddede.some(
        (g, i) =>
          maddede.findIndex((x) => x.nesne === g.nesne && x.renk === g.renk && x.yer === g.yer) !==
          i,
      )
    )
      l = maddede;
  }
  const cok = l.some((g) => g.adet > 1);
  if (l.length === 0 || (!cok && !farkli)) return null;
  const fazla = l.find((g) => g.adet > 12);
  if (fazla || l.length > 4) {
    return {
      tur: "nesneler",
      cizim: null,
      eksik: "Bir grupta en çok 12 nesne ve en çok 4 grup çizilebiliyor. Sayıyı azaltın.",
    };
  }
  // "Üç uzun, iki kısa kalem": two lengths, without numbers.
  const boy = new RegExp(
    `(${SAYI})\\s+(uzun|kısa)\\s*(?:,|ve)?\\s*(${SAYI})\\s+(uzun|kısa)\\s+(${NESNE})`,
    "u",
  ).exec(b.o);
  const boyNesnesi = nesneOku(boy?.[5] ?? "");
  if (boy && boyNesnesi && boy[2] !== boy[4]) {
    const kac = [sayiDegeri(boy[1] ?? "1"), sayiDegeri(boy[3] ?? "1")];
    const boylar = kac.flatMap((n, i) =>
      Array.from({ length: n }, () => (boy[2 * i + 2] === "uzun" ? 10 : 6)),
    );
    if (boylar.length <= 12) {
      return {
        tur: "nesneler",
        cizim: {
          tur: "nesneler",
          baslik: "Nesneler",
          birim: "",
          gruplar: [
            { nesne: boyNesnesi, adet: boylar.length, renk: null, boylar, farkliBoy: true },
          ],
        },
      };
    }
  }
  const ilk = l[0];
  const olculu = ilk && l.filter((g) => g.adet > 1).length <= 1;
  if (olculu) {
    const ana = l.find((g) => g.adet > 1) ?? ilk;
    const u =
      farkli || ana.nesne === "dogru" || ana.nesne === "kalem" ? uzunluklar(b, ana.adet) : null;
    if (u !== null && typeof u === "object") {
      return {
        tur: "nesneler",
        cizim: {
          tur: "nesneler",
          baslik: "Nesneler",
          birim: u.birim,
          gruplar: [{ nesne: ana.nesne, adet: ana.adet, renk: ana.renk, boylar: u.boylar }],
          sirali: /kısadan uzuna|küçükten büyüğe/u.test(b.o),
        },
      };
    }
    if (farkli || ana.nesne === "dogru") {
      return {
        tur: "nesneler",
        cizim: {
          tur: "nesneler",
          baslik: "Nesneler",
          birim: "",
          gruplar: [{ nesne: ana.nesne, adet: ana.adet, renk: ana.renk, farkliBoy: true }],
          sirali: /kısadan uzuna/u.test(b.o),
        },
        eksik:
          typeof u === "number"
            ? `Öneride ${ana.adet} nesne, maddelerde ${u} uzunluk var. Sayıları eşitleyin; şimdilik uzunluklar örnek olarak çizildi.`
            : undefined,
      };
    }
  }
  if (durumAnlatir(b.o)) {
    return {
      tur: "nesneler",
      cizim: null,
      eksik:
        "Öneri hareketi ya da yüksekliği anlatıyor; yan yana duran nesneler bunu göstermez, bu yüzden çizilmedi. Karşılaştırma tablosu ya da akış önerirseniz çizilir.",
    };
  }
  return {
    tur: "nesneler",
    cizim: {
      tur: "nesneler",
      baslik: "Nesneler",
      birim: "",
      gruplar: l.map((g) => ({ ...g, etiket: etiketi(b, g.adet, g.renk, g.nesne) })),
    },
  };
}

// ---- Where things stand ----

type Sahne = { nesne: Nesne; iliski: Iliski; referans: Nesne };

const ARADA =
  /^(?:bir|iki|küçük|büyük|minik|sevimli|duran|olan|oturan|yatan|uyuyan|bulunan|saklanan|siyah|beyaz|gri|tek|de|da|ise|resim|çizim|a|an|the|is|are|was|sits?|sitting|stands?|standing|lies|lying|sleeps?|sleeping|hiding|little|small|big|black|white|old|new|my|your|one|two|and|ve|ile)$/u;
/** The first word that is neither a known thing nor a harmless word between two of them. */
const yabanci = (m: string): string | null =>
  (m.match(/\p{L}+/gu) ?? []).find((w) => !ARADA.test(w) && rengi(w) === null) ?? null;

type Ad = { n: Nesne; bas: number; son: number; soz: string };
type Toplayici = {
  ekle: (s: Sahne, yer: number) => void;
  /** "… duran nesneler": something stands there, and it is not said what. */
  genel: (k: { iliski: Iliski; referans: Nesne }) => void;
  /** Something stands there that has no drawing: another thing must not take its place. */
  bilinmeyen: (soz: string) => void;
};

/** "Topun kutunun içinde olması", "a cat under the table", in the order they are written. */
export function konumlar(metin: string): {
  sahneler: Sahne[];
  bilinmeyen: string[];
  genel: { iliski: Iliski; referans: Nesne }[];
} {
  const genel: { iliski: Iliski; referans: Nesne }[] = [];
  const l: (Sahne & { yer: number })[] = [];
  const bilinmeyen = new Set<string>();
  let bas = 0;
  const topla: Toplayici = {
    ekle: (s, yer) => {
      const ayni = l.some(
        (x) => x.nesne === s.nesne && x.iliski === s.iliski && x.referans === s.referans,
      );
      if (!ayni) l.push({ ...s, yer: bas + yer });
    },
    genel: (k) => genel.push(k),
    bilinmeyen: (soz) => bilinmeyen.add(soz),
  };
  for (const m of kucult(metin).split(/[.;\n!?]/u)) {
    const adlar = [...m.matchAll(new RegExp(NESNE, "gu"))].flatMap((x) => {
      const n = nesneOku(x[0]);
      return n ? [{ n, bas: x.index ?? 0, son: (x.index ?? 0) + x[0].length, soz: x[0] }] : [];
    });
    if (adlar.length > 0) {
      turkceKonum(m, adlar, topla);
      ingilizceKonum(m, adlar, topla);
    }
    bas += m.length + 1;
  }
  return {
    sahneler: l.sort((a, b) => a.yer - b.yer).map(({ yer: _yer, ...s }) => s),
    bilinmeyen: [...bilinmeyen],
    genel,
  };
}

function turkceKonum(m: string, adlar: Ad[], topla: Toplayici) {
  const hepsi = TURKCE_ILISKI.map(([, soz]) => soz).join("|");
  // The last place found: its two things carry on in "…, üstünde ve altında".
  const onceki: Sahne[] = [];
  let son = 0;
  // "Masa üzerinde, altında ve yanında duran üç nesne": one place, things without a name.
  const isimsiz = /(?<!\p{L})(?:nesne|eşya|cisim|varlık|şey)\p{L}*/u.test(m);
  let yalniz: Nesne | null = null;
  for (const r of m.matchAll(new RegExp(`(?<!\\p{L})(${hepsi})(?:ki)?(?!\\p{L})`, "gu"))) {
    const yer = r.index ?? 0;
    const bitis = yer + r[0].length;
    const iliski = TURKCE_ILISKI.find(([, soz]) => soz.split("|").includes(r[1] ?? ""))?.[0];
    if (!iliski) continue;
    if (yalniz && /^\s*(?:,|ve|,\s*ve)\s*$/u.test(m.slice(son, yer))) {
      topla.genel({ iliski, referans: yalniz });
      son = bitis;
      continue;
    }
    // "kutunun içinde, üstünde ve altında": the same two things again.
    const [sonuncu] = onceki;
    if (sonuncu && /^\s*(?:,|ve|,\s*ve)\s*$/u.test(m.slice(son, yer))) {
      topla.ekle({ nesne: sonuncu.nesne, iliski, referans: sonuncu.referans }, yer);
      son = bitis;
      continue;
    }
    const once = adlar.filter((a) => a.son <= yer);
    const ref = once[once.length - 1];
    // The thing something stands by is in the genitive: "masanın altında".
    if (!ref || yer - ref.son > 2) continue;
    if (isimsiz && once.length === 1) {
      yalniz = ref.n;
      topla.genel({ iliski, referans: ref.n });
      son = bitis;
      continue;
    }
    if (!/(?:n[ıiuü]n|[ıiuü]n)$/u.test(ref.soz)) continue;
    // The other one stands before it in the same clause, or right after: "masanın altında kedi".
    const sinir = Math.max(
      son,
      ...[...m.slice(0, ref.bas).matchAll(/[,:]|(?<!\p{L})ve(?!\p{L})/gu)].map(
        (x) => (x.index ?? 0) + x[0].length,
      ),
    );
    const yakin = once[once.length - 2];
    const sonra = adlar.find((a) => a.bas >= bitis && !/[,:]/u.test(m.slice(bitis, a.bas)));
    let nesne: Nesne | null = null;
    if (yakin && yakin.bas >= sinir) {
      nesne = yakin.n;
    } else {
      const adsiz = yabanci(m.slice(sinir, ref.bas));
      const arada = sonra ? yabanci(m.slice(bitis, sonra.bas)) : null;
      if (adsiz) topla.bilinmeyen(adsiz);
      else if (sonra && !arada) nesne = sonra.n;
      else if (sonra && arada) topla.bilinmeyen(arada);
      else nesne = sonuncu?.nesne ?? null;
    }
    son = bitis;
    if (!nesne) continue;
    onceki[0] = { nesne, iliski, referans: ref.n };
    topla.ekle(onceki[0], yer);
  }
}

function ingilizceKonum(m: string, adlar: Ad[], topla: Toplayici) {
  const hepsi = INGILIZCE_ILISKI.map(([, soz]) => soz).join("|");
  const dizi = new RegExp(
    `(?<!\\p{L})((?:${hepsi})(?:(?:\\s*,\\s*|\\s+and\\s+|\\s*,\\s*and\\s+)(?:${hepsi}))*)\\s+(?:the|a|an|two|my|your)\\s`,
    "gu",
  );
  const onceki: { nesne: Nesne; ref: Ad }[] = [];
  for (const r of m.matchAll(dizi)) {
    const yer = r.index ?? 0;
    const bitis = yer + r[0].length;
    const ref = adlar.find((a) => a.bas >= bitis - 1);
    const refArasi = m.slice(bitis, ref?.bas ?? bitis + 24);
    const yabanciRef = yabanci(refArasi);
    const yakin = adlar.filter((a) => a.son <= yer).pop();
    const arasi = m.slice(yakin?.son ?? 0, yer);
    // "The cat in the box, on the box": still the cat.
    const [sonuncu] = onceki;
    const surer = sonuncu !== undefined && yakin === sonuncu.ref && yabanci(arasi) === null;
    const adsiz = surer ? null : yabanci(arasi);
    if (!ref || yabanciRef || adsiz) {
      if (yakin || ref) topla.bilinmeyen(adsiz ?? yabanciRef ?? "");
      onceki.length = 0;
      continue;
    }
    const nesne: Nesne | null = surer ? sonuncu.nesne : (yakin?.n ?? null);
    if (!nesne) continue;
    onceki[0] = { nesne, ref };
    // "in, on and under the box" is three places.
    [...(r[1] ?? "").matchAll(new RegExp(`(?<!\\p{L})(?:${hepsi})(?!\\p{L})`, "gu"))].forEach(
      (x, i) => {
        const iliski = INGILIZCE_ILISKI.find(([, soz]) => soz.split("|").includes(x[0]))?.[0];
        if (iliski) topla.ekle({ nesne, iliski, referans: ref.n }, yer + i);
      },
    );
  }
}

/** "under the table" or "masanın altında". */
export const konumEtiketi = (s: Sahne, ingilizce: boolean): string =>
  ingilizce
    ? `${(INGILIZCE_ILISKI.find(([i]) => i === s.iliski)?.[1] ?? "").split("|")[0]} the ${INGILIZCE_AD[s.referans][s.iliski === "arasinda" ? 1 : 0]}`
    : `${TAMLAYAN[s.referans]} ${(TURKCE_ILISKI.find(([i]) => i === s.iliski)?.[1] ?? "").split("|")[0]}`;
/** Two English words for places make it a lesson about them, whatever language it is told in. */
export const ingilizceYerler = (metin: string): boolean =>
  INGILIZCE_ILISKI.filter(([, soz]) =>
    new RegExp(`(?<!\\p{L})(?:${soz})(?!\\p{L})`, "u").test(kucult(metin)),
  ).length >= 2;

const ESLENEN: [Nesne, RegExp][] = [
  ["anahtar", /^(?:anahtar|keys?)$/u],
  ["defter", /^(?:defter|notebooks?)$/u],
  ["raf", /^(?:raf|kitaplık|shel(?:f|ves))$/u],
  ["oyuncak", /^(?:oyuncak|toys?)$/u],
];
/** Where a thing usually is; the pairs of a lesson then show as many places as they can. */
const YERI: Partial<Record<Nesne, Iliski[]>> = {
  masa: ["ustunde", "altinda", "yaninda"],
  sandalye: ["altinda", "yaninda", "ustunde"],
  canta: ["icinde", "yaninda"],
  raf: ["ustunde", "yaninda"],
  kutu: ["yaninda", "arkasinda", "icinde", "ustunde", "onunde", "arasinda"],
};

/**
 * "kalem masa, defter çanta": pairs for a class that learns the words for places, without the
 * places themselves. They are drawn as examples, and the teacher is told so.
 */
function yersizCiftler(b: Baglam): Sahne[] {
  if (!/(?<!\p{L})(?:yer edat|edat|preposition|yer bildir)/u.test(`${b.o}\n${b.metin}`)) return [];
  const oku = (w: string) => ESLENEN.find(([, x]) => x.test(w))?.[0] ?? nesneOku(w);
  const ciftler = b.maddeler
    .flatMap((m) =>
      kucult(m)
        .replace(/^[^:]*:/u, "")
        .split(/[,;.]/u),
    )
    .flatMap((x) => {
      const [n, r, fazla] = x.trim().split(/\s+/u);
      const nesne = n && !fazla ? oku(n) : null;
      const referans = r && !fazla ? oku(r) : null;
      return nesne && referans && nesne !== referans ? [{ nesne, referans }] : [];
    });
  if (ciftler.length < 2) return [];
  const kullanilan = new Set<Iliski>();
  return ciftler.slice(0, 6).map((k) => {
    const secenek = YERI[k.referans] ?? ["yaninda", "ustunde", "arkasinda"];
    const iliski = secenek.find((x) => !kullanilan.has(x)) ?? secenek[0] ?? "yaninda";
    kullanilan.add(iliski);
    return { ...k, iliski };
  });
}

function konum(b: Baglam): Okunan | null {
  const okunan = konumlar(b.ham);
  const { bilinmeyen: yok } = okunan;
  let oneride = okunan.sahneler;
  // Nameless things: the lines' own objects first, then a book, a ball and a bag.
  const ornekNesne = oneride.length === 0 && okunan.genel.length > 0;
  if (ornekNesne) {
    const refler = okunan.genel.map((k) => k.referans);
    const satirda = [...kucult(b.maddeler.join("\n")).matchAll(new RegExp(NESNE, "gu"))]
      .map((x) => nesneOku(x[0]))
      .filter((x) => x !== null);
    const adaylar = [...new Set<Nesne>([...satirda, "kitap", "top", "canta", "elma"])].filter(
      (x) => !refler.includes(x) && !["masa", "sandalye", "ev", "agac", "araba"].includes(x),
    );
    // One thing in every place is easier to compare on the last slide; the first shows several.
    oneride = okunan.genel.map((k, i) => ({
      ...k,
      nesne: (b.sira === 4 ? adaylar[0] : adaylar[i % adaylar.length]) ?? "top",
    }));
  }
  const ciftler =
    oneride.length === 0 && konumlar(b.maddeler.join("\n")).sahneler.length === 0
      ? yersizCiftler(b)
      : [];
  if (ciftler.length > 0) oneride = ciftler;
  const taninmayan = ciftler.length > 0 ? [] : yok.filter(Boolean);
  const cizilemeyen =
    taninmayan.length > 0
      ? `${taninmayan.map((x) => `“${x}”`).join(", ")} için hazır çizim yok; yerine başka bir nesne konmadı.`
      : undefined;
  if (cizilemeyen && oneride.length === 0) {
    return { tur: "konum", cizim: null, desteksiz: true, eksik: cizilemeyen };
  }
  // "İki farklı konumda", "konum enerjisi": a word of the lesson, not a question of place.
  const sorulan = /edat|preposition|yer bildiren|konum(?!da|\s+enerji)|nerede|where/u.test(b.o);
  const maddede = oneride.length > 0 ? [] : konumlar(b.maddeler.join("\n")).sahneler;
  let l = oneride.length > 0 ? oneride : sorulan || new RegExp(NESNE, "u").test(b.o) ? maddede : [];
  let varsayilan = false;
  if (l.length === 0 && sorulan) {
    // Only the prepositions are listed: a ball and a box show each of them.
    const hepsi = `${b.o}\n${b.metin}`;
    const adlar = [...b.o.matchAll(new RegExp(NESNE, "gu"))].map((x) => nesneOku(x[0]));
    // A single named thing that others stand around is the place, not what moves.
    const [ilkAd] = adlar;
    const yerMi =
      adlar.length === 1 &&
      (/etraf|çevre/u.test(b.o) || ["kutu", "masa", "sandalye", "ev"].includes(ilkAd ?? ""));
    const nesne = yerMi ? "top" : (ilkAd ?? "top");
    const referans = yerMi
      ? (ilkAd ?? "kutu")
      : (adlar.find((a) => a && a !== nesne) ?? (nesne === "kutu" ? "top" : "kutu"));
    const liste = [...INGILIZCE_ILISKI, ...TURKCE_ILISKI]
      .flatMap(([iliski, soz]) => {
        const yer = hepsi.search(
          new RegExp(
            `(?:^|["“'‘,(:])\\s*(?:${soz})\\s*(?=["”'’,;).]|\\s+(?:and|ve|yer)\\s|$)|(?:and|ve)\\s+["“'‘]?(?:${soz})(?=["”'’,;).]|\\s+yer\\s|$)`,
            "mu",
          ),
        );
        return yer === -1 ? [] : [{ iliski, yer }];
      })
      .sort((p, q) => p.yer - q.yer);
    l = [...new Set(liste.map((x) => x.iliski))].map((iliski) => ({ nesne, iliski, referans }));
    varsayilan = l.length > 0 && adlar.length < 2;
  }
  if (l.length === 0) {
    return sorulan
      ? {
          tur: "konum",
          cizim: null,
          eksik:
            "Hangi nesnenin nerede olduğu yazmıyor. “Top masanın altında” gibi bir cümle ekleyin.",
        }
      : null;
  }
  // Turkish lines about English prepositions: the pictures are labelled in English.
  const ingilizce = b.ingilizce || ingilizceYerler(b.tum);
  return {
    tur: "konum",
    cizim: {
      tur: "konum",
      baslik: "Konumlar",
      sahneler: l.slice(0, 6).map((s) => ({
        ...s,
        etiket: konumEtiketi(s, ingilizce),
      })),
    },
    eksik:
      l.length > 6
        ? "En çok altı konum çizilir; ötekiler çizimde yok."
        : ciftler.length > 0
          ? "Planda nesnelerin nerede olduğu yazmıyor; yerler alıştırma için örnek seçildi. “Kalem masanın altında” gibi yazarsanız çizim ona göre değişir."
          : varsayilan
            ? "Nesneler yazmadığı için konumlar bir top ve bir kutuyla gösterildi."
            : ornekNesne
              ? "Önerideki nesnelerin adı yazmadığı için örnek nesneler kullanıldı."
              : cizilemeyen,
  };
}

// ---- A sentence ----

const OGE =
  "özne|yüklem|belirtili nesne|belirtisiz nesne|nesne|yer tamlayıcısı|zarf tamlayıcısı|dolaylı tümleç|zarf tümleci|yer tümleci";

export function cumleParcalari(
  cumleHam: string,
  metin: string,
): { metin: string; oge: string | null }[] {
  const c = cumleHam.replace(/[.!?…]+\s*$/u, "").trim();
  const k = kucult(c);
  const bulunan: { bas: number; son: number; oge: string }[] = [];
  const ekle = (oge: string, soz: string) => {
    const s = kucult(soz)
      .replace(/["“”'’.]+$/u, "")
      .trim();
    const bas = s
      ? k.search(
          new RegExp(`(?<!\\p{L})${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\p{L})`, "u"),
        )
      : -1;
    if (bas === -1 || bulunan.some((x) => bas < x.son && bas + s.length > x.bas)) return;
    bulunan.push({ bas, son: bas + s.length, oge: ilkBuyuk(kucult(oge)) });
  };
  for (const m of metin.matchAll(
    new RegExp(`(?<!\\p{L})(${OGE})\\s*[:=(]\\s*["“]?([^,;"”)\\n]+)`, "giu"),
  ))
    ekle(m[1] ?? "", m[2] ?? "");
  for (const m of metin.matchAll(
    new RegExp(`["“]([^"”]+)["”]\\s+(?:sözcüğü\\s+)?(${OGE})(?!\\p{L})`, "giu"),
  ))
    ekle(m[2] ?? "", m[1] ?? "");
  bulunan.sort((a, b) => a.bas - b.bas);
  const parcalar: { metin: string; oge: string | null }[] = [];
  let yer = 0;
  const duz = (m: string) =>
    m
      .split(/\s+/)
      .filter(Boolean)
      .forEach((x) => parcalar.push({ metin: x, oge: null }));
  for (const x of bulunan) {
    duz(c.slice(yer, x.bas));
    parcalar.push({ metin: c.slice(x.bas, x.son), oge: x.oge });
    yer = x.son;
  }
  duz(c.slice(yer));
  return parcalar;
}

function cumle(b: Baglam): Okunan | null {
  if (
    !/özne|yüklem|(?<!\p{L})ö[gğ]e(?:ler|si|yi)|cümle\p{L}*[^.]*(?:çözümle|ayır|kutu|parça)/u.test(
      b.o,
    )
  )
    return null;
  if (/yazılı|yazan|iki (?:alan|sütun)|(?:kavram|zihin) harita/u.test(b.o)) return null;
  const hepsi = [b.ham, b.baslik, ...b.maddeler];
  const adaylar = [
    ...hepsi.flatMap((m) => [...m.matchAll(/["“]([^"”]{5,120})["”]/gu)].map((x) => x[1] ?? "")),
    ...[b.baslik].filter((m) => /\.$/u.test(m)),
    ...b.maddeler.flatMap((m) => /cümle\p{L}*\s*:\s*(.+)$/iu.exec(m)?.[1] ?? []),
  ].filter((m) => m.trim().split(/\s+/).length >= 2);
  // "Mavi kuş sabah öttü." on a line of its own; the other lines ask about it or name its parts.
  if (adaylar.length === 0 && b.sira !== 4) {
    const duz = b.maddeler.filter(
      (m) => /^\p{Lu}[^:?"“]*[.!]$/u.test(m.trim()) && !/özne|yüklem|öge/iu.test(m),
    );
    const kelime = (m: string) => m.trim().split(/\s+/).length;
    const [tek] = duz.filter((m) => kelime(m) >= 2 && kelime(m) <= 8);
    if (tek && duz.length === 1) adaylar.push(tek);
  }
  // "Kim öttü? Mavi kuş." says who the subject is.
  const soruyla = b.maddeler.flatMap((m) => {
    const r = /^(.{2,40}\?)\s+([^?]{2,40})$/u.exec(m.trim());
    if (!r?.[1] || !r[2]) return [];
    const q = kucult(r[1]);
    const oge = /^kim(?!i|e)/u.test(q) ? "Özne" : /^ne (?:yap|ol)/u.test(q) ? "Yüklem" : null;
    return oge ? [`${oge}: ${r[2]}`] : [];
  });
  const metin = [...b.maddeler, ...soruyla, b.ham].join("\n");
  const okunan = adaylar.map((c) => cumleParcalari(c, metin));
  const eniyi = okunan.sort(
    (p, q) => q.filter((x) => x.oge).length - p.filter((x) => x.oge).length,
  )[0];
  if (!eniyi || eniyi.length > 8) {
    return {
      tur: "cumle",
      cizim: null,
      eksik: eniyi
        ? "Cümle çok uzun; en çok 8 parça çizilir."
        : "Hangi cümlenin gösterileceği yazmıyor. Cümleyi tırnak içinde ekleyin.",
    };
  }
  return {
    tur: "cumle",
    cizim: { tur: "cumle", baslik: "Cümle", parcalar: eniyi },
    eksik:
      eniyi.some((p) => p.oge) || b.sira === 0 || b.sira === 3 || /olmadan|adsız|boş/u.test(b.o)
        ? undefined
        : "Öge adları maddelerde yazmadığı için cümle yalnızca sözcüklerine ayrıldı. “Özne: Ece” gibi ekleyince adlar da çizilir.",
  };
}

// ---- Science ----

const VAR_AY = /(?<!\p{L})ay(?:['’]?[ıi]n|['’]?[ıi]|['’]?a)?(?!\p{L})/u;

function gok(b: Baglam): Okunan | null {
  const goksel = /dünya|güneş|(?<!\p{L})ay(?!\p{L})|gezegen/u.test(`${b.o}\n${b.metin}`);
  if (goksel && /(?<!\p{L})dönme/u.test(b.o) && /dolanma/u.test(b.o)) {
    return {
      tur: "gok",
      cizim: { tur: "gok", baslik: "Dönme ve dolanma", durum: "donme_dolanma" },
      sema: true,
    };
  }
  if (
    /karşılaştır|yan yana|iki (?:daire|şema|çizim|ayrı)/u.test(b.o) &&
    /dünya['’]?n[ıi]n güneş/u.test(b.o) &&
    /ay['’]?[ıi]n dünya/u.test(b.o)
  ) {
    return {
      tur: "gok",
      cizim: { tur: "gok", baslik: "İki dolanma", durum: "iki_dolanma" },
      sema: true,
    };
  }
  if (/(?<!\p{L})ay['’]?[ıi]n\s+(?:\p{L}+\s+)?evre/u.test(b.o)) {
    return {
      tur: "gok",
      cizim: { tur: "gok", baslik: "Ay'ın evreleri", durum: "ay_evreleri" },
      sema: true,
    };
  }
  if (/(?<!\p{L})gece/u.test(b.o) && /gündüz/u.test(b.o)) {
    return {
      tur: "gok",
      cizim: { tur: "gok", baslik: "Gece ve gündüz", durum: "gece_gunduz" },
      sema: true,
    };
  }
  const tutulma = /tutulma/u.test(b.o);
  if (
    !tutulma &&
    !(/güneş/u.test(b.o) && /dünya/u.test(b.o)) &&
    !(/dünya/u.test(b.o) && VAR_AY.test(b.o))
  )
    return null;

  const hepsi = `${b.o}\n${b.metin}`;
  const durum = !tutulma
    ? "yorunge"
    : /güneş tutulma/u.test(b.o)
      ? "gunes_tutulmasi"
      : /ay tutulma/u.test(b.o)
        ? "ay_tutulmasi"
        : /güneş tutulma/u.test(hepsi)
          ? "gunes_tutulmasi"
          : /ay tutulma/u.test(hepsi)
            ? "ay_tutulmasi"
            : null;
  if (!durum)
    return {
      tur: "gok",
      cizim: null,
      eksik: "Güneş tutulması mı, Ay tutulması mı olduğu yazmıyor.",
    };
  return {
    tur: "gok",
    cizim: { tur: "gok", baslik: "Güneş, Dünya ve Ay", durum },
    sema: true,
    eksik: /kart|kutu/u.test(b.o)
      ? "Ad kartları yerine üç gök cismi yörüngeleriyle ve adlarıyla gösterildi."
      : undefined,
  };
}

const YAPI_SOZU: [Yapi, RegExp][] = [
  ["hucre_duvari", /hücre (?:duvar|çeper)/u],
  ["hucre_zari", /hücre zar/u],
  ["sitoplazma", /sitoplazma/u],
  ["cekirdek", /çekirde[kğ]/u],
  ["koful", /koful/u],
  ["kloroplast", /kloroplast/u],
  ["mitokondri", /mitokondri/u],
];

function hucre(b: Baglam): Okunan | null {
  if (!/hücre/u.test(b.o)) return null;
  const hepsi = `${b.o}\n${b.metin}`;
  const bul = (m: string) => [/bitki/u.test(m), /hayvan/u.test(m)] as const;
  const iki = /iki hücre/u.test(b.o);
  const [bitki, hayvan] = iki ? [true, true] : bul(b.o).some(Boolean) ? bul(b.o) : bul(hepsi);
  if (!bitki && !hayvan) {
    return {
      tur: "hucre",
      cizim: null,
      eksik:
        "Bitki hücresi mi, hayvan hücresi mi olduğu yazmıyor. Bu ikisi dışındaki hücrelerin hazır çizimi yok.",
    };
  }
  let gecen = YAPI_SOZU.filter(([, r]) => r.test(b.o)).map(([y]) => y);
  // "Dört etiketli hücre": the four parts the lines speak of.
  const kac = new RegExp(`(${SAYI})\\s+(?:etiket|yapı|bölüm|kısım)`, "u").exec(b.o)?.[1];
  if (gecen.length === 0 && kac) {
    const satirda = YAPI_SOZU.filter(([, r]) => r.test(b.metin)).map(([y]) => y);
    if (satirda.length === sayiDegeri(kac)) gecen = satirda;
  }
  return {
    tur: "hucre",
    cizim: {
      tur: "hucre",
      baslik: "Hücre",
      hucreler: bitki && hayvan ? "ikisi" : bitki ? "bitki" : "hayvan",
      // Parts named in the suggestion are the lesson's own choice; otherwise all of them.
      ...(gecen.length >= 2 ? { yapilar: gecen } : {}),
    },
    sema: true,
  };
}

function golge(b: Baglam): Okunan | null {
  if (!/gölge/u.test(b.o)) return null;
  const hepsi = `${b.o}\n${b.metin}`;
  // A bulb in the lines can belong to a circuit; as a light source it has to be in the suggestion.
  const kaynak = /fener/u.test(hepsi)
    ? "El feneri"
    : /lamba|ampul/u.test(b.o)
      ? "Lamba"
      : /güneş/u.test(hepsi)
        ? "Güneş"
        : /ışı[kğ]/u.test(hepsi)
          ? "Işık kaynağı"
          : null;
  if (!kaynak)
    return {
      tur: "golge",
      cizim: null,
      eksik: "Işık kaynağı yazmıyor. “El feneri, top ve perde” gibi yazın.",
    };
  const cisim = /(?<!\p{L})top(?:u|un)?(?!\p{L})/u.test(hepsi)
    ? "Top"
    : /ağaç|ağac/u.test(hepsi)
      ? "Ağaç"
      : "Opak cisim";
  const perde = /duvar/u.test(b.o)
    ? "Duvar"
    : /perde/u.test(hepsi)
      ? "Perde"
      : /yer(?:e|de)(?!\p{L})|zemin/u.test(hepsi)
        ? "Zemin"
        : /duvar/u.test(hepsi)
          ? "Duvar"
          : "Perde";
  return {
    tur: "golge",
    cizim: { tur: "golge", baslik: "Gölge", kaynak, cisim, perde },
    sema: true,
  };
}

function devre(b: Baglam): Okunan | null {
  if (!/devre(?!d|y[eı])/u.test(b.o) || !/pil|ampul|anahtar|elektrik|devre/u.test(b.o)) return null;
  const oku = (m: string) => {
    const kapali =
      /anahtar\p{L}*\s+(?:da\s+|ise\s+)?kapalı|kapalı\s+(?:bir\s+)?(?:devre|anahtar)/u.test(m);
    const acik = /anahtar\p{L}*\s+(?:da\s+|ise\s+)?açık|açık\s+(?:bir\s+)?(?:devre|anahtar)/u.test(
      m,
    );
    return kapali && acik ? "iki" : kapali ? "kapali" : acik ? "acik" : null;
  };
  const durum = oku(b.o) ?? oku(b.metin);
  if (durum === null || durum === "iki") {
    return {
      tur: "devre",
      cizim: null,
      eksik:
        "Anahtarın açık mı, kapalı mı olduğu belli değil. Öneriye “anahtar açık” ya da “anahtar kapalı” yazın.",
    };
  }
  return {
    tur: "devre",
    cizim: { tur: "devre", baslik: "Elektrik devresi", anahtar: durum },
    sema: true,
  };
}

const YON_SOZU: [Yon, RegExp][] = [
  ["sag", /(?<!\p{L})sağa?(?!\p{L})/u],
  ["sol", /(?<!\p{L})sola?(?!\p{L})/u],
  ["yukari", /yukarı/u],
  ["asagi", /aşağı/u],
];

type OkunanKuvvet = { ad: string; yon: Yon; buyukluk: number | null };

function kuvvetleri(metinler: string[]): OkunanKuvvet[] {
  const kuvvetler: OkunanKuvvet[] = [];
  for (const m of metinler) {
    // "Sağa doğru 5 N ve 4 N": the direction is said once.
    let sonYon: Yon | null = null;
    for (const p of m.split(/[;.]\s+|,\s+|\s+ve\s+/u)) {
      const k = kucult(p);
      // The result is not one more force.
      if (/(?<!\p{L})(?:net|bileşke)(?!\p{L})/u.test(k)) continue;
      const kendi =
        YON_SOZU.find(([, r]) => r.test(k))?.[0] ??
        (/ağırlık|yer çekimi/u.test(k) && /\d/.test(k) ? "asagi" : null);
      const b_ = /(\d+(?:,\d+)?)\s*(?:n|newton)(?!\p{L})/u.exec(k);
      const yon: Yon | null = kendi ?? (b_ ? sonYon : null);
      if (!yon || (!b_ && !/kuvvet|itme|çekme|sürtünme|ağırlık/u.test(k))) continue;
      const ad = /sürtünme/u.test(k)
        ? "Sürtünme"
        : /itme/u.test(k)
          ? "İtme"
          : /çekme(?!z)/u.test(k)
            ? "Çekme"
            : /ağırlık|yer çekimi/u.test(k)
              ? "Ağırlık"
              : /kaldırma/u.test(k)
                ? "Kaldırma"
                : /tepki/u.test(k)
                  ? "Tepki"
                  : "Kuvvet";
      sonYon = yon;
      const buyukluk = b_ ? sayiOku(b_[1] ?? "") : null;
      const ayni = kuvvetler.find((x) => x.yon === yon && x.ad === ad);
      if (ayni && (buyukluk === null || ayni.buyukluk === buyukluk) && kendi) continue;
      kuvvetler.push({ ad, yon, buyukluk });
    }
  }
  return kuvvetler;
}

function kuvvet(b: Baglam): Okunan | null {
  if (!/kuvvet|vektör/u.test(b.o)) return null;
  const oneride = kuvvetleri([b.ham]);
  const maddede = kuvvetleri(b.maddeler.filter((x) => !soru(x)));
  // The side that gives the sizes knows the forces; the suggestion comes first.
  const olculu = (l: typeof oneride) => l.length > 0 && l.every((k) => k.buyukluk !== null);
  const kuvvetler = olculu(oneride) || (oneride.length > 0 && !olculu(maddede)) ? oneride : maddede;
  if (kuvvetler.length === 0) {
    return {
      tur: "kuvvet",
      cizim: null,
      eksik: "Kuvvetlerin yönü yazmıyor. “İtme: sağa 10 N” gibi ekleyin.",
    };
  }
  const cisim =
    /(?<!\p{L})(kutu|araba|top|kitap|sandık|kızak|masa)/u.exec(`${b.o}\n${b.metin}`)?.[1] ??
    "cisim";
  return {
    tur: "kuvvet",
    cizim: {
      tur: "kuvvet",
      baslik: "Kuvvetler",
      cisim: ilkBuyuk(cisim),
      birim: kuvvetler.some((k) => k.buyukluk) ? "N" : "",
      kuvvetler: kuvvetler.slice(0, 4),
    },
  };
}

const MOLEKUL_SOZU: [Molekul, RegExp][] = [
  ["H2O", /h[2₂]o(?!\p{L})|(?<!\p{L})su(?:\s+ve|\s+molek|yun|,)/u],
  ["CO2", /co[2₂]|karbon ?dioksit/u],
  ["CH4", /ch[4₄]|metan/u],
  ["NH3", /nh[3₃]|amonyak/u],
  ["HCl", /hcl|hidrojen klorür/u],
  ["O2", /(?<![\p{L}\d])o[2₂]|oksijen (?:molek|gaz|(?:ve|ile) \p{L}+ molek)/u],
  ["H2", /(?<![\p{L}\d])h[2₂](?!o)|hidrojen (?:molek|gaz|(?:ve|ile) \p{L}+ molek)/u],
  ["N2", /(?<![\p{L}\d])n[2₂]|azot (?:molek|gaz|(?:ve|ile) \p{L}+ molek)/u],
];

function molekul(b: Baglam): Okunan | null {
  if (!/molekül/u.test(b.o)) return null;
  const bul = (m: string) =>
    MOLEKUL_SOZU.flatMap(([ad, r]) => {
      const yer = kucult(m).search(r);
      return yer === -1 ? [] : [{ ad, yer }];
    })
      .sort((p, q) => p.yer - q.yer)
      .map((x) => x.ad);
  const oneride = bul(b.ham);
  if (oneride.length === 0 && !/model|yapı|şek(?:il|li)|atom|formül|bağ/u.test(b.o)) return null;
  // "Glikoz molekülü": a named one without a model is not another one from the lines.
  const adi = /(\p{L}+)\s+molekül/u.exec(b.o)?.[1] ?? "";
  const adli =
    adi !== "" &&
    !/^(?:bir|iki|üç|dört|farklı|çeşitli|basit|küçük|büyük|bu|aynı|her|bileşik|element|ve|ile|birkaç)$/u.test(
      adi,
    );
  const l = oneride.length > 0 || adli ? oneride : bul(b.metin);
  return l.length === 0
    ? {
        tur: "molekul",
        cizim: null,
        desteksiz: true,
        eksik:
          "Bu molekülün doğrulanmış modeli yok. Hazır modeller: H₂, O₂, N₂, H₂O, CO₂, CH₄, NH₃, HCl.",
      }
    : {
        tur: "molekul",
        cizim: { tur: "molekul", baslik: "Molekül modeli", molekuller: l.slice(0, 3) },
        sema: true,
      };
}

// ---- Words and tables ----

/** "Terim: açıklama" pairs of the lines. */
const ikililer = (maddeler: string[]) =>
  maddeler.flatMap((m) => {
    const r = /^([^:?]{1,40}):\s+(\S.*)$/u.exec(m.trim());
    return r?.[1] && r[2] ? [{ ad: r[1].trim(), aciklama: r[2].trim() }] : [];
  });

/** "X, Y ve Z" in front of "yazan üç tabela". */
function yazilanlar(o: string): string[] {
  const m =
    /^(?:.*?kart\p{L}*\s+(?:üzerinde|üstünde)\s+)?(.*?)\s+(?:sözcükleri\s+|yılları\s+)?(?:yazılı|yazan|yazılmış)(?!\p{L})/u.exec(
      o,
    );
  if (!m) return [];
  return (
    (m[1] ?? "")
      .replace(/^(?:üzerinde|üstünde|kartlarda)\s+/iu, "")
      .split(/,\s+|\s+ve\s+|\s+and\s+/u)
      .map((x) => x.replace(/["“”]/gu, "").trim())
      .filter((x) => x.length > 0 && x.length <= 40 && x.split(/\s+/).length <= 4)
      // A piece of a sentence is not what a card says.
      .filter(
        (x) =>
          !/(?<!\p{L})(?:altında|üstünde|üzerinde|yanında|farklı|kartı|kutu)(?!\p{L})/iu.test(x),
      )
  );
}

/** "Özne ve yüklemi gösteren iki kutulu kart": the two names the boxes carry. */
function ikiAd(o: string): string[] {
  const m =
    /^(\p{L}+(?: \p{L}+)?) (?:ve|ile) (\p{L}+(?: \p{L}+)?)\s+(?:\p{L}+\s+)?(?:gösteren|içeren|taşıyan)\s.*(?:iki|2) (?:kutulu|parçalı|kart)/iu.exec(
      o,
    );
  if (!m) return [];
  const yalin = (x: string) => x.replace(/(?<=[^aeıioöuü])(?:n?[ıiuü]n?|[ıiuü])$/iu, "");
  return [ilkBuyuk(m[1] ?? ""), ilkBuyuk(yalin(m[2] ?? ""))];
}

function kartlar(b: Baglam): Okunan | null {
  const ikili = ikiAd(b.ham);
  if (ikili.length === 2 && b.sira === 0) {
    return {
      tur: "kartlar",
      cizim: {
        tur: "kartlar",
        baslik: "Kartlar",
        kartlar: ikili.map((ust) => ({ ust, alt: null })),
      },
    };
  }
  // Two columns that are compared are filled from the plan or the lines, not left as two names.
  if (/karşılaştır|sütunlu/u.test(b.o)) return null;
  const yazan = yazilanlar(b.ham);
  const sozKarti = /(?:sözcük|kelime|kavram|word|flash|resimli) ?kart|word cards?/u.test(b.o);
  if (yazan.length >= 2 && yazan.length <= 5 && /kart|tabela|levha|kutu|etiket/u.test(b.o)) {
    // Plain numbers are a set of data and have their own drawing.
    const veri =
      yazan.every((x) => /^\d+(?:,\d+)?$/.test(x)) && !yazan.every((x) => /^[12]\d{3}$/.test(x));
    if (veri) return null;
    const l = ikililer(b.maddeler);
    return {
      tur: "kartlar",
      cizim: {
        tur: "kartlar",
        baslik: "Kartlar",
        kartlar: yazan.map((ust) => ({
          ust: ilkBuyuk(ust),
          alt: l.find((x) => kucult(x.ad) === kucult(ust))?.aciklama.slice(0, 60) ?? null,
        })),
      },
    };
  }
  if (!sozKarti) return null;
  const l = ikililer(b.maddeler)
    .filter((x) => x.aciklama.length <= 60)
    .slice(0, 5);
  return l.length >= 2
    ? {
        tur: "kartlar",
        cizim: {
          tur: "kartlar",
          baslik: "Kartlar",
          kartlar: l.map((x) => ({
            ust: x.ad,
            alt: x.aciklama,
            nesne: nesneOku(kucult(x.ad)) ?? nesneOku(kucult(x.aciklama).replace(/\.$/u, "")),
          })),
        },
      }
    : {
        tur: "kartlar",
        cizim: null,
        eksik: "Kartlara ne yazılacağı belli değil. Maddeleri “söz: anlamı” biçiminde yazın.",
      };
}

function kavramHaritasi(b: Baglam): Okunan | null {
  if (!/(?:kavram|zihin|özet) harita/u.test(b.o)) return null;
  const l = ikililer(b.maddeler).slice(0, 5);
  const dizi =
    /:\s*(.+)$/u
      .exec(b.ham)?.[1]
      ?.replace(/\.$/u, "")
      .split(/,\s+|\s+ve\s+/u) ?? [];
  const dallar =
    l.length >= 2
      ? l.map((x) => ({ ad: x.ad, aciklama: kirp(x.aciklama, 60) }))
      : dizi.length >= 2 && dizi.length <= 5
        ? dizi.map((ad) => ({ ad: kirp(ilkBuyuk(ad.trim()), 40), aciklama: null }))
        : [];
  if (dallar.length < 2) {
    return {
      tur: "kavram_haritasi",
      cizim: null,
      eksik: "Haritanın dalları belli değil. Maddeleri “kavram: kısa açıklama” biçiminde yazın.",
    };
  }
  // "Cümlenin ögelerini gösteren kavram haritası" is about "Cümlenin ögeleri".
  const bas = /^["“]?([^"”:]{2,60}?)["”]?\s+(?:kavram|zihin) harita/iu.exec(b.ham)?.[1];
  const merkez = bas
    ? bas.replace(/\s+(?:gösteren|anlatan|özetleyen)$/u, "").replace(/(l[ae]r[ıi])n[ıi]$/u, "$1")
    : b.baslik.replace(/[?.]$/u, "");
  return {
    tur: "kavram_haritasi",
    cizim: { tur: "kavram_haritasi", baslik: "Kavram haritası", merkez: kirp(merkez, 40), dallar },
  };
}

function diyalog(b: Baglam): Okunan | null {
  const balon = /konuşma\p{L}*\s+(?:\p{L}+\s+)?balon|speech bubble/u.test(b.o);
  if (!balon && !/diyalog|dialogue|karşılıklı konuşma/u.test(b.o)) return null;
  const l = ikililer(b.maddeler)
    .filter((x) => x.ad.length <= 20 && x.aciklama.length <= 110)
    .map((x) => ({ kisi: x.ad, soz: x.aciklama }));
  // Speakers may also ask questions: those lines count as well.
  const sorulu = b.maddeler.flatMap((m) => {
    const r = /^(\p{Lu}[\p{L} ]{0,18}):\s+(\S.{0,108})$/u.exec(m.trim());
    return r?.[1] && r[2] ? [{ kisi: r[1], soz: r[2] }] : [];
  });
  const s = sorulu.length >= l.length ? sorulu : l;
  // Two empty bubbles are a picture of their own.
  if (s.length < 2 && balon) return null;
  return s.length >= 2
    ? { tur: "diyalog", cizim: { tur: "diyalog", baslik: "Diyalog", satirlar: s.slice(0, 4) } }
    : {
        tur: "diyalog",
        cizim: null,
        eksik: "Konuşma maddelerde yok. “Ali: Merhaba!” gibi satırlar ekleyin.",
      };
}

const SEKIL_SOZU = [
  ["ucgen", /üçgen/u, 3],
  ["dikdortgen", /dikdörtgen/u, 2],
  ["kare", /(?<!\p{L})kare(?:nin|ler|yi|si)?(?!\p{L})/u, 1],
  ["daire", /(?<!\p{L})(?:daire|çember)/u, 1],
] as const;

function geometri(b: Baglam): Okunan | null {
  if (KESIR_BICIMI.test(b.o) || /grafi/u.test(b.o)) return null;
  const aci = /(\d{1,3})\s*(?:°|derece)\p{L}*[^.]*(?<!\p{L})açı/u.exec(b.o)?.[1];
  const derece = Number(aci ?? 0);
  if (aci && derece > 0 && derece <= 180) {
    return {
      tur: "geometri",
      cizim: {
        tur: "geometri",
        baslik: "Geometrik şekiller",
        birim: "",
        sekiller: [{ sekil: "aci", olculer: [derece] }],
      },
    };
  }
  const yukseklikli = [b.ham, ...b.maddeler]
    .filter((m) => !soru(m))
    .map((m) =>
      /taban\p{L}*\s+(\d+(?:,\d+)?)\s*(cm|mm|m|birim)?[^\d]*yükseklik?ğ?i?\p{L}*\s+(\d+(?:,\d+)?)\s*(cm|mm|m|birim)?/u.exec(
        kucult(m),
      ),
    )
    .find(Boolean);
  if (/üçgen/u.test(b.o) && yukseklikli) {
    return {
      tur: "geometri",
      cizim: {
        tur: "geometri",
        baslik: "Geometrik şekiller",
        birim: yukseklikli[2] ?? yukseklikli[4] ?? "",
        sekiller: [
          {
            sekil: "ucgen_yukseklik",
            olculer: [sayiOku(yukseklikli[1] ?? ""), sayiOku(yukseklikli[3] ?? "")],
          },
        ],
      },
    };
  }
  const l = SEKIL_SOZU.filter(([, r]) => r.test(b.o));
  if (l.length === 0 || l.length > 3) return null;
  let birim = "";
  const sekiller = l.map(([sekil, r, n]) => {
    const satir = [b.ham, ...b.maddeler].find((m) => {
      const k = kucult(m);
      return (
        (r.test(k) || l.length === 1) &&
        !soru(m) &&
        [...k.matchAll(/\d+(?:,\d+)?/g)].length >= n &&
        /cm|mm|(?<!\p{L})m(?!\p{L})|metre|birim/u.test(k)
      );
    });
    const olculer = satir
      ? [...satir.matchAll(/\d+(?:,\d+)?/g)].slice(0, n).map((x) => sayiOku(x[0]))
      : [];
    if (satir) birim = /cm|mm|birim/u.exec(kucult(satir))?.[0] ?? "m";
    return { sekil, olculer };
  });
  const [p = 0, q = 0, t = 0] =
    sekiller
      .find((s) => s.sekil === "ucgen" && s.olculer.length === 3)
      ?.olculer.slice()
      .sort((x, y) => y - x) ?? [];
  if (p > 0 && q + t <= p) {
    return {
      tur: "geometri",
      cizim: null,
      eksik: "Verilen üç kenarla bir üçgen kapanmıyor. Kenar uzunluklarını kontrol edin.",
    };
  }
  return {
    tur: "geometri",
    cizim: { tur: "geometri", baslik: "Geometrik şekiller", birim, sekiller },
  };
}

/** "A şehri: 20 mm" on each line, as rows; used beside a chart of the same values. */
function tablo(b: Baglam): Okunan | null {
  if (!/tablo/u.test(b.o)) return null;
  const l = b.maddeler.flatMap((m) => {
    const r = /^(\p{L}[\p{L} ]{0,28}):\s*(\d+(?:[.,]\d+)?)\s*(\p{L}{1,10}|%|°C)?\.?$/u.exec(
      m.trim(),
    );
    return r?.[1] && r[2] ? [{ ad: r[1].trim(), deger: r[2], birim: r[3] ?? "" }] : [];
  });
  const birim = l[0]?.birim ?? "";
  if (l.length < 2 || l.length > 6 || l.some((x) => x.birim !== birim)) return null;
  return {
    tur: "tablo",
    cizim: {
      tur: "tablo",
      baslik: "Tablo",
      basliklar: [
        b.ingilizce ? "Name" : "Ad",
        birim ? `${b.ingilizce ? "Value" : "Değer"} (${birim})` : b.ingilizce ? "Number" : "Sayı",
      ],
      satirlar: l.map((x) => [x.ad, x.deger]),
    },
  };
}

/** A map needs borders and data the app does not have. */
function harita(b: Baglam): Okunan | null {
  if (
    /(?:kavram|zihin|özet|hazine) harita/u.test(b.o) ||
    !/harita(?:sı|da|lar)|harita üzerinde|(?:gösteren|gösterir)\s+(?:bir\s+)?harita/u.test(b.o)
  )
    return null;
  return {
    tur: "harita",
    cizim: null,
    desteksiz: true,
    eksik:
      "Harita çizilmedi: doğrulanmış sınır ve veri olmadan yanlış bir harita göstermiyoruz. Kendi haritanızı yansıtın; değerleri “Ad: sayı” biçiminde yazarsanız sütun grafiği çizilir.",
  };
}

const DESTEKSIZ: [RegExp, string][] = [
  [/katman|kesit(?!i? alan)|iç yapı/u, "Katman ve kesit çizimi"],
  [/piramit|piramid/u, "Piramit şeması"],
  [
    /(?<!\p{L})(?:kalb|kalp|akciğer|mide|böbre|iskelet|kas sistemi|sindirim|dolaşım|boşaltım|solunum sistemi|organ|anatomi)/u,
    "Vücut ve organ çizimi",
  ],
  [/periyodik (?:tablo|cetvel)/u, "Periyodik tablo"],
  [/koordinat|fonksiyon graf|doğru grafiği|çizgi grafi|daire grafi|pasta grafi/u, "Bu grafik türü"],
  [/(?<!\p{L})(?:nota|porte)(?!\p{L})/u, "Nota yazımı"],
  [/portre|karikatür/u, "Kişi çizimi"],
];

/**
 * Things there is no checked drawing for. When the lines hold a list of terms, the same
 * knowledge is shown as a concept map, and the teacher is told so.
 */
function desteksiz(b: Baglam): Okunan | null {
  const ad = DESTEKSIZ.find(([r]) => r.test(b.o))?.[1];
  if (!ad) return null;
  const l = ikililer(b.maddeler).slice(0, 5);
  if (l.length >= 2 && !b.maddeler.some((m) => /^\s*\d/u.test(m))) {
    return {
      tur: "kavram_haritasi",
      cizim: {
        tur: "kavram_haritasi",
        baslik: "Kavram haritası",
        merkez: kirp(b.baslik.replace(/[?.]$/u, ""), 40),
        dallar: l.map((x) => ({ ad: x.ad, aciklama: kirp(x.aciklama, 60) })),
      },
      eksik: `${ad} için doğrulanmış bir çizim yok; aynı bilgi kavram haritası olarak gösteriliyor.`,
    };
  }
  return {
    tur: "kavram_haritasi",
    cizim: null,
    desteksiz: true,
    eksik: `${ad} için doğrulanmış bir çizim yok, bu yüzden yanlış bir görsel göstermiyoruz. Maddeleri “kavram: kısa açıklama” biçiminde yazarsanız kavram haritası çizilir.`,
  };
}

/** "İki kitap ve altında farklı süre yazan iki saat": as many clocks as books. */
function kitapVeSaat(b: Baglam): Okunan | null {
  const sayi = (soz: string) => {
    const m = new RegExp(`(?<!\\p{L})(iki|üç|2|3)\\s+(?:\\p{L}+\\s+)?${soz}`, "u").exec(b.o)?.[1];
    return m ? (/iki|2/u.test(m) ? 2 : 3) : null;
  };
  const adet = sayi("kita[pb]");
  if (!adet || adet !== sayi("saat")) return null;
  const sureler = [...`${b.o}\n${b.tum}`.matchAll(/(\d{1,2})\s*(?:dakika|dk)/gu)]
    .map((m) => Number(m[1]))
    .filter((x) => x > 0 && x <= 60);
  const yazili = sureler.length === adet;
  return {
    tur: "nesneler",
    cizim: {
      tur: "nesneler",
      baslik: "Nesneler",
      birim: yazili ? "dakika" : "",
      gruplar: [
        { nesne: "kitap", adet },
        { nesne: "saat", adet, ...(yazili ? { boylar: sureler } : {}) },
      ],
    },
    eksik: yazili
      ? undefined
      : "Süreler yazmadığı için saatler yalnızca farklı süreleri temsil ediyor; sayı eklenmedi. “12 dakika ve 18 dakika” gibi yazarsanız ibreler ona göre çizilir.",
  };
}

/** "Art arda azalan sıçrama yükseklikleri", "düşen topun enerjisi … ısınma ve ses". */
function topHareketi(b: Baglam): Okunan | null {
  if (/tablo|grafi|sütun|kart/u.test(b.o)) return null;
  const sicrama =
    /sıçra|zıpla|seken|sekme/u.test(b.o) &&
    /azal|alçal|küçül|giderek|gittikçe|art arda|her (?:sıçra|zıpla)|yüksekli|hareket/u.test(b.o);
  const enerji =
    /enerji/u.test(b.o) &&
    /(?<!\p{L})top|düş|çarp/u.test(b.o) &&
    /(?<!\p{L})(?:ısı|ısın)/u.test(b.o) &&
    /(?<!\p{L})ses(?:e|i|in|le)?(?!\p{L})/u.test(b.o);
  if (!sicrama && !enerji) return null;
  return {
    tur: "top_hareketi",
    cizim: {
      tur: "top_hareketi",
      baslik: "Topun hareketi",
      sahne: enerji ? "enerji" : "sicrama",
    },
  };
}

/** What the app knows for sure of the lesson's usual examples: event, start, change. */
const ENERJI_ORNEKLERI: [RegExp, [string, string, string]][] = [
  [/(?<!\p{L})top/u, ["Düşen top", "Potansiyel enerji", "Kinetik enerji"]],
  [/sarkaç|sarkac/u, ["Sarkaç", "Potansiyel enerji", "Kinetik enerji ve tersi"]],
  [/salınca[kğ]/u, ["Salıncak", "Potansiyel enerji", "Kinetik enerji ve tersi"]],
  [
    /(?<!\p{L})el(?:leri?|lerin)?(?!\p{L}).{0,24}sürt/u,
    ["Elleri sürtme", "Mekanik enerji", "Termal enerji"],
  ],
];

/** "Top, sarkaç ve elleri sürtme örneklerinin enerji dönüşümlerini karşılaştıran tablo." */
function enerjiTablosu(b: Baglam): Okunan | null {
  if (!/enerji/u.test(b.o) || !/tablo|karşılaştır/u.test(b.o) || !/dönüş/u.test(b.o)) return null;
  const l = ENERJI_ORNEKLERI.filter(([r]) => r.test(b.o)).map(([, x]) => x);
  if (l.length < 2) return null;
  const anilan = b.o.split(/örne[kğ]|enerji/u)[0]?.split(/,|\s+ve\s+|\s+ile\s+/u) ?? [];
  const soruluyor = b.sira === 3;
  const eksik = [
    ...(anilan.filter((x) => x.trim()).length > l.length
      ? ["Önerideki örneklerin bir kısmı tabloda yok; “Düzenle” ile ekleyebilirsiniz."]
      : []),
    ...(soruluyor
      ? [
          `“Dönüşüm” sütunu sorunun cevabını verdiği için slaytta boş (${l.map((x) => `${x[0]}: ${x[2]}`).join("; ")}).`,
        ]
      : []),
  ].join(" ");
  return {
    tur: "tablo",
    cizim: {
      tur: "tablo",
      baslik: "Tablo",
      basliklar: ["Olay", "Başlangıç", "Dönüşüm"],
      satirlar: l.map(([olay, bas, son]) => [olay, bas, soruluyor ? "?" : son]),
    },
    eksik: eksik || undefined,
  };
}

const OKUYUCULAR = [
  desteksiz,
  kesir,
  kesirDogrusu,
  konum,
  nesneler,
  cumle,
  gok,
  hucre,
  golge,
  devre,
  kuvvet,
  molekul,
  kavramHaritasi,
  diyalog,
  kartlar,
  geometri,
  tablo,
  harita,
];

/** Everything the suggestion asks for that this file can read, in the order it is written. */
export function oneriyiOku(s: Slayt, sira: number): Okunan[] {
  const son = s.maddeler[s.maddeler.length - 1];
  // The exit question must not find its answer drawn above it.
  const maddeler =
    sira === 4 && son !== undefined && soru(son) ? s.maddeler.slice(0, -1) : s.maddeler;
  const metin = kucult([s.baslik, ...maddeler].join("\n"));
  const b: Baglam = {
    sira,
    ham: s.gorsel,
    o: kucult(s.gorsel),
    maddeler,
    baslik: s.baslik,
    metin,
    tum: kucult(s.maddeler.join("\n")),
    ingilizce: ingilizceMi([s.baslik, ...s.maddeler, s.gorsel].join("\n")),
  };
  const okuma = kitapVeSaat(b) ?? enerjiTablosu(b) ?? topHareketi(b);
  if (okuma) return [okuma];
  const okunan = OKUYUCULAR.flatMap((oku) => oku(b) ?? []);
  // Two name cards were asked for: no sentence is missing.
  if (okunan.some((x) => x.tur === "kartlar" && x.cizim) && sira === 0) {
    return okunan.filter((x) => x.tur === "kartlar");
  }
  // "İki daireli karşılaştırma şeması": the circles are the layout of what was read already.
  const l = okunan.some((x) => x.tur !== "geometri" && x.cizim)
    ? okunan.filter((x) => x.tur !== "geometri")
    : okunan;
  // Counted things that are already drawn standing somewhere are not drawn twice.
  return l.some((x) => x.tur === "konum" && x.cizim) &&
    !l.some((x) => x.tur === "nesneler" && /solda|sağda|left|right/u.test(b.o))
    ? l.filter((x) => x.tur !== "nesneler")
    : l.filter((x) => x.tur !== "konum" || x.cizim || !l.some((y) => y.cizim));
}
