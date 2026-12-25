import { z } from "zod";

import { SerbestKonuSema } from "./ders";
import { OLCUT_TURLERI, OlcutlerSema, type OlcutTuru } from "./olcutler";

/** The general writing criteria: what an evaluation saved before subject criteria was scored on. */
export const OLCUT_ADLARI = ["Düşünce ve savunma", "Açıklık", "Yapı", "Dil ve yazım"] as const;

export const KompozisyonIstekSema = z.object({
  sinif: z.number().int().min(1).max(12),
  yonerge: z.string().trim().max(200),
  metin: z.string().trim().min(1).max(6000),
  /** The four criteria to score, in order; the general writing criteria when left out. */
  olcutler: OlcutlerSema.optional(),
  /** Which set the criteria started from: it decides how short an answer may be. */
  olcutTuru: z.enum(OLCUT_TURLERI).optional(),
});
export type KompozisyonIstek = z.infer<typeof KompozisyonIstekSema>;

/** What a comment on the text is about. The first two are the only kinds older results have. */
export const YORUM_TURLERI = ["guclu", "gelistir", "yanilgi", "yazim"] as const;
export type YorumTuru = (typeof YORUM_TURLERI)[number];

const metin = z.string().trim().min(1).max(1200);

// What the model must return when durum is "tamam".
export const ModelDegerlendirmeSema = z.object({
  olcutler: z
    .array(z.object({ ad: z.string(), puan: z.number().int().min(1).max(5), gerekce: metin }))
    .length(4),
  geri_bildirimler: z
    .array(
      z.object({
        alinti: metin,
        tur: z.enum(YORUM_TURLERI),
        yorum: metin,
        ornek: z.string().trim().max(1200).nullish(),
      }),
    )
    .min(2)
    .max(8),
  ogrenciye_not: metin,
});

export type GeriBildirim = {
  alinti: string;
  tur: YorumTuru;
  yorum: string;
  ornek?: string;
};

export type Degerlendirme =
  | { durum: "kisa" | "kompozisyon_degil" }
  | {
      durum: "tamam";
      /** In the order of the criteria that were asked for. */
      olcutler: { puan: number; gerekce: string }[];
      geri_bildirimler: GeriBildirim[];
      ogrenciye_not: string;
      /** A misconception about the assignment topic seen in the essay, for the teacher. */
      yanilgi: string | null;
      etkinlik: string | null;
      /** Where in the essay it was seen (exact words) and why it matters later. */
      kanit: string | null;
      neden: string | null;
    };

/** Sets that judge what is said (a short explanation can be enough), not how it is composed. */
const ICERIK_OLCUTLERI: readonly OlcutTuru[] = ["fen", "matematik", "sosyal"];

/**
 * Shortest text worth feedback, by grade. A composition: 1–4: 30 words, 5–8: 50, 9–12: 80.
 * A written answer in science, mathematics or social studies: 15, 20 and 30.
 */
export function enAzKelime(sinif: number, tur?: OlcutTuru): number {
  const icerik = tur !== undefined && ICERIK_OLCUTLERI.includes(tur);
  if (sinif <= 4) return icerik ? 15 : 30;
  if (sinif <= 8) return icerik ? 20 : 50;
  return icerik ? 30 : 80;
}

export function kisaMesaji(sinif: number, tur?: OlcutTuru): string {
  const icerik = tur !== undefined && ICERIK_OLCUTLERI.includes(tur);
  return `Metin çok kısa. ${sinif}. sınıf için en az ${enAzKelime(sinif, tur)} kelimelik bir ${
    icerik ? "yanıt" : "kompozisyon"
  } yapıştırın.`;
}
export const KOMPOZISYON_DEGIL_MESAJI =
  "Bu metin bir kompozisyona benzemiyor. Öğrencinin yazdığı metni yapıştırın.";

export function kelimeSayisi(metinDegeri: string): number {
  return metinDegeri.trim().split(/\s+/).filter(Boolean).length;
}

// A sample student text for the lesson in the strip, to try the tool with. The request names
// the lesson the way a plan request does: a theme of the programme, or a typed topic.
export const OrnekIstekSema = z
  .object({
    sinif: z.number().int().min(1).max(12),
    temaId: z.string().min(2).max(40).optional(),
    ciktiKodu: z.string().min(1).max(24).optional(),
    konu: SerbestKonuSema.optional(),
  })
  .refine((d) => (d.temaId === undefined) !== (d.konu === undefined), {
    message: "temaId ya da konu gönderilmelidir, ikisi birden değil.",
  })
  .refine((d) => d.ciktiKodu === undefined || d.temaId !== undefined, {
    message: "ciktiKodu yalnızca temaId ile gönderilir.",
  });
export type OrnekIstek = z.infer<typeof OrnekIstekSema>;

export const OrnekSema = z.object({
  yonerge: z.string().trim().min(5).max(200),
  metin: z.string().trim().min(1).max(6000),
});
export type Ornek = z.infer<typeof OrnekSema>;
