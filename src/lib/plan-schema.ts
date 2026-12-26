import { z } from "zod";

import { SlaytCizimiSema, type Cizim } from "./cizim-schema";
import { SerbestKonuSema } from "./ders";
import type { HataKodu } from "./hatalar";

// Client-safe schemas shared by the browser and the server.

const metin = z.string().trim().min(1).max(600);

// What the model must return for a slide. `ogretmenNotu` is for the teacher only and is never
// projected; `sureDk` is the slide's share of the lesson, in whole minutes.
export const SlaytSema = z.object({
  baslik: metin,
  maddeler: z.array(metin).min(2).max(4),
  gorsel: metin,
  ogretmenNotu: metin,
  sureDk: z.number().int().min(1).max(120),
  cizim: SlaytCizimiSema,
});
const KavramSema = z.object({ terim: metin, tanim: metin });
const SoruSema = z.object({ soru: metin, dusundurur: metin });
const YanilgiSema = z.object({ yanilgi: metin, cozum: metin });

export const HedeflerSema = z.array(metin).length(3);
export const KavramlarSema = z.array(KavramSema).min(4).max(6);
export const SorularSema = z.array(SoruSema).min(2).max(3);

export const PlanSema = z.object({
  hedefler: HedeflerSema,
  kavramlar: KavramlarSema,
  slaytlar: z.array(SlaytSema).length(5),
  sorular: SorularSema,
  yanilgi: YanilgiSema,
  kontrolNotu: metin,
});
// A plan saved before teacher notes existed has slides without `ogretmenNotu`; one saved
// before minutes were stored has none until it is read (see `sureleriTamamla`).
// One saved before drawings existed has no `cizim`; null means the slide has none.
// `gorselTercihi` is the teacher's choice about the picture: absent = automatic (made from the
// content every time), "elle" = the drawing was edited and is kept, "kapali" = taken off. A null
// `cizim` without it comes from a record older than the choice. `ikinciCizim`: the second set of
// numbers of a slide, once it was edited.
const GorselTercihiSema = z.enum(["elle", "kapali"]).optional().catch(undefined);
export type GorselTercihi = "elle" | "kapali";
export type Slayt = Omit<z.infer<typeof SlaytSema>, "ogretmenNotu" | "sureDk" | "cizim"> & {
  gorselTercihi?: GorselTercihi | undefined;
  ikinciCizim?: Cizim | null | undefined;
  ogretmenNotu?: string | undefined;
  sureDk?: number | undefined;
  cizim?: Cizim | null | undefined;
};
export type Plan = Omit<z.infer<typeof PlanSema>, "slaytlar"> & { slaytlar: Slayt[] };

// A plan the teacher may have edited: same shape, looser counts.
const gevsek = z.string().max(2000);
export const GevsekPlanSema = z.object({
  hedefler: z.array(gevsek).max(10),
  kavramlar: z.array(z.object({ terim: gevsek, tanim: gevsek })).max(10),
  slaytlar: z
    .array(
      z.object({
        baslik: gevsek,
        maddeler: z.array(gevsek).max(10),
        gorsel: gevsek,
        ogretmenNotu: gevsek.optional(),
        sureDk: z.number().int().min(1).max(240).optional(),
        cizim: SlaytCizimiSema,
        gorselTercihi: GorselTercihiSema,
        ikinciCizim: SlaytCizimiSema,
      }),
    )
    .length(5),
  sorular: z.array(z.object({ soru: gevsek, dusundurur: gevsek })).max(10),
  yanilgi: z.object({ yanilgi: gevsek, cozum: gevsek }),
  kontrolNotu: gevsek,
});

// A reinforcement activity the teacher added to the plan from a student signal. It is a
// section like the others (approved and edited) but is never regenerated. `sureDk` is
// missing on activities added before minutes were stored: they count as 5 minutes.
export const EkSema = z.object({
  id: z.string().min(1).max(80),
  yanilgi: gevsek,
  etkinlik: gevsek,
  onayli: z.boolean(),
  sureDk: z.number().int().min(1).max(60).optional(),
});
export type Ek = z.infer<typeof EkSema>;

export const BLOK_IDLERI = [
  "hedefler",
  "kavramlar",
  "slayt1",
  "slayt2",
  "slayt3",
  "slayt4",
  "slayt5",
  "sorular",
  "yanilgi",
] as const;
export const BlokIdSema = z.enum(BLOK_IDLERI);
export type BlokId = z.infer<typeof BlokIdSema>;

export const YamaSema = z.object({
  hedefler: HedeflerSema.optional(),
  kavramlar: KavramlarSema.optional(),
  slayt: SlaytSema.optional(),
  sorular: SorularSema.optional(),
  yanilgi: YanilgiSema.optional(),
});
export type Yama = z.infer<typeof YamaSema>;

export const SureSema = z.union([z.literal(40), z.literal(80)]);

const TemaIdSema = z.string().min(2).max(40);
const CiktiKoduSema = z.string().min(1).max(24);

// What a saved plan was made for. Without a theme id it is a typed topic: either the teacher
// typed it, or the plan was saved before the programme picker existed.
export const PlanGirdiSema = z.object({
  sinif: z.number().int().min(1).max(12),
  konu: z.string().trim().min(2).max(120),
  ders: z.string().trim().max(40).optional(),
  dersKodu: z.string().max(20).optional(),
  temaId: TemaIdSema.optional(),
  ciktiKodu: CiktiKoduSema.optional(),
  sure: SureSema,
});
export type PlanGirdi = z.infer<typeof PlanGirdiSema>;

// The request names a theme of the programme (the server reads its text from its own data) or
// carries a typed topic: exactly one of the two.
export const DersPlaniIstekSema = z
  .object({
    sinif: z.number().int().min(1).max(12),
    temaId: TemaIdSema.optional(),
    ciktiKodu: CiktiKoduSema.optional(),
    konu: SerbestKonuSema.optional(),
    sure: SureSema,
    sadece: BlokIdSema.optional(),
    plan: GevsekPlanSema.optional(),
  })
  .refine((d) => (d.temaId === undefined) !== (d.konu === undefined), {
    message: "temaId ya da konu gönderilmelidir, ikisi birden değil.",
  })
  .refine((d) => d.ciktiKodu === undefined || d.temaId !== undefined, {
    message: "ciktiKodu yalnızca temaId ile gönderilir.",
  })
  .refine((d) => (d.sadece === undefined) === (d.plan === undefined), {
    message: "sadece ve plan birlikte gönderilmelidir.",
  });
export type DersPlaniIstek = z.infer<typeof DersPlaniIstekSema>;

export type { HataKodu } from "./hatalar";
export { HATA_MESAJLARI } from "./hatalar";

export type DersPlaniSonuc =
  | { ok: true; tur: "plan"; plan: Plan }
  | { ok: true; tur: "yama"; yama: Yama }
  | { ok: false; hata: HataKodu };
