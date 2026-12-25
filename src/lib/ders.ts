import { z } from "zod";

// Client-safe lesson model, shared by the browser and the server.
// A lesson is either a pick from the official programme or a topic the teacher typed.

const SATIR_SONU = /[\r\n\u2028\u2029]/;

export const KONU_EN_AZ = 3;
export const KONU_EN_COK = 80;

/** A typed topic: no line breaks, spaces collapsed and trimmed, then 3 to 80 characters. */
export const SerbestKonuSema = z
  .string()
  .max(400)
  .refine((v) => !SATIR_SONU.test(v), { message: "Konu tek satır olmalıdır." })
  .transform((v) => v.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(KONU_EN_AZ).max(KONU_EN_COK));

export type KonuHatasi = "bos" | "kisa" | "uzun" | "satir";

export const KONU_MESAJLARI: Record<KonuHatasi, string> = {
  bos: "Konuyu yazın.",
  kisa: `En az ${KONU_EN_AZ} karakter girin.`,
  uzun: `Konu en fazla ${KONU_EN_COK} karakter olabilir.`,
  satir: "Konu tek satır olmalıdır.",
};

/**
 * A typed topic while it is being written: its length as it will be saved (spaces collapsed
 * and trimmed, as `SerbestKonuSema` does) and what is wrong with it, if anything.
 */
export function konuDurumu(ham: string): { uzunluk: number; hata: KonuHatasi | null } {
  const uzunluk = ham.replace(/\s+/g, " ").trim().length;
  if (uzunluk === 0) return { uzunluk, hata: "bos" };
  if (SATIR_SONU.test(ham)) return { uzunluk, hata: "satir" };
  if (uzunluk < KONU_EN_AZ) return { uzunluk, hata: "kisa" };
  if (uzunluk > KONU_EN_COK || ham.length > 400) return { uzunluk, hata: "uzun" };
  return { uzunluk, hata: null };
}

const SinifSema = z.number().int().min(1).max(12);

// `konu` is the theme name and `ders` the course name, for display.
export const MebDersSema = z.object({
  sinif: SinifSema,
  dersKodu: z.string().min(1).max(20),
  ders: z.string().trim().min(1).max(40),
  temaId: z.string().min(2).max(40),
  konu: z.string().trim().min(2).max(120),
  ciktiKodu: z.string().min(1).max(24).optional(),
});
export type MebDers = z.infer<typeof MebDersSema>;

export const SerbestDersSema = z.object({
  sinif: SinifSema,
  serbest: z.literal(true),
  konu: SerbestKonuSema,
});
export type SerbestDers = z.infer<typeof SerbestDersSema>;

export const DersSema = z.union([SerbestDersSema, MebDersSema]);
export type Ders = MebDers | SerbestDers;

export function serbestMi(ders: Ders): ders is SerbestDers {
  return "serbest" in ders;
}

/**
 * The identity of a lesson, for "does this saved work belong to this lesson". Programme
 * lesson: `sinif|temaId|ciktiKodu`; typed topic: `sinif|serbest|konu` in Turkish lowercase.
 * Also takes what a saved plan was made for: without a theme id it counts as a typed topic.
 */
export function dersAnahtari(d: {
  sinif: number;
  konu: string;
  temaId?: string | undefined;
  ciktiKodu?: string | undefined;
}): string {
  if (d.temaId) return `${d.sinif}|${d.temaId}|${d.ciktiKodu ?? ""}`;
  return `${d.sinif}|serbest|${d.konu.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr")}`;
}

/** "7. sınıf, Fen Bilimleri · Kuvvet ve Enerjiyi Keşfedelim", or "5. sınıf · Mevsimler" for a typed topic. */
export function dersSatiri(d: { sinif: number; konu: string; ders?: string | undefined }): string {
  return d.ders ? `${d.sinif}. sınıf, ${d.ders} · ${d.konu}` : `${d.sinif}. sınıf · ${d.konu}`;
}

export const SERBEST_SATIRI = "Kendi konunuz: MEB programına bağlanmadı.";
