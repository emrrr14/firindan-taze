import { z } from "zod";

// A student message is at most 600 characters. An assistant reply of up to 170 words can be
// longer than that, so replies sent back as history get a higher ceiling.
export const MesajSema = z.discriminatedUnion("rol", [
  z.object({ rol: z.literal("ogrenci"), icerik: z.string().trim().min(1).max(600) }),
  z.object({ rol: z.literal("asistan"), icerik: z.string().trim().min(1).max(2500) }),
]);
export type Mesaj = z.infer<typeof MesajSema>;

export const SohbetIstekSema = z.object({
  sinif: z.number().int().min(1).max(12),
  temaId: z.string().min(2).max(40),
  ciktiKodu: z.string().min(1).max(24).optional(),
  mesajlar: z.array(MesajSema).min(1).max(12),
});
export type SohbetIstek = z.infer<typeof SohbetIstekSema>;

export const SohbetYanitSema = z.object({
  yanit: z.string().trim().min(1).max(2500),
  // "destek" never comes from the model: the server returns it for a safety message.
  tur: z.enum(["aciklama", "ipucu", "kontrol", "yonlendirme", "destek"]),
  alistirma: z.boolean(),
  ipucu_duzeyi: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  oneriler: z.array(z.string().trim().min(1).max(160)).max(2),
});
export type SohbetYanit = z.infer<typeof SohbetYanitSema>;
