import { z } from "zod";

export const OLCUT_ADLARI = ["Düşünce ve savunma", "Açıklık", "Yapı", "Dil ve yazım"] as const;

export const KompozisyonIstekSema = z.object({
  sinif: z.number().int().min(1).max(12),
  yonerge: z.string().trim().max(200),
  metin: z.string().trim().min(1).max(6000),
});
export type KompozisyonIstek = z.infer<typeof KompozisyonIstekSema>;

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
        tur: z.enum(["guclu", "gelistir"]),
        yorum: metin,
        ornek: z.string().trim().max(1200).nullish(),
      }),
    )
    .min(4)
    .max(8),
  ogrenciye_not: metin,
});

export type GeriBildirim = {
  alinti: string;
  tur: "guclu" | "gelistir";
  yorum: string;
  ornek?: string;
};

export type Degerlendirme =
  | { durum: "kisa" | "kompozisyon_degil" }
  | {
      durum: "tamam";
      /** In the fixed order of OLCUT_ADLARI. */
      olcutler: { puan: number; gerekce: string }[];
      geri_bildirimler: GeriBildirim[];
      ogrenciye_not: string;
    };

export const KISA_MESAJI = "Metin çok kısa. En az 80 kelimelik bir kompozisyon yapıştırın.";
export const KOMPOZISYON_DEGIL_MESAJI =
  "Bu metin bir kompozisyona benzemiyor. Öğrencinin yazdığı metni yapıştırın.";

export function kelimeSayisi(metinDegeri: string): number {
  return metinDegeri.trim().split(/\s+/).filter(Boolean).length;
}
