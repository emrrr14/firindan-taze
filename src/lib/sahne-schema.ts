import { z } from "zod";

// The drawings that show things and how they stand to each other: five pencils of different
// lengths, a ball under a table, a sentence taken apart. Like the older kinds they are data only;
// `sahne-turleri.ts` draws them. What needs a fact the lesson cannot give (the parts of a cell,
// the shape of a molecule) is a fixed list the app knows, so the model can only name it.

export const kisa = (enCok: number) => z.string().trim().min(1).max(enCok);
const uzunluk = z.number().finite().positive().max(1_000_000);
const ortak = { baslik: kisa(80), not: z.string().trim().max(160).nullish() };
export const kesirSema = z
  .object({ pay: z.number().int().min(0).max(12), payda: z.number().int().min(1).max(12) })
  .refine((k) => k.pay <= k.payda);

export const NESNELER = [
  "kalem",
  "kitap",
  "elma",
  "top",
  "kutu",
  "masa",
  "sandalye",
  "kedi",
  "kopek",

  "kus",
  "balik",
  "canta",
  "araba",
  "cicek",
  "agac",
  "ev",
  "bardak",
  "saat",
  "cocuk",
  "yildiz",
  "anahtar",
  "defter",
  "raf",
  "oyuncak",
  "dogru",
] as const;
export type Nesne = (typeof NESNELER)[number];

export const RENKLER = [
  "kirmizi",
  "yesil",
  "mavi",
  "sari",
  "turuncu",
  "mor",
  "kahverengi",
  "pembe",
] as const;
export type RenkAdi = (typeof RENKLER)[number];

export const ILISKILER = [
  "ustunde",
  "altinda",
  "icinde",
  "yaninda",
  "arasinda",
  "onunde",
  "arkasinda",
] as const;
export type Iliski = (typeof ILISKILER)[number];

export const YAPILAR = [
  "hucre_duvari",
  "hucre_zari",
  "sitoplazma",
  "cekirdek",
  "koful",
  "kloroplast",
  "mitokondri",
] as const;
export type Yapi = (typeof YAPILAR)[number];

/** `iki_dolanma`: the two orbits apart; `donme_dolanma`: turning beside going round. */
const GOK_DURUMLARI = [
  "yorunge",
  "iki_dolanma",
  "donme_dolanma",
  "gunes_tutulmasi",
  "ay_tutulmasi",
  "ay_evreleri",
  "gece_gunduz",
] as const;

export const MOLEKULLER = ["H2", "O2", "N2", "H2O", "CO2", "CH4", "NH3", "HCl"] as const;
export type Molekul = (typeof MOLEKULLER)[number];

const YONLER = ["sag", "sol", "yukari", "asagi"] as const;
export type Yon = (typeof YONLER)[number];
const SEKILLER = ["ucgen", "ucgen_yukseklik", "kare", "dikdortgen", "daire", "aci"] as const;

