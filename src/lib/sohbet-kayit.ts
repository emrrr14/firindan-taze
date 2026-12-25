import { z } from "zod";

import { HATA_KODLARI } from "./hatalar";
import { SohbetYanitSema, type SohbetYanit } from "./sohbet-schema";

export const SatirSema = z.discriminatedUnion("rol", [
  z.object({ rol: z.literal("ogrenci"), icerik: z.string().min(1).max(600) }),
  z.object({ rol: z.literal("asistan"), yanit: SohbetYanitSema }),
]);
export type Satir = z.infer<typeof SatirSema>;

// A conversation belongs to one lesson, named by its `dersAnahtari`.
export const SohbetKayitSema = z.object({
  anahtar: z.string(),
  satirlar: z.array(SatirSema).max(200),
  /** Why the last student message has no reply yet, when a request failed. */
  hata: z.enum(HATA_KODLARI).optional(),
});

/**
 * Adds a reply to the conversation only when the lesson is still the one the request was
 * sent for: a reply that arrives after the lesson changed is dropped.
 */
export function yanitiEkle(
  satirlar: Satir[],
  yanit: SohbetYanit,
  istekAnahtari: string,
  guncelAnahtar: string | null,
): Satir[] {
  if (istekAnahtari !== guncelAnahtar) return satirlar;
  return [...satirlar, { rol: "asistan", yanit }];
}
