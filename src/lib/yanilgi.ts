import { z } from "zod";

import { kisiselVeriVar } from "./kisisel-veri";

// A misconception seen in a student's chat message or essay, worded for the teacher, with a
// short activity against it. The two fields come with the chat and essay answers.

export const YANILGI_SINIRI = 240;
export const ETKINLIK_SINIRI = 400;

/** Both filled or both null: one without the other is invalid. */
export const TespitAlanlariSema = z
  .object({
    yanilgi: z.string().trim().min(1).max(YANILGI_SINIRI).nullable(),
    etkinlik: z.string().trim().min(1).max(ETKINLIK_SINIRI).nullable(),
  })
  .refine((d) => (d.yanilgi === null) === (d.etkinlik === null), {
    message: "yanilgi ve etkinlik birlikte dolu ya da birlikte null olmalıdır.",
  });
export type TespitAlanlari = z.infer<typeof TespitAlanlariSema>;
export type Tespit = { yanilgi: string; etkinlik: string };

export const TESPIT_YOK: TespitAlanlari = { yanilgi: null, etkinlik: null };

/** The two fields as the strict output schema asks for them: required, nullable. */
export const TESPIT_JSON_ALANLARI = {
  yanilgi: {
    type: ["string", "null"],
    description:
      "Öğretmen için tek cümlelik, kişisiz kavram yanılgısı tespiti; açık bir yanılgı yoksa null.",
  },
  etkinlik: {
    type: ["string", "null"],
    description:
      "Bu yanılgı için sınıfta yapılabilecek 5 dakikalık pekiştirme etkinliği, 1-3 cümle; yanilgi null ise null.",
  },
};

/**
 * What the server keeps of the model's two fields. A pair that is invalid (one without the
 * other, too long) or that seems to hold a phone number, e-mail or ID number is dropped:
 * the answer itself is still used.
 */
export function tespitTemizle(ham: unknown): TespitAlanlari {
  if (typeof ham !== "object" || ham === null) return TESPIT_YOK;
  const kayit = ham as Record<string, unknown>;
  const bos = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : (v ?? null));
  const r = TespitAlanlariSema.safeParse({
    yanilgi: bos(kayit["yanilgi"]),
    etkinlik: bos(kayit["etkinlik"]),
  });
  if (!r.success || r.data.yanilgi === null || r.data.etkinlik === null) return TESPIT_YOK;
  if (kisiselVeriVar(r.data.yanilgi) || kisiselVeriVar(r.data.etkinlik)) return TESPIT_YOK;
  return r.data;
}
