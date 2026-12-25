import { z } from "zod";

// The structured drawing of a slide. The model only fills in data; every shape is drawn by the
// app (`cizim-yerlesim.ts`), and every total, mean or median is calculated by the app
// (`cizim-hesap.ts`). Nothing here can carry markup or code.

const kisa = (enCok: number) => z.string().trim().min(1).max(enCok);
const sayi = z.number().finite().min(-1_000_000).max(1_000_000);
const baslik = kisa(80);
const not = z.string().trim().max(160).nullish();
const birim = z.string().trim().max(24);

export const SIMGELER = [
  "yok",
  "hareket",
  "yukseklik",
  "isi",
  "ses",
  "isik",
  "elektrik",
  "gunes",
  "su",
  "bulut",
  "bitki",
] as const;
export type Simge = (typeof SIMGELER)[number];

const SayiDagilimiSema = z.object({
  tur: z.literal("sayi_dagilimi"),
  baslik,
  not,
  birim,
  degerler: z.array(sayi).min(3).max(12),
  ortalama: z.boolean(),
  ortanca: z.boolean(),
});
const SayiDogrusuSema = z.object({
  tur: z.literal("sayi_dogrusu"),
  baslik,
  not,
  birim,
  degerler: z.array(sayi).min(2).max(8),
});
const SutunSema = z.object({
  tur: z.literal("sutun"),
  baslik,
  not,
  birim,
  ogeler: z
    .array(z.object({ ad: kisa(24), deger: sayi.min(0) }))
    .min(2)
    .max(6),
});
const KesirSema = z.object({
  tur: z.literal("kesir"),
  baslik,
  not,
  kesirler: z
    .array(
      z
        .object({ pay: z.number().int().min(0).max(12), payda: z.number().int().min(1).max(12) })
        .refine((k) => k.pay <= k.payda),
    )
    .min(1)
    .max(4),
});
const AkisSema = z.object({
  tur: z.literal("akis"),
  baslik,
  not,
  /** The last step leads back to the first (the water cycle). */
  dongu: z.boolean(),
  adimlar: z
    .array(
      z.object({
        ad: kisa(48),
        aciklama: z.string().trim().max(80).nullish(),
        simge: z.enum(SIMGELER).catch("yok"),
      }),
    )
    .min(2)
    .max(5),
});
const KarsilastirmaSema = z.object({
  tur: z.literal("karsilastirma"),
  baslik,
  not,
  sol: kisa(40),
  sag: kisa(40),
  satirlar: z
    .array(z.object({ ozellik: kisa(40), sol: kisa(80), sag: kisa(80) }))
    .min(1)
    .max(4),
});
const ZamanSema = z.object({
  tur: z.literal("zaman"),
  baslik,
  not,
  olaylar: z
    .array(z.object({ zaman: kisa(24), olay: kisa(90) }))
    .min(2)
    .max(5),
});

export const CizimSema = z.discriminatedUnion("tur", [
  SayiDagilimiSema,
  SayiDogrusuSema,
  SutunSema,
  KesirSema,
  AkisSema,
  KarsilastirmaSema,
  ZamanSema,
]);
export type Cizim = z.infer<typeof CizimSema>;
export type CizimTuru = Cizim["tur"];

/**
 * How a slide carries its drawing. An unknown type or malformed data becomes "no drawing":
 * the slide keeps its text and the plan around it stays readable.
 */
export const SlaytCizimiSema = CizimSema.nullish().catch(null);

export const CIZIM_ADLARI: Record<CizimTuru, string> = {
  sayi_dagilimi: "Veri grubu",
  sayi_dogrusu: "Sayı doğrusu",
  sutun: "Sütun grafiği",
  kesir: "Kesir modeli",
  akis: "Akış şeması",
  karsilastirma: "Karşılaştırma",
  zaman: "Zaman çizelgesi",
};

// ---- The model's side: the same shapes as a strict JSON schema ----

type Json = Record<string, unknown>;
const j = {
  yazi: (description: string): Json => ({ type: "string", description }),
  sayi: { type: "number" } as Json,
  mantik: (description: string): Json => ({ type: "boolean", description }),
  dizi: (items: Json, description: string): Json => ({ type: "array", items, description }),
  nesne: (properties: Record<string, Json>): Json => ({
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  }),
};
const jOrtak = (tur: CizimTuru): Record<string, Json> => ({
  tur: { type: "string", enum: [tur] },
  baslik: j.yazi("Çizimin kısa başlığı."),
  not: { type: ["string", "null"], description: "Çizimin altındaki tek kısa cümle ya da null." },
});
const jBirim = j.yazi("Sayıların birimi (dakika, kg, °C); birim yoksa boş metin.");

export const CIZIM_JSON_SEMASI: Json = {
  description:
    "Slaytta gösterilecek çizimin verisi. Öğrenmeye katkısı yoksa null. Şekli ve hesapları uygulama yapar.",
  anyOf: [
    { type: "null" },
    j.nesne({
      ...jOrtak("sayi_dagilimi"),
      birim: jBirim,
      degerler: j.dizi(j.sayi, "3 ile 12 arasında sayı; maddelerdeki sayılarla aynı."),
      ortalama: j.mantik("Aritmetik ortalama gösterilsin mi?"),
      ortanca: j.mantik("Ortanca gösterilsin mi?"),
    }),
    j.nesne({
      ...jOrtak("sayi_dogrusu"),
      birim: jBirim,
      degerler: j.dizi(j.sayi, "Doğru üzerinde işaretlenecek 2 ile 8 arasında sayı."),
    }),
    j.nesne({
      ...jOrtak("sutun"),
      birim: jBirim,
      ogeler: j.dizi(
        j.nesne({ ad: j.yazi("En çok 2 sözcük."), deger: j.sayi }),
        "2 ile 6 arasında sütun; değerler sıfırdan küçük olmaz.",
      ),
    }),
    j.nesne({
      ...jOrtak("kesir"),
      kesirler: j.dizi(
        j.nesne({ pay: { type: "integer" }, payda: { type: "integer" } }),
        "1 ile 4 arasında kesir; pay paydadan büyük olmaz, payda en çok 12.",
      ),
    }),
    j.nesne({
      ...jOrtak("akis"),
      dongu: j.mantik("Son adım ilk adıma dönüyorsa true."),
      adimlar: j.dizi(
        j.nesne({
          ad: j.yazi("Adımın adı, en çok 4 sözcük."),
          aciklama: { type: ["string", "null"], description: "En çok 6 sözcük ya da null." },
          simge: { type: "string", enum: [...SIMGELER] },
        }),
        "2 ile 5 arasında adım, sırayla.",
      ),
    }),
    j.nesne({
      ...jOrtak("karsilastirma"),
      sol: j.yazi("Sol sütunun adı."),
      sag: j.yazi("Sağ sütunun adı."),
      satirlar: j.dizi(
        j.nesne({
          ozellik: j.yazi("Karşılaştırılan özellik, en çok 4 sözcük."),
          sol: j.yazi("En çok 7 sözcük."),
          sag: j.yazi("En çok 7 sözcük."),
        }),
        "2 ile 4 arasında satır.",
      ),
    }),
    j.nesne({
      ...jOrtak("zaman"),
      olaylar: j.dizi(
        j.nesne({ zaman: j.yazi("Yıl ya da sıra."), olay: j.yazi("En çok 8 sözcük.") }),
        "2 ile 5 arasında olay, eskiden yeniye.",
      ),
    }),
  ],
};