export const SAHNE_SEMALARI = [
  z.object({
    tur: z.literal("kesir_dogrusu"),
    ...ortak,
    kesirler: z.array(kesirSema).min(1).max(4),
  }),
  z.object({
    tur: z.literal("nesneler"),
    ...ortak,
    birim: z.string().trim().max(12),
    gruplar: z
      .array(
        z
          .object({
            nesne: z.enum(NESNELER),
            adet: z.number().int().min(1).max(12),
            renk: z.enum(RENKLER).nullish(),
            /** One length for each thing, in `birim`; null when they are not known. */
            boylar: z.array(uzunluk).max(12).nullish(),
            /** Different lengths without numbers: drawn as an example, named A, B, C. */
            farkliBoy: z.boolean().nullish(),
            yer: z.enum(["sol", "sag"]).nullish(),
            etiket: z.string().trim().max(40).nullish(),
          })
          .refine((g) => !g.boylar?.length || g.boylar.length === g.adet),
      )
      .min(1)
      .max(4),
    /** Shortest first; otherwise they stand in the given, mixed order. */
    sirali: z.boolean().nullish(),
  }),
  z.object({
    tur: z.literal("konum"),
    ...ortak,
    sahneler: z
      .array(
        z.object({
          nesne: z.enum(NESNELER),
          iliski: z.enum(ILISKILER),
          referans: z.enum(NESNELER),
          etiket: kisa(48),
        }),
      )
      .min(1)
      .max(6),
  }),
  z.object({
    tur: z.literal("cumle"),
    ...ortak,
    /** The sentence in its own order; `oge` is null for words nobody asked about. */
    parcalar: z
      .array(z.object({ metin: kisa(40), oge: z.string().trim().max(28).nullish() }))
      .min(2)
      .max(8),
  }),
  z.object({
    tur: z.literal("gok"),
    ...ortak,
    durum: z.enum(GOK_DURUMLARI),
  }),
  z.object({
    tur: z.literal("hucre"),
    ...ortak,
    hucreler: z.enum(["bitki", "hayvan", "ikisi"]),
    yapilar: z.array(z.enum(YAPILAR)).max(7).nullish(),
  }),
  z.object({
    tur: z.literal("golge"),
    ...ortak,
    kaynak: kisa(24),
    cisim: kisa(24),
    perde: kisa(24),
  }),
  // Two fixed pictures of a ball: ever lower bounces, and where a falling ball's energy goes.
  z.object({
    tur: z.literal("top_hareketi"),
    ...ortak,
    sahne: z.enum(["sicrama", "enerji"]),
  }),
  z.object({
    tur: z.literal("devre"),
    ...ortak,
    anahtar: z.enum(["acik", "kapali"]),
  }),
  z.object({
    tur: z.literal("kuvvet"),
    ...ortak,
    cisim: kisa(24),
    birim: z.string().trim().max(12),
    kuvvetler: z
      .array(z.object({ ad: kisa(28), yon: z.enum(YONLER), buyukluk: uzunluk.nullish() }))
      .min(1)
      .max(4),
  }),
  z.object({
    tur: z.literal("molekul"),
    ...ortak,
    molekuller: z.array(z.enum(MOLEKULLER)).min(1).max(3),
  }),
  z.object({
    tur: z.literal("kavram_haritasi"),
    ...ortak,
    merkez: kisa(40),
    dallar: z
      .array(z.object({ ad: kisa(40), aciklama: z.string().trim().max(60).nullish() }))
      .min(2)
      .max(5),
  }),
  z.object({
    tur: z.literal("diyalog"),
    ...ortak,
    satirlar: z
      .array(z.object({ kisi: kisa(20), soz: kisa(110) }))
      .min(2)
      .max(4),
  }),
  z.object({
    tur: z.literal("tablo"),
    ...ortak,
    basliklar: z.array(kisa(30)).min(2).max(4),
    satirlar: z
      .array(z.array(z.string().trim().max(40)).min(2).max(4))
      .min(1)
      .max(6),
  }),
  z.object({
    tur: z.literal("kartlar"),
    ...ortak,
    kartlar: z
      .array(
        z.object({
          ust: kisa(40),
          alt: z.string().trim().max(60).nullish(),
          nesne: z.enum(NESNELER).nullish(),
        }),
      )
      .min(2)
      .max(5),
  }),
  z.object({
    tur: z.literal("geometri"),
    ...ortak,
    birim: z.string().trim().max(12),
    sekiller: z
      .array(
        z.object({
          sekil: z.enum(SEKILLER),
          /** Three sides, one side, two sides or the radius; empty: a plain example. */
          olculer: z.array(uzunluk).max(3),
        }),
      )
      .min(1)
      .max(3),
  }),
] as const;

// ---- The model's side: the same shapes as a strict JSON schema ----

type Json = Record<string, unknown>;
export const j = {
  yazi: (description: string): Json => ({ type: "string", description }),
  yaziYok: (description: string): Json => ({ type: ["string", "null"], description }),
  sayi: { type: "number" } as Json,
  mantik: (description: string): Json => ({ type: "boolean", description }),
  dizi: (items: Json, description: string): Json => ({ type: "array", items, description }),
  sec: (l: readonly string[]): Json => ({ type: "string", enum: [...l] }),
  secYok: (l: readonly string[]): Json => ({ type: ["string", "null"], enum: [...l, null] }),
  nesne: (properties: Record<string, Json>): Json => ({
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  }),
};
export const jOrtak = (tur: string): Record<string, Json> => ({
  tur: { type: "string", enum: [tur] },
  baslik: j.yazi("Çizimin kısa başlığı."),
  not: j.yaziYok("Çizimin altındaki tek kısa cümle ya da null."),
});
export const jBirim = j.yazi("Sayıların birimi (dakika, kg, cm, N); birim yoksa boş metin.");
const jKesir = j.nesne({ pay: { type: "integer" }, payda: { type: "integer" } });

export const SAHNE_JSON: Json[] = [
  j.nesne({
    ...jOrtak("kesir_dogrusu"),
    kesirler: j.dizi(jKesir, "0 ile 1 arasında işaretlenecek 1 ile 4 arasında kesir."),
  }),
  j.nesne({
    ...jOrtak("nesneler"),
    birim: jBirim,
    gruplar: j.dizi(
      j.nesne({
        nesne: j.sec(NESNELER),
        adet: { type: "integer" },
        renk: j.secYok(RENKLER),
        boylar: {
          type: ["array", "null"],
          items: j.sayi,
          description: "Her nesnenin uzunluğu (adet kadar) ya da null.",
        },
        farkliBoy: j.mantik("Uzunluklar farklı ama sayıları bilinmiyorsa true."),
        yer: j.secYok(["sol", "sag"]),
        etiket: j.yaziYok("Grubun adı ya da null."),
      }),
      "1 ile 4 arasında nesne grubu; adet önerideki sayıyla aynı.",
    ),
    sirali: j.mantik("Kısadan uzuna dizilsin mi?"),
  }),
  j.nesne({
    ...jOrtak("konum"),
    sahneler: j.dizi(
      j.nesne({
        nesne: j.sec(NESNELER),
        iliski: j.sec(ILISKILER),
        referans: j.sec(NESNELER),
        etiket: j.yazi("Durumu anlatan cümle ya da söz (dersin dilinde)."),
      }),
      "1 ile 6 arasında konum: nesne, referansın neresinde.",
    ),
  }),
  j.nesne({
    ...jOrtak("cumle"),
    parcalar: j.dizi(
      j.nesne({ metin: j.yazi("Cümlenin parçası."), oge: j.yaziYok("Özne, Yüklem … ya da null.") }),
      "Cümlenin parçaları, cümledeki sırasıyla.",
    ),
  }),
  j.nesne({
    ...jOrtak("gok"),
    durum: j.sec(GOK_DURUMLARI),
  }),
  j.nesne({
    ...jOrtak("hucre"),
    hucreler: j.sec(["bitki", "hayvan", "ikisi"]),
    yapilar: { type: ["array", "null"], items: j.sec(YAPILAR), description: "Adı yazılacaklar." },
  }),
  j.nesne({
    ...jOrtak("golge"),
    kaynak: j.yazi("Işık kaynağı."),
    cisim: j.yazi("Işığın önündeki opak cisim."),
    perde: j.yazi("Gölgenin düştüğü yer."),
  }),
  j.nesne({ ...jOrtak("top_hareketi"), sahne: j.sec(["sicrama", "enerji"]) }),
  j.nesne({ ...jOrtak("devre"), anahtar: j.sec(["acik", "kapali"]) }),
  j.nesne({
    ...jOrtak("kuvvet"),
    cisim: j.yazi("Kuvvet uygulanan cisim."),
    birim: jBirim,
    kuvvetler: j.dizi(
      j.nesne({
        ad: j.yazi("Kuvvetin adı."),
        yon: j.sec(YONLER),
        buyukluk: { type: ["number", "null"] },
      }),
      "1 ile 4 arasında kuvvet; net kuvveti uygulama hesaplar.",
    ),
  }),
  j.nesne({
    ...jOrtak("molekul"),
    molekuller: j.dizi(j.sec(MOLEKULLER), "1 ile 3 arasında molekül."),
  }),
  j.nesne({
    ...jOrtak("kavram_haritasi"),
    merkez: j.yazi("Ana kavram."),
    dallar: j.dizi(
      j.nesne({ ad: j.yazi("Alt kavram."), aciklama: j.yaziYok("En çok 6 sözcük ya da null.") }),
      "2 ile 5 arasında dal.",
    ),
  }),
  j.nesne({
    ...jOrtak("diyalog"),
    satirlar: j.dizi(
      j.nesne({ kisi: j.yazi("Konuşan."), soz: j.yazi("Söylediği tek cümle.") }),
      "2 ile 4 arasında söz, sırayla.",
    ),
  }),
  j.nesne({
    ...jOrtak("tablo"),
    basliklar: j.dizi(j.yazi("Sütun başlığı."), "2 ile 4 arasında başlık."),
    satirlar: j.dizi(j.dizi(j.yazi("Hücre."), "Başlık sayısı kadar hücre."), "1 ile 6 arası."),
  }),
  j.nesne({
    ...jOrtak("kartlar"),
    kartlar: j.dizi(
      j.nesne({
        ust: j.yazi("Kartta yazan söz."),
        alt: j.yaziYok("Altındaki kısa açıklama ya da null."),
        nesne: j.secYok(NESNELER),
      }),
      "2 ile 5 arasında kart.",
    ),
  }),
  j.nesne({
    ...jOrtak("geometri"),
    birim: jBirim,
    sekiller: j.dizi(
      j.nesne({
        sekil: j.sec(SEKILLER),
        olculer: j.dizi(
          j.sayi,
          "Üçgende 3 kenar, ucgen_yukseklik için taban ve yükseklik, karede 1, dikdörtgende 2, dairede yarıçap, açıda derece; yoksa boş.",
        ),
      }),
      "1 ile 3 arasında şekil.",
    ),
  }),
];
